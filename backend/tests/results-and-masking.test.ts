import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../src/app";
import { AppDataSource } from "../src/infra/database/data-source";
import { cacheService } from "../src/infra/cache/redis";
import { computePositionResults } from "../src/modules/results/services/result.service";
import { Election } from "../src/modules/elections/entities/Election";
import { Candidate, CANDIDATE_POSITIONS } from "../src/modules/candidates/entities/Candidate";
import { Ballot } from "../src/modules/votes/entities/Ballot";
import { VoteParticipation } from "../src/modules/votes/entities/VoteParticipation";
import { User } from "../src/modules/users/entities/User";

const TEST_JWT_SECRET = "voteguard-test-jwt-secret-key-2026";

const makeToken = (userId: string, role: "admin" | "voter") =>
  jwt.sign({ userId, role }, TEST_JWT_SECRET, { expiresIn: "1h" });

describe("Per-Position Tallying & Result Masking", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    cacheService.clearMemoryFallback();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("computes winners, ties, percentages, and no_votes independently across all 5 positions", () => {
    const candidates = [
      // President: clear winner (60 vs 40)
      { id: "p1", fullName: "Ahmed Raza", position: "President" as const, manifesto: "A", imageUrl: "https://example.com/a.svg" },
      { id: "p2", fullName: "Hassan Ali", position: "President" as const, manifesto: "B", imageUrl: null },
      // Vice President: exact tie (25 vs 25)
      { id: "vp1", fullName: "Usman Khalid", position: "Vice President" as const, manifesto: "C", imageUrl: null },
      { id: "vp2", fullName: "Abdullah", position: "Vice President" as const, manifesto: "D", imageUrl: null },
      // General Secretary: clear winner (30 vs 10)
      { id: "gs1", fullName: "Hamza Tariq", position: "General Secretary" as const, manifesto: "E", imageUrl: null },
      { id: "gs2", fullName: "Hira Tariq", position: "General Secretary" as const, manifesto: "F", imageUrl: null },
      // Media Cameraman: no votes (0 vs 0)
      { id: "mc1", fullName: "Bilal Ahmed", position: "Media Cameraman" as const, manifesto: "G", imageUrl: null },
      { id: "mc2", fullName: "Daniyal Shah", position: "Media Cameraman" as const, manifesto: "H", imageUrl: null },
      // Graphic Designer: clear winner (18 vs 2)
      { id: "gd1", fullName: "Saad", position: "Graphic Designer" as const, manifesto: "I", imageUrl: null },
      { id: "gd2", fullName: "Noor Fatima", position: "Graphic Designer" as const, manifesto: "J", imageUrl: null }
    ];

    const counts = new Map<string, number>([
      ["p1", 60],
      ["p2", 40],
      ["vp1", 25],
      ["vp2", 25],
      ["gs1", 30],
      ["gs2", 10],
      ["gd1", 18],
      ["gd2", 2]
    ]);

    const positions = computePositionResults(candidates, counts);
    expect(positions).toHaveLength(CANDIDATE_POSITIONS.length);

    const president = positions.find((p) => p.position === "President")!;
    expect(president.totalVotes).toBe(100);
    expect(president.resultStatus).toBe("winner_declared");
    expect(president.winners).toHaveLength(1);
    expect(president.winners[0].candidateName).toBe("Ahmed Raza");
    expect(president.winners[0].percentage).toBe(60);
    expect(president.candidates[0].isWinner).toBe(true);
    expect(president.candidates[1].isWinner).toBe(false);

    const vp = positions.find((p) => p.position === "Vice President")!;
    expect(vp.totalVotes).toBe(50);
    expect(vp.resultStatus).toBe("tie");
    expect(vp.winners).toHaveLength(2);
    expect(vp.winners.map((w) => w.candidateName)).toEqual(["Abdullah", "Usman Khalid"]);
    expect(vp.winners.every((w) => w.percentage === 50)).toBe(true);

    const gs = positions.find((p) => p.position === "General Secretary")!;
    expect(gs.totalVotes).toBe(40);
    expect(gs.resultStatus).toBe("winner_declared");
    expect(gs.winners[0].candidateName).toBe("Hamza Tariq");
    expect(gs.winners[0].percentage).toBe(75);

    const mc = positions.find((p) => p.position === "Media Cameraman")!;
    expect(mc.totalVotes).toBe(0);
    expect(mc.resultStatus).toBe("no_votes");
    expect(mc.winners).toHaveLength(0);

    const gd = positions.find((p) => p.position === "Graphic Designer")!;
    expect(gd.totalVotes).toBe(20);
    expect(gd.resultStatus).toBe("winner_declared");
    expect(gd.winners[0].candidateName).toBe("Saad");
    expect(gd.winners[0].percentage).toBe(90);
  });

  it("masks candidate counts from voters while unpublished, isolates admin cache, and unmasks after publish", async () => {
    const electionId = "11111111-1111-4111-8111-111111111111";
    const mockElection: Election = {
      id: electionId,
      title: "Fall 2026 Student Council General Election",
      description: "Test election",
      startDate: new Date("2026-12-01T00:00:00Z"),
      endDate: new Date("2026-12-20T00:00:00Z"),
      status: "completed",
      targetClass: null,
      targetSection: null,
      resultsPublished: false,
      resultsPublishedAt: null,
      createdAt: new Date("2026-12-01T00:00:00Z"),
      updatedAt: new Date("2026-12-01T00:00:00Z")
    };

    const mockCandidates: Candidate[] = [
      { id: "c1", fullName: "Ahmed Raza", position: "President", manifesto: "Plan A", electionId, election: mockElection, imageUrl: "https://example.com/1.svg", createdAt: new Date() },
      { id: "c2", fullName: "Hassan Ali", position: "President", manifesto: "Plan B", electionId, election: mockElection, imageUrl: null, createdAt: new Date() },
      { id: "c3", fullName: "Usman Khalid", position: "Vice President", manifesto: "Plan C", electionId, election: mockElection, imageUrl: null, createdAt: new Date() },
      { id: "c4", fullName: "Abdullah", position: "Vice President", manifesto: "Plan D", electionId, election: mockElection, imageUrl: null, createdAt: new Date() },
      { id: "c5", fullName: "Hamza Tariq", position: "General Secretary", manifesto: "Plan E", electionId, election: mockElection, imageUrl: null, createdAt: new Date() },
      { id: "c6", fullName: "Hira Tariq", position: "General Secretary", manifesto: "Plan F", electionId, election: mockElection, imageUrl: null, createdAt: new Date() },
      { id: "c7", fullName: "Bilal Ahmed", position: "Media Cameraman", manifesto: "Plan G", electionId, election: mockElection, imageUrl: null, createdAt: new Date() },
      { id: "c8", fullName: "Daniyal Shah", position: "Media Cameraman", manifesto: "Plan H", electionId, election: mockElection, imageUrl: null, createdAt: new Date() },
      { id: "c9", fullName: "Saad", position: "Graphic Designer", manifesto: "Plan I", electionId, election: mockElection, imageUrl: null, createdAt: new Date() },
      { id: "c10", fullName: "Noor Fatima", position: "Graphic Designer", manifesto: "Plan J", electionId, election: mockElection, imageUrl: null, createdAt: new Date() }
    ];

    const ballotQueryBuilderSpy = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      groupBy: vi.fn().mockReturnThis(),
      getRawMany: vi.fn().mockResolvedValue([
        { candidateId: "c1", totalVotes: "7" },
        { candidateId: "c2", totalVotes: "3" },
        { candidateId: "c3", totalVotes: "6" },
        { candidateId: "c4", totalVotes: "4" },
        { candidateId: "c5", totalVotes: "8" },
        { candidateId: "c6", totalVotes: "2" },
        { candidateId: "c7", totalVotes: "5" },
        { candidateId: "c8", totalVotes: "5" },
        { candidateId: "c9", totalVotes: "9" },
        { candidateId: "c10", totalVotes: "1" }
      ])
    });

    vi.spyOn(AppDataSource, "getRepository").mockImplementation((entity: unknown) => {
      if (entity === Election) {
        return { findOne: vi.fn().mockResolvedValue(mockElection) } as never;
      }
      if (entity === Candidate) {
        return {
          count: vi.fn().mockResolvedValue(mockCandidates.length),
          find: vi.fn().mockResolvedValue(mockCandidates)
        } as never;
      }
      if (entity === Ballot) {
        return { createQueryBuilder: ballotQueryBuilderSpy } as never;
      }
      if (entity === VoteParticipation) {
        return { count: vi.fn().mockResolvedValue(10) } as never;
      }
      if (entity === User) {
        return {
          createQueryBuilder: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnThis(),
            andWhere: vi.fn().mockReturnThis(),
            getCount: vi.fn().mockResolvedValue(20)
          })
        } as never;
      }
      throw new Error("Unexpected repository request");
    });

    const adminToken = makeToken("admin-1", "admin");
    const voterToken = makeToken("voter-1", "voter");

    // 1. Admin previews unpublished completed election (populates :full cache)
    const adminRes = await request(app)
      .get(`/api/results/${electionId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.data.masked).toBe(false);
    expect(adminRes.body.data.previewOnly).toBe(true);
    expect(adminRes.body.data.resultsPublished).toBe(false);
    expect(adminRes.body.data.positions).toHaveLength(5);
    expect(adminRes.body.data.positions[0].winners[0].candidateName).toBe("Ahmed Raza");

    ballotQueryBuilderSpy.mockClear();

    // 2. Voter requests same election while unpublished -> MUST be masked & MUST NOT hit ballots table or leak admin cache!
    const maskedVoterRes = await request(app)
      .get(`/api/results/${electionId}`)
      .set("Authorization", `Bearer ${voterToken}`);

    expect(maskedVoterRes.status).toBe(200);
    expect(maskedVoterRes.body.data.masked).toBe(true);
    expect(maskedVoterRes.body.data.resultsPublished).toBe(false);
    expect(maskedVoterRes.body.data.sealReason).toBe("pending_audit");
    expect(maskedVoterRes.body.data.turnout).toEqual({
      eligibleVoters: 20,
      totalVotersParticipated: 10,
      totalParticipants: 10,
      turnoutPercentage: 50
    });
    expect(maskedVoterRes.body.data.positions).toEqual([]);
    expect(ballotQueryBuilderSpy).not.toHaveBeenCalled();

    // Raw JSON must contain ZERO candidate names or tallies
    const rawMaskedJson = JSON.stringify(maskedVoterRes.body);
    expect(rawMaskedJson).not.toContain("Ahmed Raza");
    expect(rawMaskedJson).not.toContain("Hassan Ali");
    expect(rawMaskedJson).not.toContain("winners");

    // 3. Publish results & clear cache -> Voter now receives full 5-position breakdown
    mockElection.resultsPublished = true;
    mockElection.resultsPublishedAt = new Date("2026-12-21T00:00:00Z");
    await cacheService.delByPrefix(`results:${electionId}:`);

    const publishedVoterRes = await request(app)
      .get(`/api/results/${electionId}`)
      .set("Authorization", `Bearer ${voterToken}`);

    expect(publishedVoterRes.status).toBe(200);
    expect(publishedVoterRes.body.data.masked).toBe(false);
    expect(publishedVoterRes.body.data.resultsPublished).toBe(true);
    expect(publishedVoterRes.body.data.positions).toHaveLength(5);
    expect(publishedVoterRes.body.data.totalBallotsCast).toBe(50);
    expect(publishedVoterRes.body.data.positions[0].winners[0].candidateName).toBe("Ahmed Raza");
    expect(publishedVoterRes.body.data.positions[3].resultStatus).toBe("tie");
  });

  it("serves live turnout count via cache-aside without hitting ballots or hammering PostgreSQL on repeat reads", async () => {
    const liveElectionId = "elec-live-count-1";
    const mockElection = {
      id: liveElectionId,
      title: "Live Turnout Election",
      description: "Active campus vote",
      status: "active",
      resultsPublished: false,
      resultsPublishedAt: null,
      targetClass: null,
      targetSection: null,
      startDate: new Date("2026-12-01T00:00:00Z"),
      endDate: new Date("2026-12-30T00:00:00Z")
    };

    const findElectionSpy = vi.fn().mockResolvedValue(mockElection);
    const ballotSpy = vi.fn();

    vi.spyOn(AppDataSource, "getRepository").mockImplementation((entity: unknown) => {
      if (entity === Election) return { findOne: findElectionSpy } as never;
      if (entity === Ballot) return { createQueryBuilder: ballotSpy } as never;
      if (entity === VoteParticipation) return { count: vi.fn().mockResolvedValue(14) } as never;
      if (entity === User) {
        return {
          createQueryBuilder: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnThis(),
            andWhere: vi.fn().mockReturnThis(),
            getCount: vi.fn().mockResolvedValue(50)
          })
        } as never;
      }
      throw new Error("Unexpected repository request");
    });

    const voterToken = makeToken("voter-live-1", "voter");

    const first = await request(app)
      .get(`/api/results/${liveElectionId}/live-count`)
      .set("Authorization", `Bearer ${voterToken}`);

    expect(first.status).toBe(200);
    expect(first.body.data.cached).toBe(false);
    expect(first.body.data.totalParticipants).toBe(14);
    expect(first.body.data.eligibleVoters).toBe(50);
    expect(first.body.data.turnoutPercentage).toBe(28);
    expect(first.body.data.ttlSeconds).toBe(10);
    expect(findElectionSpy).toHaveBeenCalledTimes(1);
    expect(ballotSpy).not.toHaveBeenCalled();

    // Second request within TTL is served directly from cache (ZERO extra DB queries)
    const second = await request(app)
      .get(`/api/results/${liveElectionId}/live-count`)
      .set("Authorization", `Bearer ${voterToken}`);

    expect(second.status).toBe(200);
    expect(second.body.data.cached).toBe(true);
    expect(second.body.data.totalParticipants).toBe(14);
    expect(findElectionSpy).toHaveBeenCalledTimes(1);
    expect(ballotSpy).not.toHaveBeenCalled();
  });

  it("serves public /api/results/live/public without auth via Redis cache-aside with zero ballot queries", async () => {
    const findElectionsSpy = vi.fn().mockResolvedValue([
      {
        id: "pub-elec-1",
        title: "Student Council 2026",
        status: "active",
        resultsPublished: false,
        targetClass: null,
        targetSection: null,
        startDate: new Date("2026-12-01T00:00:00Z"),
        endDate: new Date("2026-12-30T00:00:00Z")
      }
    ]);
    const ballotSpy = vi.fn();

    vi.spyOn(AppDataSource, "getRepository").mockImplementation((entity: unknown) => {
      if (entity === Election) return { find: findElectionsSpy } as never;
      if (entity === Ballot) return { createQueryBuilder: ballotSpy } as never;
      if (entity === VoteParticipation) return { count: vi.fn().mockResolvedValue(22) } as never;
      if (entity === User) {
        return {
          createQueryBuilder: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnThis(),
            andWhere: vi.fn().mockReturnThis(),
            getCount: vi.fn().mockResolvedValue(100)
          })
        } as never;
      }
      throw new Error("Unexpected repository request");
    });

    // No Authorization header required
    const first = await request(app).get("/api/results/live/public");
    expect(first.status).toBe(200);
    expect(first.body.data.cached).toBe(false);
    expect(first.body.data.totalActiveElections).toBe(1);
    expect(first.body.data.totalLiveVotesCast).toBe(22);
    expect(first.body.data.elections[0].turnoutPercentage).toBe(22);
    expect(findElectionsSpy).toHaveBeenCalledTimes(1);
    expect(ballotSpy).not.toHaveBeenCalled();

    // Second viewer hits cache directly (0 extra DB queries)
    const second = await request(app).get("/api/results/live/public");
    expect(second.status).toBe(200);
    expect(second.body.data.cached).toBe(true);
    expect(findElectionsSpy).toHaveBeenCalledTimes(1);
    expect(ballotSpy).not.toHaveBeenCalled();
  });
});
