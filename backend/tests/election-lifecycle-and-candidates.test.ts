import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../src/app";
import { AppDataSource } from "../src/infra/database/data-source";
import { cacheService } from "../src/infra/cache/redis";
import {
  activateElection,
  closeElection,
  publishElectionResults
} from "../src/modules/elections/services/election.service";
import { Election } from "../src/modules/elections/entities/Election";
import { Candidate, CANDIDATE_POSITIONS } from "../src/modules/candidates/entities/Candidate";
import { User } from "../src/modules/users/entities/User";
import { Notification } from "../src/modules/notifications/entities/Notification";

const TEST_JWT_SECRET = "voteguard-lifecycle-test-secret-2026";

describe("Election Lifecycle (Activate / Close / Publish) & Candidate HTTPS Photo Validation", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    cacheService.clearMemoryFallback();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks activation when any of the 5 positions has fewer than 2 candidates, then succeeds once all 5 have >= 2", async () => {
    const electionId = "33333333-3333-4333-8333-333333333333";
    const election: Election = {
      id: electionId,
      title: "Lifecycle Test Election",
      description: null,
      startDate: new Date(Date.now() - 1000),
      endDate: new Date(Date.now() + 86_400_000),
      status: "draft",
      targetClass: null,
      targetSection: null,
      resultsPublished: false,
      resultsPublishedAt: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    let rawPositionCounts: Array<{ position: string; count: string }> = [
      { position: "President", count: "2" },
      { position: "Vice President", count: "2" },
      { position: "General Secretary", count: "2" },
      { position: "Media Cameraman", count: "2" },
      { position: "Graphic Designer", count: "1" }
    ];

    vi.spyOn(AppDataSource, "getRepository").mockImplementation((entity: unknown) => {
      if (entity === Election) {
        return {
          findOne: vi.fn().mockResolvedValue(election),
          save: vi.fn().mockImplementation(async (e: Election) => e)
        } as never;
      }
      if (entity === Candidate) {
        return {
          createQueryBuilder: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnThis(),
            addSelect: vi.fn().mockReturnThis(),
            where: vi.fn().mockReturnThis(),
            groupBy: vi.fn().mockReturnThis(),
            getRawMany: vi.fn().mockImplementation(async () => rawPositionCounts)
          })
        } as never;
      }
      throw new Error("Unexpected repo");
    });

    await expect(activateElection(electionId)).rejects.toThrow(
      "Graphic Designer needs at least 2 candidates (currently 1)"
    );

    rawPositionCounts = CANDIDATE_POSITIONS.map((position) => ({
      position,
      count: "2"
    }));

    const activated = await activateElection(electionId);
    expect(activated.status).toBe("active");
    expect(activated.resultsPublished).toBe(false);
  });

  it("closes active election in sealed state, blocks publishing while active, and broadcasts notifications on publish", async () => {
    const electionId = "44444444-4444-4444-8444-444444444444";
    const election: Election = {
      id: electionId,
      title: "Close & Publish Test Election",
      description: null,
      startDate: new Date(Date.now() - 86_400_000),
      endDate: new Date(Date.now() + 86_400_000),
      status: "active",
      targetClass: null,
      targetSection: null,
      resultsPublished: false,
      resultsPublishedAt: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const savedNotifications: Array<Record<string, unknown>> = [];

    vi.spyOn(AppDataSource, "getRepository").mockImplementation((entity: unknown) => {
      if (entity === Election) {
        return {
          findOne: vi.fn().mockResolvedValue(election),
          save: vi.fn().mockImplementation(async (e: Election) => e)
        } as never;
      }
      if (entity === User) {
        return {
          createQueryBuilder: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnThis(),
            where: vi.fn().mockReturnThis(),
            andWhere: vi.fn().mockReturnThis(),
            getMany: vi.fn().mockResolvedValue([{ id: "v1" }, { id: "v2" }, { id: "v3" }])
          })
        } as never;
      }
      if (entity === Notification) {
        return {
          create: (obj: Record<string, unknown>) => obj,
          save: async (rows: Array<Record<string, unknown>>) => {
            savedNotifications.push(...rows);
            return rows;
          }
        } as never;
      }
      throw new Error("Unexpected repo");
    });

    // Cannot publish while still active
    await expect(publishElectionResults(electionId)).rejects.toThrow(
      "Election must be completed before publishing results"
    );

    // Close -> completed + sealed
    const closed = await closeElection(electionId);
    expect(closed.status).toBe("completed");
    expect(closed.resultsPublished).toBe(false);
    expect(closed.resultsPublishedAt).toBeNull();

    // Publish -> unsealed + notifications dispatched
    const published = await publishElectionResults(electionId);
    expect(published.election.resultsPublished).toBe(true);
    expect(published.election.resultsPublishedAt).toBeInstanceOf(Date);
    expect(published.notificationsSent).toBe(3);
    expect(savedNotifications).toHaveLength(3);
    expect(savedNotifications[0].type).toBe("results_published");

    // Re-publishing is idempotent (0 duplicate notifications)
    const secondPublish = await publishElectionResults(electionId);
    expect(secondPublish.notificationsSent).toBe(0);
    expect(savedNotifications).toHaveLength(3);
  });

  it("accepts valid HTTPS imageUrl on PATCH /api/candidates/:id/image and rejects javascript: URLs", async () => {
    const adminToken = jwt.sign(
      { userId: "admin-1", role: "admin" },
      TEST_JWT_SECRET,
      { expiresIn: "1h" }
    );
    const candidateId = "55555555-5555-4555-8555-555555555555";
    const electionId = "66666666-6666-4666-8666-666666666666";

    const mockCandidate = {
      id: candidateId,
      fullName: "Ahmed Raza",
      position: "President",
      manifesto: "Plan",
      electionId,
      imageUrl: null as string | null
    };

    vi.spyOn(AppDataSource, "getRepository").mockImplementation((entity: unknown) => {
      if (entity === Candidate) {
        return {
          findOne: vi.fn().mockResolvedValue(mockCandidate),
          save: vi.fn().mockImplementation(async (c: typeof mockCandidate) => c)
        } as never;
      }
      if (entity === Election) {
        return {
          findOne: vi.fn().mockResolvedValue({ id: electionId, status: "draft" })
        } as never;
      }
      throw new Error("Unexpected repo");
    });

    const badRes = await request(app)
      .patch(`/api/candidates/${candidateId}/image`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ imageUrl: "javascript:alert(1)" });

    expect(badRes.status).toBe(400);

    const goodRes = await request(app)
      .patch(`/api/candidates/${candidateId}/image`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ imageUrl: "https://api.dicebear.com/9.x/initials/svg?seed=Ahmed+Raza" });

    expect(goodRes.status).toBe(200);
    expect(goodRes.body.data.imageUrl).toBe(
      "https://api.dicebear.com/9.x/initials/svg?seed=Ahmed+Raza"
    );
  });
});
