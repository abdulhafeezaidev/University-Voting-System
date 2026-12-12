import { AppDataSource } from "../../../infra/database/data-source";
import {
  CACHE_KEYS,
  cacheService,
  invalidateElectionCaches
} from "../../../infra/cache/redis";
import {
  Candidate,
  CANDIDATE_POSITIONS
} from "../../candidates/entities/Candidate";
import { MIN_CANDIDATES_PER_POSITION } from "../../candidates/services/candidate.service";
import { User } from "../../users/entities/User";
import { notifyResultsPublished } from "../../notifications/services/notification.service";
import { Election } from "../entities/Election";

const getElectionRepo = () => AppDataSource.getRepository(Election);
const getUserRepo = () => AppDataSource.getRepository(User);
const getCandidateRepo = () => AppDataSource.getRepository(Candidate);

export const createElection = async (data: {
  title: string;
  description?: string | null;
  startDate: string;
  endDate: string;
  targetClass?: string | null;
  targetSection?: string | null;
}) => {
  const electionRepository = getElectionRepo();
  const election = electionRepository.create({
    title: data.title,
    description: data.description ?? null,
    startDate: new Date(data.startDate),
    endDate: new Date(data.endDate),
    targetClass: data.targetClass ?? null,
    targetSection: data.targetSection ?? null,
    status: "draft",
    resultsPublished: false,
    resultsPublishedAt: null
  });

  const saved = await electionRepository.save(election);
  await invalidateElectionCaches(saved.id);
  return saved;
};

export const getAllElections = async () => {
  const cached = await cacheService.getJson<Election[]>(CACHE_KEYS.electionsAll);
  if (cached) {
    return cached;
  }

  const elections = await getElectionRepo().find({
    order: { createdAt: "DESC" }
  });

  await cacheService.setJson(CACHE_KEYS.electionsAll, elections, 30);
  return elections;
};

// Admin sees all elections. Voters see only elections for their class/section.
export const getElectionsForUser = async (
  userId: string,
  role: "admin" | "voter"
) => {
  if (role === "admin") {
    return await getAllElections();
  }

  const user = await getUserRepo().findOne({
    where: { id: userId, role: "voter", isActive: true }
  });

  if (!user) {
    throw new Error("Student account not found or inactive");
  }

  const scopeKey = CACHE_KEYS.electionsScope(user.className, user.section);
  const cached = await cacheService.getJson<Election[]>(scopeKey);
  if (cached) {
    return cached;
  }

  const query = getElectionRepo()
    .createQueryBuilder("election")
    .orderBy("election.createdAt", "DESC");

  if (!user.className) {
    query.where("election.targetClass IS NULL");
  } else {
    query.where(
      `(
        election.targetClass IS NULL
        OR (
          LOWER(TRIM(election.targetClass)) = LOWER(TRIM(:className))
          AND (
            election.targetSection IS NULL
            OR LOWER(TRIM(election.targetSection)) = LOWER(TRIM(:section))
          )
        )
      )`,
      {
        className: user.className,
        section: user.section ?? ""
      }
    );
  }

  const elections = await query.getMany();
  await cacheService.setJson(scopeKey, elections, 30);
  return elections;
};

export const getElectionById = async (id: string) => {
  return await getElectionRepo().findOne({
    where: { id }
  });
};

// Prevent voters from opening an election outside their class/section.
export const getElectionForUser = async (
  electionId: string,
  userId: string,
  role: "admin" | "voter"
) => {
  const election = await getElectionById(electionId);

  if (!election) {
    return null;
  }

  if (role === "admin") {
    return election;
  }

  const user = await getUserRepo().findOne({
    where: { id: userId, role: "voter", isActive: true }
  });

  if (!user) {
    throw new Error("Student account not found or inactive");
  }

  if (election.targetClass === null) {
    return election;
  }

  if (
    !user.className ||
    user.className.trim().toLowerCase() !==
      election.targetClass.trim().toLowerCase()
  ) {
    return null;
  }

  if (
    election.targetSection !== null &&
    (!user.section ||
      user.section.trim().toLowerCase() !==
        election.targetSection.trim().toLowerCase())
  ) {
    return null;
  }

  return election;
};

export const updateElection = async (
  id: string,
  data: {
    title?: string;
    description?: string | null;
    startDate?: string;
    endDate?: string;
    targetClass?: string | null;
    targetSection?: string | null;
  }
) => {
  const election = await getElectionById(id);

  if (!election) {
    return null;
  }

  if (
    election.status !== "draft" &&
    election.status !== "scheduled" &&
    election.status !== "active"
  ) {
    throw new Error("Only draft, scheduled, or active elections can be edited");
  }

  const startDate = data.startDate
    ? new Date(data.startDate)
    : election.startDate;

  const endDate = data.endDate ? new Date(data.endDate) : election.endDate;

  if (endDate <= startDate) {
    throw new Error("End date must be after start date");
  }

  Object.assign(election, data, {
    startDate,
    endDate
  });

  const saved = await getElectionRepo().save(election);
  await invalidateElectionCaches(saved.id);
  return saved;
};

export const deleteElection = async (id: string) => {
  const election = await getElectionById(id);

  if (!election) {
    return null;
  }

  if (election.status !== "draft") {
    throw new Error("Only draft elections can be deleted");
  }

  await getElectionRepo().remove(election);
  await invalidateElectionCaches(id);

  return true;
};

export const activateElection = async (electionId: string) => {
  const election = await getElectionById(electionId);

  if (!election) {
    throw new Error("Election not found");
  }

  if (election.status !== "draft" && election.status !== "scheduled") {
    throw new Error("Only draft or scheduled elections can be activated");
  }

  const now = new Date();
  if (now > new Date(election.endDate)) {
    throw new Error("Election end date has already passed");
  }

  const rows = await getCandidateRepo()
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
  election.resultsPublished = false;
  election.resultsPublishedAt = null;

  const saved = await getElectionRepo().save(election);
  await invalidateElectionCaches(saved.id);
  return saved;
};

export const closeElection = async (electionId: string) => {
  const election = await getElectionById(electionId);

  if (!election) {
    throw new Error("Election not found");
  }

  if (election.status !== "active") {
    throw new Error("Only active elections can be closed");
  }

  election.status = "completed";
  election.resultsPublished = false;
  election.resultsPublishedAt = null;

  const saved = await getElectionRepo().save(election);
  await invalidateElectionCaches(saved.id);
  return saved;
};

export const publishElectionResults = async (electionId: string) => {
  const election = await getElectionById(electionId);

  if (!election) {
    throw new Error("Election not found");
  }

  if (election.status !== "completed") {
    throw new Error("Election must be completed before publishing results");
  }

  // Idempotent: do not send duplicate notifications if already published
  if (election.resultsPublished) {
    return {
      election,
      notificationsSent: 0
    };
  }

  election.resultsPublished = true;
  election.resultsPublishedAt = new Date();

  const saved = await getElectionRepo().save(election);
  await invalidateElectionCaches(saved.id);

  const notificationsSent = await notifyResultsPublished(saved);

  return {
    election: saved,
    notificationsSent
  };
};
