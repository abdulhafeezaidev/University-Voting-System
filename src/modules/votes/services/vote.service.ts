import { AppDataSource } from "../../../infra/database/data-source";
import { User } from "../../users/entities/User";
import { Election } from "../../elections/entities/Election";
import { Candidate } from "../../candidates/entities/Candidate";
import { VoteParticipation } from "../entities/VoteParticipation";
import { Ballot } from "../entities/Ballot";

interface CastVoteInput {
  voterId: string;
  electionId: string;
  candidateId: string;
}

export const castVote = async (data: CastVoteInput) => {
  return AppDataSource.transaction(async (manager) => {
    const userRepository = manager.getRepository(User);
    const electionRepository = manager.getRepository(Election);
    const candidateRepository = manager.getRepository(Candidate);
    const participationRepository = manager.getRepository(VoteParticipation);
    const ballotRepository = manager.getRepository(Ballot);

    const voter = await userRepository.findOne({
      where: {
        id: data.voterId,
        role: "voter",
        isActive: true
      }
    });

    if (!voter) throw new Error("Valid voter account not found");

    const election = await electionRepository.findOne({
      where: { id: data.electionId }
    });

    if (!election) throw new Error("Election not found");

    const now = new Date();

    if (
      election.status !== "active" ||
      now < election.startDate ||
      now > election.endDate
    ) {
      throw new Error("Election is not currently active");
    }

    const candidate = await candidateRepository.findOne({
      where: {
        id: data.candidateId,
        electionId: data.electionId
      }
    });

    if (!candidate) {
      throw new Error("Candidate does not belong to this election");
    }

    const existingParticipation = await participationRepository.findOne({
      where: {
        voterId: data.voterId,
        electionId: data.electionId
      }
    });

    if (existingParticipation) {
      throw new Error("You have already voted in this election");
    }

    const participation = participationRepository.create({
      voterId: data.voterId,
      electionId: data.electionId
    });

    await participationRepository.save(participation);

    const ballot = ballotRepository.create({
      electionId: data.electionId,
      candidateId: data.candidateId
    });

    await ballotRepository.save(ballot);

    return { message: "Vote submitted successfully" };
  });
};
