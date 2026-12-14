import { In } from "typeorm";
import { AppDataSource } from "../../../infra/database/data-source";
import { CACHE_KEYS, cacheService } from "../../../infra/cache/redis";
import { Election } from "../../elections/entities/Election";
import {
  Candidate,
  CANDIDATE_POSITIONS
} from "../../candidates/entities/Candidate";
import type { CandidatePosition } from "../../candidates/entities/Candidate";
import { Ballot } from "../../votes/entities/Ballot";
import { VoteParticipation } from "../../votes/entities/VoteParticipation";
import { User } from "../../users/entities/User";
import type { UserRole } from "../../users/entities/User";

export interface PositionCandidateTally {
  candidateId: string;
  candidateName: string;
  position: CandidatePosition;
  manifesto: string | null;
  imageUrl: string | null;
  totalVotes: number;
  percentage: number;
  isWinner: boolean;
}

export interface PositionResult {
  position: CandidatePosition;
  totalVotes: number;
  resultStatus: "no_votes" | "tie" | "winner_declared";
  winners: Array<{
    candidateId: string;
    candidateName: string;
    imageUrl: string | null;
    totalVotes: number;
    percentage: number;
  }>;
  candidates: PositionCandidateTally[];
}

export interface ElectionTurnout {
  eligibleVoters: number;
  totalVotersParticipated: number;
  totalParticipants: number;
  turnoutPercentage: number;
}

export interface SerializedElectionSummary {
  id: string;
  title: string;
  description: string | null;
  status: Election["status"];
  targetClass: string | null;
  targetSection: string | null;
  startDate: Date;
  endDate: Date;
  resultsPublished: boolean;
  resultsPublishedAt: Date | null;
}

export interface MaskedElectionResult {
  masked: true;
  resultsPublished: false;
  resultsPublishedAt: null;
  sealReason: "active_voting" | "pending_audit";
  message: string;
  election: SerializedElectionSummary;
  turnout: ElectionTurnout;
  totalCandidates: number;
  positions: [];
}

export interface UnmaskedElectionResult {
  masked: false;
  previewOnly: boolean;
  resultsPublished: boolean;
  resultsPublishedAt: Date | null;
  election: SerializedElectionSummary;
  turnout: ElectionTurnout;
  totalCandidates: number;
  totalParticipants: number;
  totalVotersParticipated: number;
  eligibleVoters: number;
  turnoutPercentage: number;
  totalBallotsCast: number;
  positions: PositionResult[];
}

export type ElectionResultPayload =
  | MaskedElectionResult
  | UnmaskedElectionResult;

const serializeElection = (election: Election): SerializedElectionSummary => ({
  id: election.id,
  title: election.title,
  description: election.description,
  status: election.status,
  targetClass: election.targetClass,
  targetSection: election.targetSection,
  startDate: election.startDate,
  endDate: election.endDate,
  resultsPublished: Boolean(election.resultsPublished),
  resultsPublishedAt: election.resultsPublishedAt ?? null
});

/**
 * Pure per-position tally calculator across the 5 canonical positions.
 * Independently computes totalVotes, percentages, winners, and tie/no_votes status per position.
 */
export const computePositionResults = (
  candidates: Array<
    Pick<Candidate, "id" | "fullName" | "position" | "manifesto" | "imageUrl">
  >,
  ballotCountMap: Map<string, number>
): PositionResult[] => {
  return CANDIDATE_POSITIONS.map((position) => {
    const positionCandidates = candidates.filter(
      (candidate) => candidate.position === position
    );

    const rawCounts = positionCandidates.map((candidate) => ({
      candidateId: candidate.id,
      candidateName: candidate.fullName,
      position,
      manifesto: candidate.manifesto ?? null,
      imageUrl: candidate.imageUrl ?? null,
      totalVotes: ballotCountMap.get(candidate.id) ?? 0
    }));

    const totalVotes = rawCounts.reduce(
      (sum, item) => sum + item.totalVotes,
      0
    );

    const highestVotes = Math.max(
      0,
      ...rawCounts.map((item) => item.totalVotes)
    );

    const withPercentages: PositionCandidateTally[] = rawCounts
      .map((item) => {
        const percentage =
          totalVotes === 0
            ? 0
            : Number(((item.totalVotes / totalVotes) * 100).toFixed(2));
        const isWinner = totalVotes > 0 && item.totalVotes === highestVotes;

        return {
          ...item,
          percentage,
          isWinner
        };
      })
      .sort(
        (a, b) =>
          b.totalVotes - a.totalVotes ||
          a.candidateName.localeCompare(b.candidateName)
      );

    const winners = withPercentages
      .filter((item) => item.isWinner)
      .map((item) => ({
        candidateId: item.candidateId,
        candidateName: item.candidateName,
        imageUrl: item.imageUrl,
        totalVotes: item.totalVotes,
        percentage: item.percentage
      }));

    const resultStatus: PositionResult["resultStatus"] =
      totalVotes === 0
        ? "no_votes"
        : winners.length > 1
          ? "tie"
          : "winner_declared";

    return {
      position,
      totalVotes,
      resultStatus,
      winners,
      candidates: withPercentages
    };
  });
};

export const computeElectionTurnout = async (
  election: Election
): Promise<ElectionTurnout> => {
  const userRepo = AppDataSource.getRepository(User);
  const participationRepo = AppDataSource.getRepository(VoteParticipation);

  const eligibleQuery = userRepo
    .createQueryBuilder("user")
    .where("user.role = :role", { role: "voter" })
    .andWhere("user.isActive = :isActive", { isActive: true });

  if (election.targetClass) {
    eligibleQuery.andWhere(
      "LOWER(TRIM(user.className)) = LOWER(TRIM(:targetClass))",
      { targetClass: election.targetClass }
    );
  }

  if (election.targetSection) {
    eligibleQuery.andWhere(
      "LOWER(TRIM(user.section)) = LOWER(TRIM(:targetSection))",
      { targetSection: election.targetSection }
    );
  }

  const [eligibleVoters, totalVotersParticipated] = await Promise.all([
    eligibleQuery.getCount(),
    participationRepo.count({ where: { electionId: election.id } })
  ]);

  const turnoutPercentage =
    eligibleVoters === 0
      ? 0
      : Number(((totalVotersParticipated / eligibleVoters) * 100).toFixed(2));

  return {
    eligibleVoters,
    totalVotersParticipated,
    totalParticipants: totalVotersParticipated,
    turnoutPercentage
  };
};

const buildMaskedResult = async (
  election: Election
): Promise<MaskedElectionResult> => {
  const cacheKey = CACHE_KEYS.resultsMasked(election.id);
  const cached = await cacheService.getJson<MaskedElectionResult>(cacheKey);
  if (cached) {
    return cached;
  }

  // Strictly NEVER query ballots grouped by candidateId when masked!
  const candidateRepo = AppDataSource.getRepository(Candidate);
  const [turnout, totalCandidates] = await Promise.all([
    computeElectionTurnout(election),
    candidateRepo.count({ where: { electionId: election.id } })
  ]);

  const payload: MaskedElectionResult = {
    masked: true,
    resultsPublished: false,
    resultsPublishedAt: null,
    sealReason:
      election.status === "completed" ? "pending_audit" : "active_voting",
    message: "Results are sealed pending official audit and publication.",
    election: serializeElection(election),
    turnout,
    totalCandidates,
    positions: []
  };

  await cacheService.setJson(cacheKey, payload, 20);
  return payload;
};

const buildUnmaskedResult = async (
  election: Election
): Promise<UnmaskedElectionResult> => {
  const cacheKey = CACHE_KEYS.resultsFull(election.id);
  const cached = await cacheService.getJson<UnmaskedElectionResult>(cacheKey);
  if (cached) {
    return cached;
  }

  const candidateRepository = AppDataSource.getRepository(Candidate);
  const ballotRepository = AppDataSource.getRepository(Ballot);

  const [candidates, voteCounts, turnout] = await Promise.all([
    candidateRepository.find({
      where: { electionId: election.id },
      order: { fullName: "ASC" }
    }),
    ballotRepository
      .createQueryBuilder("ballot")
      .select("ballot.candidateId", "candidateId")
      .addSelect("COUNT(ballot.id)", "totalVotes")
      .where("ballot.electionId = :electionId", {
        electionId: election.id
      })
      .groupBy("ballot.candidateId")
      .getRawMany<{ candidateId: string; totalVotes: string }>(),
    computeElectionTurnout(election)
  ]);

  const countMap = new Map(
    voteCounts.map((item) => [item.candidateId, Number(item.totalVotes)])
  );

  const positions = computePositionResults(candidates, countMap);
  const totalBallotsCast = positions.reduce(
    (sum, position) => sum + position.totalVotes,
    0
  );

  const payload: UnmaskedElectionResult = {
    masked: false,
    previewOnly: !election.resultsPublished,
    resultsPublished: Boolean(election.resultsPublished),
    resultsPublishedAt: election.resultsPublishedAt ?? null,
    election: serializeElection(election),
    turnout,
    totalCandidates: candidates.length,
    totalParticipants: turnout.totalVotersParticipated,
    totalVotersParticipated: turnout.totalVotersParticipated,
    eligibleVoters: turnout.eligibleVoters,
    turnoutPercentage: turnout.turnoutPercentage,
    totalBallotsCast,
    positions
  };

  await cacheService.setJson(cacheKey, payload, 30);
  return payload;
};

export const getElectionResultsForRole = async (
  electionId: string,
  role: UserRole
): Promise<ElectionResultPayload> => {
  const electionRepository = AppDataSource.getRepository(Election);

  const election = await electionRepository.findOne({
    where: { id: electionId }
  });

  if (!election) {
    throw new Error("Election not found");
  }

  const isPublished =
    election.status === "completed" && election.resultsPublished === true;

  // Enforce server-side result masking for non-admin callers whenever unpublished
  if (role !== "admin" && !isPublished) {
    return buildMaskedResult(election);
  }

  return buildUnmaskedResult(election);
};

export const getElectionResults = async (
  electionId: string,
  includeUnpublished = true
): Promise<ElectionResultPayload> => {
  return getElectionResultsForRole(
    electionId,
    includeUnpublished ? "admin" : "voter"
  );
};

export const getAllAdminResults = async (): Promise<
  UnmaskedElectionResult[]
> => {
  const electionRepository = AppDataSource.getRepository(Election);

  const elections = await electionRepository.find({
    order: { createdAt: "DESC" }
  });

  return Promise.all(
    elections.map((election) => buildUnmaskedResult(election))
  );
};

export interface LiveElectionCount {
  electionId: string;
  electionTitle: string;
  status: string;
  resultsPublished: boolean;
  totalParticipants: number;
  eligibleVoters: number;
  turnoutPercentage: number;
  cached: boolean;
  cacheMode: "redis" | "fallback-memory";
  ttlSeconds: number;
  asOf: string;
}

const LIVE_COUNT_TTL_SECONDS = 10;

/**
 * High-concurrency Redis Cache-Aside live turnout counter.
 * First request populates Redis (10s TTL); subsequent requests from 50+ users
 * are served directly from cache without hitting PostgreSQL.
 * Never queries `ballots`, so candidate tallies remain strictly masked.
 */
export const getLiveElectionCount = async (
  electionId: string
): Promise<LiveElectionCount> => {
  const cacheKey = CACHE_KEYS.resultsLiveCount(electionId);
  const cached = await cacheService.getJson<LiveElectionCount>(cacheKey);
  if (cached) {
    return {
      ...cached,
      cached: true,
      cacheMode: cacheService.getMode()
    };
  }

  const electionRepository = AppDataSource.getRepository(Election);
  const election = await electionRepository.findOne({
    where: { id: electionId }
  });

  if (!election) {
    throw new Error("Election not found");
  }

  const turnout = await computeElectionTurnout(election);
  const payload: LiveElectionCount = {
    electionId: election.id,
    electionTitle: election.title,
    status: election.status,
    resultsPublished: Boolean(election.resultsPublished),
    totalParticipants: turnout.totalVotersParticipated,
    eligibleVoters: turnout.eligibleVoters,
    turnoutPercentage: turnout.turnoutPercentage,
    cached: false,
    cacheMode: cacheService.getMode(),
    ttlSeconds: LIVE_COUNT_TTL_SECONDS,
    asOf: new Date().toISOString()
  };

  await cacheService.setJson(cacheKey, payload, LIVE_COUNT_TTL_SECONDS);
  return payload;
};

export interface PublicLiveElectionItem {
  id: string;
  title: string;
  status: string;
  resultsPublished: boolean;
  targetClass: string | null;
  targetSection: string | null;
  startDate: Date;
  endDate: Date;
  totalParticipants: number;
  eligibleVoters: number;
  turnoutPercentage: number;
}

export interface PublicLiveSummary {
  cached: boolean;
  cacheMode: "redis" | "fallback-memory";
  ttlSeconds: number;
  asOf: string;
  totalActiveElections: number;
  totalLiveVotesCast: number;
  elections: PublicLiveElectionItem[];
}

/**
 * Public (unauthenticated) live turnout monitor served from Upstash Redis (10s TTL).
 * Strictly NEVER queries `ballots` — candidate tallies remain sealed.
 */
export const getPublicLiveElectionsSummary =
  async (): Promise<PublicLiveSummary> => {
    const cacheKey = CACHE_KEYS.resultsPublicLive;
    const cached = await cacheService.getJson<PublicLiveSummary>(cacheKey);
    if (cached) {
      return {
        ...cached,
        cached: true,
        cacheMode: cacheService.getMode()
      };
    }

    const electionRepository = AppDataSource.getRepository(Election);
    const elections = await electionRepository.find({
      where: { status: In(["active", "completed"]) },
      order: { startDate: "DESC" }
    });

    const items = await Promise.all(
      elections.map(async (election) => {
        const turnout = await computeElectionTurnout(election);
        return {
          id: election.id,
          title: election.title,
          status: election.status,
          resultsPublished: Boolean(election.resultsPublished),
          targetClass: election.targetClass ?? null,
          targetSection: election.targetSection ?? null,
          startDate: election.startDate,
          endDate: election.endDate,
          totalParticipants: turnout.totalVotersParticipated,
          eligibleVoters: turnout.eligibleVoters,
          turnoutPercentage: turnout.turnoutPercentage
        };
      })
    );

    // Show active elections first, then completed
    items.sort((a, b) => {
      if (a.status === "active" && b.status !== "active") return -1;
      if (a.status !== "active" && b.status === "active") return 1;
      return 0;
    });

    const activeItems = items.filter((item) => item.status === "active");
    const payload: PublicLiveSummary = {
      cached: false,
      cacheMode: cacheService.getMode(),
      ttlSeconds: LIVE_COUNT_TTL_SECONDS,
      asOf: new Date().toISOString(),
      totalActiveElections: activeItems.length,
      totalLiveVotesCast: activeItems.reduce(
        (sum, item) => sum + item.totalParticipants,
        0
      ),
      elections: items
    };

    await cacheService.setJson(cacheKey, payload, LIVE_COUNT_TTL_SECONDS);
    return payload;
  };
