import { AppDataSource } from "../../../infra/database/data-source";
import {
  CACHE_KEYS,
  cacheService,
  invalidateCandidateCaches
} from "../../../infra/cache/redis";

import { Candidate, CANDIDATE_POSITIONS } from "../entities/Candidate";
import type { CandidatePosition } from "../entities/Candidate";
import { Election } from "../../elections/entities/Election";

export const MIN_CANDIDATES_PER_POSITION = 2;
export const MAX_CANDIDATES_PER_POSITION = 3;

const EDITABLE_STATUSES = ["draft", "scheduled"];

const getCandidateRepo = () => AppDataSource.getRepository(Candidate);
const getElectionRepo = () => AppDataSource.getRepository(Election);

const getEditableElection = async (electionId: string, action: string) => {
  const election = await getElectionRepo().findOne({
    where: { id: electionId }
  });

  if (!election) {
    throw new Error("Election not found");
  }

  if (!EDITABLE_STATUSES.includes(election.status)) {
    throw new Error(
      `Candidates can only be ${action} before the election starts`
    );
  }

  return election;
};

const ensurePositionHasRoom = async (
  electionId: string,
  position: CandidatePosition
) => {
  const count = await getCandidateRepo().count({
    where: { electionId, position }
  });

  if (count >= MAX_CANDIDATES_PER_POSITION) {
    throw new Error(
      `${position} already has ${MAX_CANDIDATES_PER_POSITION} candidates`
    );
  }
};

export const createCandidate = async (
  electionId: string,
  data: {
    fullName: string;
    position: CandidatePosition;
    manifesto?: string | null;
    imageUrl?: string | null;
  }
) => {
  await getEditableElection(electionId, "added");
  await ensurePositionHasRoom(electionId, data.position);

  const candidateRepository = getCandidateRepo();
  const candidate = candidateRepository.create({
    fullName: data.fullName,
    position: data.position,
    manifesto: data.manifesto ?? null,
    electionId,
    imageUrl: data.imageUrl ?? null
  });

  const saved = await candidateRepository.save(candidate);
  await invalidateCandidateCaches(electionId);
  return saved;
};

export const getCandidatesByElection = async (electionId: string) => {
  const cacheKey = CACHE_KEYS.candidatesByElection(electionId);
  const cached = await cacheService.getJson<Candidate[]>(cacheKey);
  if (cached) {
    return cached;
  }

  const election = await getElectionRepo().findOne({
    where: { id: electionId }
  });

  if (!election) {
    throw new Error("Election not found");
  }

  const candidates = await getCandidateRepo().find({
    where: { electionId },
    order: { createdAt: "ASC" }
  });

  const sorted = candidates.sort(
    (a, b) =>
      CANDIDATE_POSITIONS.indexOf(a.position) -
      CANDIDATE_POSITIONS.indexOf(b.position)
  );

  await cacheService.setJson(cacheKey, sorted, 60);
  return sorted;
};

export const getCandidateById = async (candidateId: string) => {
  return getCandidateRepo().findOne({
    where: { id: candidateId }
  });
};

export const updateCandidate = async (
  candidateId: string,
  data: {
    fullName?: string;
    position?: CandidatePosition;
    manifesto?: string | null;
    imageUrl?: string | null;
  }
) => {
  const candidateRepository = getCandidateRepo();
  const candidate = await candidateRepository.findOne({
    where: { id: candidateId }
  });

  if (!candidate) {
    return null;
  }

  await getEditableElection(candidate.electionId, "edited");

  if (data.position && data.position !== candidate.position) {
    await ensurePositionHasRoom(candidate.electionId, data.position);
  }

  Object.assign(candidate, data);

  const saved = await candidateRepository.save(candidate);
  await invalidateCandidateCaches(candidate.electionId);
  return saved;
};

export const deleteCandidate = async (candidateId: string) => {
  const candidateRepository = getCandidateRepo();
  const candidate = await candidateRepository.findOne({
    where: { id: candidateId }
  });

  if (!candidate) {
    return null;
  }

  await getEditableElection(candidate.electionId, "deleted");

  const electionId = candidate.electionId;
  await candidateRepository.remove(candidate);
  await invalidateCandidateCaches(electionId);

  return true;
};
