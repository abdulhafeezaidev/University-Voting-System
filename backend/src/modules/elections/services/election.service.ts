import { Candidate } from "../../candidates/entities/Candidate";
import { User } from "../../users/entities/User";
import { AppDataSource } from "../../../infra/database/data-source";
import { Election } from "../entities/Election";

const electionRepository = AppDataSource.getRepository(Election);
const userRepository = AppDataSource.getRepository(User);

export const createElection = async (data: {
  title: string;
  description?: string | null;
  startDate: string;
  endDate: string;
  targetClass?: string | null;
  targetSection?: string | null;
}) => {
  const election = electionRepository.create({
    title: data.title,
    description: data.description ?? null,
    startDate: new Date(data.startDate),
    endDate: new Date(data.endDate),
    targetClass: data.targetClass ?? null,
    targetSection: data.targetSection ?? null,
    status: "draft",
  });

  return await electionRepository.save(election);
};

export const getAllElections = async () => {
  return await electionRepository.find({
    order: { createdAt: "DESC" },
  });
};

// Admin sees all elections. Voters see only elections for their class/section.
export const getElectionsForUser = async (
  userId: string,
  role: "admin" | "voter"
) => {
  if (role === "admin") {
    return await getAllElections();
  }

  const user = await userRepository.findOne({
    where: { id: userId, role: "voter", isActive: true },
  });

  if (!user) {
    throw new Error("Student account not found or inactive");
  }

  const query = electionRepository
    .createQueryBuilder("election")
    .orderBy("election.createdAt", "DESC");

  if (!user.className) {
    query.where("election.targetClass IS NULL");
  } else {
    query.where(
      `(
        election.targetClass IS NULL
        OR (
          election.targetClass = :className
          AND (
            election.targetSection IS NULL
            OR election.targetSection = :section
          )
        )
      )`,
      {
        className: user.className,
        section: user.section,
      }
    );
  }

  return await query.getMany();
};

export const getElectionById = async (id: string) => {
  return await electionRepository.findOne({
    where: { id },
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

  const user = await userRepository.findOne({
    where: { id: userId, role: "voter", isActive: true },
  });

  if (!user) {
    throw new Error("Student account not found or inactive");
  }

  if (election.targetClass === null) {
    return election;
  }

  if (user.className !== election.targetClass) {
    return null;
  }

  if (
    election.targetSection !== null &&
    user.section !== election.targetSection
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

  if (election.status !== "draft" && election.status !== "active") {
    throw new Error("Only draft or active elections can be edited");
  }

  const startDate = data.startDate
    ? new Date(data.startDate)
    : election.startDate;

  const endDate = data.endDate
    ? new Date(data.endDate)
    : election.endDate;

  if (endDate <= startDate) {
    throw new Error("End date must be after start date");
  }

  Object.assign(election, data, {
    startDate,
    endDate,
  });

  return await electionRepository.save(election);
};

export const deleteElection = async (id: string) => {
  const election = await getElectionById(id);

  if (!election) {
    return null;
  }

  if (election.status !== "draft") {
    throw new Error("Only draft elections can be deleted");
  }

  await electionRepository.remove(election);

  return true;
};

export const activateElection = async (electionId: string) => {
  const election = await getElectionById(electionId);

  if (!election) {
    throw new Error("Election not found");
  }

  if (
    election.status !== "draft" &&
    election.status !== "scheduled"
  ) {
    throw new Error(
      "Only draft or scheduled elections can be activated"
    );
  }

  const now = new Date();

  if (now < election.startDate || now > election.endDate) {
    throw new Error(
      "Election can only be activated during its scheduled dates"
    );
  }

  const candidateCount = await AppDataSource
    .getRepository(Candidate)
    .count({
      where: { electionId },
    });

  if (candidateCount < 1) {
    throw new Error(
      "At least one candidate is required before activating an election"
    );
  }

  election.status = "active";

  return await electionRepository.save(election);
};
