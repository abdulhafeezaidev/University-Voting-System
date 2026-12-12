import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

import { AppDataSource } from "../src/infra/database/data-source";
import { cacheService } from "../src/infra/cache/redis";
import {
  castVote,
  generateAuditReceiptToken,
  VoteError
} from "../src/modules/votes/services/vote.service";
import { Election } from "../src/modules/elections/entities/Election";
import {
  Candidate,
  CANDIDATE_POSITIONS
} from "../src/modules/candidates/entities/Candidate";
import { User } from "../src/modules/users/entities/User";
import { VoteParticipation } from "../src/modules/votes/entities/VoteParticipation";
import { Ballot } from "../src/modules/votes/entities/Ballot";
import { Notification } from "../src/modules/notifications/entities/Notification";

describe("Redis Cache Fallback, Distributed Vote Lock & 50-Concurrent-Voter Stress Test", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = "voteguard-concurrency-test-secret";
    cacheService.clearMemoryFallback();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("supports cache-aside get/set/del/delByPrefix and reports fallback-memory when REDIS_URL is unset", async () => {
    const ping = await cacheService.ping();
    expect(ping.mode).toBe("fallback-memory");
    expect(ping.status).toBe("degraded");

    await cacheService.setJson("elections:all", [{ id: "e1" }], 60);
    await cacheService.setJson("elections:scope:bscs:a", [{ id: "e2" }], 60);
    await cacheService.setJson("results:e1:masked", { masked: true }, 60);

    expect(await cacheService.getJson("elections:all")).toEqual([{ id: "e1" }]);

    await cacheService.delByPrefix("elections:");
    expect(await cacheService.getJson("elections:all")).toBeNull();
    expect(await cacheService.getJson("elections:scope:bscs:a")).toBeNull();
    expect(await cacheService.getJson("results:e1:masked")).toEqual({
      masked: true
    });

    await cacheService.del("results:e1:masked");
    expect(await cacheService.getJson("results:e1:masked")).toBeNull();
  });

  it("enforces compare-and-delete safety on distributed vote lock", async () => {
    const token1 = await cacheService.acquireVoteLock("elec-1", "voter-1", 5000);
    expect(token1).toBeTruthy();

    const blocked = await cacheService.acquireVoteLock("elec-1", "voter-1", 5000);
    expect(blocked).toBeNull();

    // Wrong token must NOT release the lock
    await cacheService.releaseVoteLock("elec-1", "voter-1", "wrong-token");
    expect(
      await cacheService.acquireVoteLock("elec-1", "voter-1", 5000)
    ).toBeNull();

    // Valid token releases lock immediately
    await cacheService.releaseVoteLock("elec-1", "voter-1", token1!);
    const token2 = await cacheService.acquireVoteLock("elec-1", "voter-1", 5000);
    expect(token2).toBeTruthy();
    await cacheService.releaseVoteLock("elec-1", "voter-1", token2!);
  });

  it("handles 50 concurrent unique voters and blocks 10x simultaneous double-vote races with zero hangs and strict anonymity", async () => {
    const electionId = "22222222-2222-4222-8222-222222222222";
    const election: Election = {
      id: electionId,
      title: "High Concurrency Campus Election",
      description: "Stress test",
      startDate: new Date(Date.now() - 60_000),
      endDate: new Date(Date.now() + 3_600_000),
      status: "active",
      targetClass: null,
      targetSection: null,
      resultsPublished: false,
      resultsPublishedAt: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const candidates: Candidate[] = CANDIDATE_POSITIONS.map((position, idx) => ({
      id: `00000000-0000-4000-8000-00000000000${idx + 1}`,
      fullName: `Candidate ${idx + 1}`,
      position,
      manifesto: "Manifesto",
      electionId,
      election,
      imageUrl: null,
      createdAt: new Date()
    }));

    const selections = candidates.map((c) => ({
      position: c.position,
      candidateId: c.id
    }));

    const voters = new Map<string, User>();
    for (let i = 1; i <= 50; i += 1) {
      const id = `voter-${String(i).padStart(3, "0")}`;
      voters.set(id, {
        id,
        fullName: `Student ${i}`,
        email: null,
        passwordHash: "hash",
        role: "voter",
        rollNumber: `BSCS-2026-${i}`,
        className: "BSCS",
        section: "A",
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }

    // In-memory transactional store enforcing PostgreSQL UNIQUE(voterId, electionId)
    const participations = new Map<string, VoteParticipation>();
    const storedBallots: Array<Record<string, unknown>> = [];
    const storedNotifications: Array<Record<string, unknown>> = [];

    const mockManager = {
      getRepository: (entity: unknown) => {
        if (entity === User) {
          return {
            findOne: async ({ where }: { where: { id: string } }) =>
              voters.get(where.id) ?? null
          };
        }
        if (entity === Election) {
          return {
            findOne: async ({ where }: { where: { id: string } }) =>
              where.id === electionId ? election : null
          };
        }
        if (entity === Candidate) {
          return {
            find: async () => candidates
          };
        }
        if (entity === VoteParticipation) {
          return {
            findOne: async ({
              where
            }: {
              where: { voterId: string; electionId: string };
            }) =>
              participations.get(`${where.voterId}:${where.electionId}`) ?? null,
            create: (obj: VoteParticipation) => obj,
            save: async (record: VoteParticipation) => {
              // Simulate realistic async DB write latency
              await new Promise((resolve) => setTimeout(resolve, 2));
              const key = `${record.voterId}:${record.electionId}`;
              if (participations.has(key)) {
                const err = new Error("duplicate key") as Error & {
                  driverError?: { code: string };
                };
                err.driverError = { code: "23505" };
                throw err;
              }
              participations.set(key, record);
              return record;
            }
          };
        }
        if (entity === Ballot) {
          return {
            create: (obj: Record<string, unknown>) => ({ ...obj }),
            save: async (rows: Array<Record<string, unknown>>) => {
              storedBallots.push(...rows);
              return rows;
            }
          };
        }
        throw new Error("Unexpected tx repository");
      }
    };

    vi.spyOn(AppDataSource, "transaction").mockImplementation(
      async (cb: unknown) => (cb as (mgr: unknown) => Promise<unknown>)(mockManager)
    );

    vi.spyOn(AppDataSource, "getRepository").mockImplementation((entity: unknown) => {
      if (entity === Notification) {
        return {
          create: (obj: Record<string, unknown>) => obj,
          save: async (obj: Record<string, unknown>) => {
            storedNotifications.push(obj);
            return obj;
          }
        } as never;
      }
      throw new Error("Unexpected repo");
    });

    // 1. Fire 50 concurrent unique voters simultaneously
    const voterIds = Array.from(voters.keys());
    const burstResults = await Promise.all(
      voterIds.map((voterId) =>
        castVote({ voterId, electionId, selections })
      )
    );

    expect(burstResults).toHaveLength(50);
    for (const res of burstResults) {
      expect(res.auditReceiptToken).toMatch(/^[a-f0-9]{64}$/);
      expect(res.auditReceiptShort).toMatch(/^VG-[A-F0-9]{8}$/);
      expect(res.positionsCount).toBe(5);
    }

    // Exact 50 participations and exact 250 anonymous ballots (5 per voter)
    expect(participations.size).toBe(50);
    expect(storedBallots).toHaveLength(250);

    // Strict ballot anonymity: zero voterId or receiptHash on any ballot row
    for (const ballot of storedBallots) {
      expect(ballot).not.toHaveProperty("voterId");
      expect(ballot).not.toHaveProperty("receiptHash");
      expect(ballot).toHaveProperty("electionId", electionId);
      expect(ballot).toHaveProperty("position");
      expect(ballot).toHaveProperty("candidateId");
    }

    // 2. Simultaneous 10x double-vote race by a brand-new voter #51
    const raceVoterId = "voter-race-051";
    voters.set(raceVoterId, {
      id: raceVoterId,
      fullName: "Race Voter",
      email: null,
      passwordHash: "hash",
      role: "voter",
      rollNumber: "BSCS-2026-051",
      className: "BSCS",
      section: "A",
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    const raceOutcomes = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        castVote({ voterId: raceVoterId, electionId, selections })
      )
    );

    const fulfilled = raceOutcomes.filter((r) => r.status === "fulfilled");
    const rejected = raceOutcomes.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(9);

    for (const fail of rejected) {
      expect(fail.status).toBe("rejected");
      if (fail.status === "rejected") {
        expect(fail.reason).toBeInstanceOf(VoteError);
        expect((fail.reason as VoteError).statusCode).toBe(409);
      }
    }

    expect(participations.size).toBe(51);
    expect(storedBallots).toHaveLength(255);
  });

  it("generates deterministic 64-char SHA-256 audit receipt tokens independent of candidate choices", () => {
    const ts = new Date("2026-12-12T12:00:00.000Z");
    const tokenA = generateAuditReceiptToken("part-1", "elec-1", ts);
    const tokenB = generateAuditReceiptToken("part-1", "elec-1", ts);
    const tokenC = generateAuditReceiptToken("part-2", "elec-1", ts);

    expect(tokenA).toMatch(/^[a-f0-9]{64}$/);
    expect(tokenA).toBe(tokenB);
    expect(tokenA).not.toBe(tokenC);
  });
});
