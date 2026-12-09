
import { AppDataSource } from "../../../infra/database/data-source";
import { Election } from "../../elections/entities/Election";
import { Candidate } from "../../candidates/entities/Candidate";
import { Ballot } from "../../votes/entities/Ballot";

const buildElectionResult = async (
  election: Election,
  includeUnpublished: boolean
) => {
  const candidateRepository = AppDataSource.getRepository(Candidate);
  const ballotRepository = AppDataSource.getRepository(Ballot);

  if (!includeUnpublished && election.status !== "completed") {
    throw new Error("Results are available only for completed elections");
  }

  const candidates = await candidateRepository.find({
    where: { electionId: election.id },
    order: { fullName: "ASC" }
  });

  const voteCounts = await ballotRepository
    .createQueryBuilder("ballot")
    .select("ballot.candidateId", "candidateId")
    .addSelect("COUNT(ballot.id)", "totalVotes")
    .where("ballot.electionId = :electionId", {
      electionId: election.id
    })
    .groupBy("ballot.candidateId")
    .getRawMany<{
      candidateId: string;
      totalVotes: string;
    }>();

  const countMap = new Map(
    voteCounts.map((item) => [
      item.candidateId,
      Number(item.totalVotes)
    ])
  );

  const results = candidates.map((candidate) => ({
    candidateId: candidate.id,
    candidateName: candidate.fullName,
    manifesto: candidate.manifesto,
    totalVotes: countMap.get(candidate.id) ?? 0
  }));

  const totalVotes = results.reduce(
    (total, candidate) => total + candidate.totalVotes,
    0
  );

  const candidatesWithPercentage = results.map((candidate) => ({
    ...candidate,
    percentage:
      totalVotes === 0
        ? 0
        : Number(((candidate.totalVotes / totalVotes) * 100).toFixed(2))
  }));

  const highestVotes = Math.max(
    0,
    ...candidatesWithPercentage.map((candidate) => candidate.totalVotes)
  );

  const winners =
    totalVotes === 0
      ? []
      : candidatesWithPercentage.filter(
          (candidate) => candidate.totalVotes === highestVotes
        );

  const resultStatus =
    totalVotes === 0
      ? "no_votes"
      : winners.length > 1
        ? "tie"
        : "winner_declared";

  return {
    election: {
      id: election.id,
      title: election.title,
      description: election.description,
      status: election.status,
      targetClass: election.targetClass,
      targetSection: election.targetSection,
      startDate: election.startDate,
      endDate: election.endDate
    },
    totalCandidates: candidates.length,
    totalVotes,
    resultStatus,
    winners,
    candidates: candidatesWithPercentage
  };
};

export const getElectionResults = async (
  electionId: string,
  includeUnpublished = true
) => {
  const electionRepository = AppDataSource.getRepository(Election);

  const election = await electionRepository.findOne({
    where: { id: electionId }
  });

  if (!election) {
    throw new Error("Election not found");
  }

  return buildElectionResult(election, includeUnpublished);
};

export const getAllAdminResults = async () => {
  const electionRepository = AppDataSource.getRepository(Election);

  const elections = await electionRepository.find({
    order: { createdAt: "DESC" }
  });

  return Promise.all(
    elections.map((election) => buildElectionResult(election, true))
  );
};
