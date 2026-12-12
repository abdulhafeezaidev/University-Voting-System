import { createHash, randomUUID } from "crypto";
import { In } from "typeorm";

import { AppDataSource } from "../../../infra/database/data-source";
import {
  cacheService,
  invalidateVoteCaches
} from "../../../infra/cache/redis";

import { User } from "../../users/entities/User";
import { Election } from "../../elections/entities/Election";
import {
  Candidate,
  CANDIDATE_POSITIONS
} from "../../candidates/entities/Candidate";
import type { CandidatePosition } from "../../candidates/entities/Candidate";
import { notifyVoteConfirmation } from "../../notifications/services/notification.service";

import { VoteParticipation } from "../entities/VoteParticipation";
import { Ballot } from "../entities/Ballot";

export class VoteError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = "VOTE_ERROR") {
    super(message);
    this.name = "VoteError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface Selection {
  position: CandidatePosition;
  candidateId: string;
}

export interface CastVoteInput {
  voterId: string;
  electionId: string;
  selections: Selection[];
}

/**
 * Computes an anonymous 64-char SHA-256 audit receipt token.
 * Strictly excludes voterId and candidateId so ballot secrecy cannot be broken.
 */
export const generateAuditReceiptToken = (
  participationId: string,
  electionId: string,
  participatedAt: Date
): string => {
  const serverSalt =
    process.env.RECEIPT_SECRET ||
    process.env.JWT_SECRET ||
    "voteguard-receipt-salt";

  return createHash("sha256")
    .update(
      `${participationId}:${electionId}:${participatedAt.toISOString()}:${serverSalt}`
    )
    .digest("hex");
};

export const formatAuditReceiptShort = (receiptHash: string): string =>
  `VG-${receiptHash.slice(0, 8).toUpperCase()}`;

export const castVote = async (data: CastVoteInput) => {
  // Layer 1: Distributed Redis lock (with atomic in-memory fallback)
  const lockToken = await cacheService.acquireVoteLock(
    data.electionId,
    data.voterId,
    10000
  );

  if (!lockToken) {
    throw new VoteError(
      "Vote submission already in progress",
      409,
      "VOTE_IN_PROGRESS"
    );
  }

  try {
    // Layer 2: Atomic PostgreSQL transaction guarded by UNIQUE (voterId, electionId)
    const committed = await AppDataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);
      const electionRepository = manager.getRepository(Election);
      const candidateRepository = manager.getRepository(Candidate);
      const participationRepository = manager.getRepository(VoteParticipation);
      const ballotRepository = manager.getRepository(Ballot);

      // 1. Verify active approved student account
      const voter = await userRepository.findOne({
        where: { id: data.voterId, role: "voter", isActive: true }
      });

      if (!voter || !voter.className || !voter.section) {
        throw new VoteError(
          "Approved student account not found",
          403,
          "INELIGIBLE_VOTER"
        );
      }

      // 2. Verify election exists
      const election = await electionRepository.findOne({
        where: { id: data.electionId }
      });

      if (!election) {
        throw new VoteError("Election not found", 404, "ELECTION_NOT_FOUND");
      }

      // 3. Verify active status and voting window
      const now = new Date();
      if (
        election.status !== "active" ||
        now < new Date(election.startDate) ||
        now > new Date(election.endDate)
      ) {
        throw new VoteError(
          "Election is not currently active",
          400,
          "ELECTION_INACTIVE"
        );
      }

      // 4. Class eligibility
      if (
        election.targetClass &&
        election.targetClass.trim().toLowerCase() !==
          voter.className.trim().toLowerCase()
      ) {
        throw new VoteError(
          "You are not eligible for this class election",
          403,
          "INELIGIBLE_CLASS"
        );
      }

      // 5. Section eligibility
      if (
        election.targetSection &&
        election.targetSection.trim().toLowerCase() !==
          voter.section.trim().toLowerCase()
      ) {
        throw new VoteError(
          "You are not eligible for this section election",
          403,
          "INELIGIBLE_SECTION"
        );
      }

      // 6. Verify all 5 canonical positions are covered uniquely
      const selectedPositions = data.selections.map((s) => s.position);
      const hasAllPositions =
        data.selections.length === CANDIDATE_POSITIONS.length &&
        new Set(selectedPositions).size === CANDIDATE_POSITIONS.length &&
        CANDIDATE_POSITIONS.every((p) => selectedPositions.includes(p));

      if (!hasAllPositions) {
        throw new VoteError(
          "Select exactly one candidate for every position",
          400,
          "INVALID_BALLOT"
        );
      }

      // 7. Batch-verify every selected candidate belongs to this election & position
      const candidates = await candidateRepository.find({
        where: {
          id: In(data.selections.map((s) => s.candidateId)),
          electionId: data.electionId
        }
      });

      const candidateMap = new Map(candidates.map((c) => [c.id, c]));

      for (const selection of data.selections) {
        const candidate = candidateMap.get(selection.candidateId);

        if (!candidate) {
          throw new VoteError(
            "Candidate does not belong to this election",
            400,
            "INVALID_BALLOT"
          );
        }

        if (candidate.position !== selection.position) {
          throw new VoteError(
            `Selected candidate is not running for ${selection.position}`,
            400,
            "INVALID_BALLOT"
          );
        }
      }

      // 8. Check prior participation
      const existing = await participationRepository.findOne({
        where: { voterId: data.voterId, electionId: data.electionId }
      });

      if (existing) {
        throw new VoteError(
          "You have already voted in this election",
          409,
          "ALREADY_VOTED"
        );
      }

      // 9. Generate cryptographic SHA-256 audit receipt token & record participation
      const participationId = randomUUID();
      const participatedAt = new Date();
      const receiptHash = generateAuditReceiptToken(
        participationId,
        data.electionId,
        participatedAt
      );

      const participation = await participationRepository.save(
        participationRepository.create({
          id: participationId,
          voterId: data.voterId,
          electionId: data.electionId,
          receiptHash,
          participatedAt
        })
      );

      // 10. Save 5 anonymous ballots (zero voterId, zero receiptHash)
      await ballotRepository.save(
        data.selections.map((selection) =>
          ballotRepository.create({
            electionId: data.electionId,
            position: selection.position,
            candidateId: selection.candidateId
          })
        )
      );

      return {
        participation,
        receiptHash,
        electionTitle: election.title
      };
    });

    const auditReceiptShort = formatAuditReceiptShort(committed.receiptHash);

    // Post-commit: invalidate caches & dispatch non-blocking confirmation notification
    await invalidateVoteCaches(data.electionId);
    void notifyVoteConfirmation(
      data.voterId,
      committed.electionTitle,
      auditReceiptShort
    );

    return {
      message: "Your votes were submitted successfully",
      receiptId: committed.participation.id,
      auditReceiptToken: committed.receiptHash,
      auditReceiptShort,
      electionId: data.electionId,
      positionsCount: CANDIDATE_POSITIONS.length,
      submittedAt: committed.participation.participatedAt
    };
  } catch (error) {
    if (error instanceof VoteError) {
      throw error;
    }

    const databaseError = error as {
      driverError?: { code?: string };
      code?: string;
      message?: string;
    };

    const pgCode = databaseError.driverError?.code || databaseError.code;

    // 23505 = PostgreSQL unique constraint violation on (voterId, electionId)
    if (pgCode === "23505") {
      throw new VoteError(
        "You have already voted in this election",
        409,
        "ALREADY_VOTED"
      );
    }

    if (
      pgCode === "53300" ||
      pgCode === "57014" ||
      databaseError.message?.toLowerCase().includes("timeout")
    ) {
      throw new VoteError(
        "Database temporarily busy. Please try again.",
        503,
        "SERVICE_BUSY"
      );
    }

    throw error;
  } finally {
    await cacheService.releaseVoteLock(data.electionId, data.voterId, lockToken);
  }
};

export const getVotingHistory = async (voterId: string) => {
  const participationRepository =
    AppDataSource.getRepository(VoteParticipation);
  const electionRepository = AppDataSource.getRepository(Election);

  const participations = await participationRepository.find({
    where: { voterId },
    order: { participatedAt: "DESC" }
  });

  const electionIds = [
    ...new Set(participations.map((record) => record.electionId))
  ];

  const elections: Election[] = electionIds.length
    ? await electionRepository.find({ where: { id: In(electionIds) } })
    : [];

  const electionMap = new Map<string, Election>(
    elections.map((election) => [election.id, election])
  );

  return participations.map((record) => {
    const election = electionMap.get(record.electionId);
    const token =
      record.receiptHash ??
      generateAuditReceiptToken(
        record.id,
        record.electionId,
        new Date(record.participatedAt)
      );

    return {
      id: record.id,
      electionId: record.electionId,
      electionTitle: election?.title || "University Election",
      electionStatus: election?.status || "completed",
      resultsPublished: Boolean(election?.resultsPublished),
      status: "Submitted",
      auditReceiptToken: token,
      auditReceiptShort: formatAuditReceiptShort(token),
      participatedAt: record.participatedAt
    };
  });
};
