import { AppDataSource } from "../../../infra/database/data-source";

import { Candidate, CANDIDATE_POSITIONS } from "../entities/Candidate";
import type { CandidatePosition } from "../entities/Candidate";
import { Election } from "../../elections/entities/Election";

const candidateRepository = AppDataSource.getRepository(Candidate);
const electionRepository = AppDataSource.getRepository(Election);

export const MIN_CANDIDATES_PER_POSITION = 2;
export const MAX_CANDIDATES_PER_POSITION = 3;

const EDITABLE_STATUSES = ["draft", "scheduled"];

const getEditableElection = async (electionId: string, action: string) => {
  const election = await electionRepository.findOne({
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
  const count = await candidateRepository.count({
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
    manifesto?: string;
  }
) => {
  await getEditableElection(electionId, "added");
  await ensurePositionHasRoom(electionId, data.position);

  const candidate = candidateRepository.create({
    fullName: data.fullName,
    position: data.position,
    manifesto: data.manifesto ?? null,
    electionId,
    imageUrl: null
  });

  return candidateRepository.save(candidate);
};

export const getCandidatesByElection = async (electionId: string) => {
  const election = await electionRepository.findOne({
    where: { id: electionId }
  });

  if (!election) {
    throw new Error("Election not found");
  }

  const candidates = await candidateRepository.find({
    where: { electionId },
    order: { createdAt: "ASC" }
  });

  // President -> Vice President -> ... wala fixed order (sort stable hai)
  return candidates.sort(
    (a, b) =>
      CANDIDATE_POSITIONS.indexOf(a.position) -
      CANDIDATE_POSITIONS.indexOf(b.position)
  );
};

export const updateCandidate = async (
  candidateId: string,
  data: {
    fullName?: string;
    position?: CandidatePosition;
    manifesto?: string | null;
  }
) => {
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

  return candidateRepository.save(candidate);
};

export const deleteCandidate = async (candidateId: string) => {
  const candidate = await candidateRepository.findOne({
    where: { id: candidateId }
  });

  if (!candidate) {
    return null;
  }

  await getEditableElection(candidate.electionId, "deleted");

  await candidateRepository.remove(candidate);

  return true;
};

// Agar yeh function election module mein import ho raha hai to naam same rakha hai.
export const activateElection = async (electionId: string) => {
  const election = await electionRepository.findOne({
    where: { id: electionId }
  });

  if (!election) {
    throw new Error("Election not found");
  }

  if (election.status !== "draft" && election.status !== "scheduled") {
    throw new Error("Only draft or scheduled elections can be activated");
  }

  if (new Date() > new Date(election.endDate)) {
    throw new Error("Election end date has already passed");
  }

  const rows = await candidateRepository
    .createQueryBuilder("candidate")
    .select("candidate.position", "position")
    .addSelect("COUNT(candidate.id)", "count")
    .where("candidate.electionId = :electionId", { electionId })
    .groupBy("candidate.position")
    .getRawMany<{ position: string; count: string }>();

  const counts = new Map(rows.map((row) => [row.position, Number(row.count)]));

  for (const position of CANDIDATE_POSITIONS) {
    const count = counts.get(position) ?? 0;

    if (count < MIN_CANDIDATES_PER_POSITION) {
      throw new Error(
        `${position} needs at least ${MIN_CANDIDATES_PER_POSITION} candidates (currently ${count})`
      );
    }
  }

  election.status = "active";

  return electionRepository.save(election);
};