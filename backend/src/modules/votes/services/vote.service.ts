import { In } from "typeorm";
import { AppDataSource } from "../../../infra/database/data-source";

import { User } from "../../users/entities/User";
import { Election } from "../../elections/entities/Election";
import {
  Candidate,
  CANDIDATE_POSITIONS
} from "../../candidates/entities/Candidate";
import type { CandidatePosition } from "../../candidates/entities/Candidate";

import { VoteParticipation } from "../entities/VoteParticipation";
import { Ballot } from "../entities/Ballot";

interface Selection {
  position: CandidatePosition;
  candidateId: string;
}

interface CastVoteInput {
  voterId: string;
  electionId: string;
  selections: Selection[];
}

export const castVote = async (data: CastVoteInput) => {
  try {
    return await AppDataSource.transaction(async (manager) => {
      const userRepository = manager.getRepository(User);
      const electionRepository = manager.getRepository(Election);
      const candidateRepository = manager.getRepository(Candidate);
      const participationRepository =
        manager.getRepository(VoteParticipation);
      const ballotRepository = manager.getRepository(Ballot);

      // 1. Student active hai?
      const voter = await userRepository.findOne({
        where: { id: data.voterId, role: "voter", isActive: true }
      });

      if (!voter || !voter.className || !voter.section) {
        throw new Error("Approved student account not found");
      }

      // 2. Election exist karti hai?
      const election = await electionRepository.findOne({
        where: { id: data.electionId }
      });

      if (!election) {
        throw new Error("Election not found");
      }

      // 3. Status aur time window
      const now = new Date();

      if (
        election.status !== "active" ||
        now < new Date(election.startDate) ||
        now > new Date(election.endDate)
      ) {
        throw new Error("Election is not currently active");
      }

      // 4. Class eligibility
      if (
        election.targetClass &&
        election.targetClass.trim().toLowerCase() !==
          voter.className.trim().toLowerCase()
      ) {
        throw new Error("You are not eligible for this class election");
      }

      // 5. Section eligibility
      if (
        election.targetSection &&
        election.targetSection.trim().toLowerCase() !==
          voter.section.trim().toLowerCase()
      ) {
        throw new Error("You are not eligible for this section election");
      }

      // 6. Har position ke liye bilkul ek selection
      const selectedPositions = data.selections.map((s) => s.position);

      const hasAllPositions =
        new Set(selectedPositions).size === CANDIDATE_POSITIONS.length &&
        CANDIDATE_POSITIONS.every((p) => selectedPositions.includes(p));

      if (!hasAllPositions) {
        throw new Error("Select exactly one candidate for every position");
      }

      // 7. Har candidate isi election ka aur usi position ka ho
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
          throw new Error("Candidate does not belong to this election");
        }

        if (candidate.position !== selection.position) {
          throw new Error(
            `Selected candidate is not running for ${selection.position}`
          );
        }
      }

      // 8. Pehle vote to nahi diya?
      const existing = await participationRepository.findOne({
        where: { voterId: data.voterId, electionId: data.electionId }
      });

      if (existing) {
        throw new Error("You have already voted in this election");
      }

      // 9. Participation save (unique constraint simultaneous requests rokta hai)
      const participation = await participationRepository.save(
        participationRepository.create({
          voterId: data.voterId,
          electionId: data.electionId
        })
      );

      // 10. Anonymous ballots (voterId ke baghair)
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
        message: "Your votes were submitted successfully",
        receiptId: participation.id,
        submittedAt: participation.participatedAt
      };
    });
  } catch (error) {
    const databaseError = error as { driverError?: { code?: string } };

    // 23505 = unique violation (double click / do tabs se simultaneous vote)
    if (databaseError.driverError?.code === "23505") {
      throw new Error("You have already voted in this election");
    }

    throw error;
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

  const electionMap = new Map<string, string>(
    elections.map((election) => [election.id, election.title])
  );

  return participations.map((record) => ({
    id: record.id,
    electionId: record.electionId,
    electionTitle:
      electionMap.get(record.electionId) || "University Election",
    status: "Submitted",
    participatedAt: record.participatedAt
  }));
};