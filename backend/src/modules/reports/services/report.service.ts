import { AppDataSource } from "../../../infra/database/data-source";
import { CACHE_KEYS, cacheService } from "../../../infra/cache/redis";
import { User } from "../../users/entities/User";
import { Election } from "../../elections/entities/Election";
import { Candidate } from "../../candidates/entities/Candidate";
import { Ballot } from "../../votes/entities/Ballot";
import { VoteParticipation } from "../../votes/entities/VoteParticipation";
import { computeElectionTurnout } from "../../results/services/result.service";

export const getAdminReports = async () => {
  const cached = await cacheService.getJson<Record<string, unknown>>(
    CACHE_KEYS.reportsAdmin
  );
  if (cached) {
    return cached;
  }

  const userRepo = AppDataSource.getRepository(User);
  const electionRepo = AppDataSource.getRepository(Election);
  const candidateRepo = AppDataSource.getRepository(Candidate);
  const ballotRepo = AppDataSource.getRepository(Ballot);
  const participationRepo = AppDataSource.getRepository(VoteParticipation);

  const [
    totalStudents,
    approvedVoters,
    totalElections,
    totalCandidates,
    totalVotersParticipated,
    totalBallotsCast,
    activeElections,
    completedElections,
    upcomingElections,
    publishedElections,
    classData,
    sectionData,
    elections
  ] = await Promise.all([
    userRepo.count({ where: { role: "voter" } }),
    userRepo.count({ where: { role: "voter", isActive: true } }),
    electionRepo.count(),
    candidateRepo.count(),
    participationRepo.count(),
    ballotRepo.count(),
    electionRepo.count({ where: { status: "active" } }),
    electionRepo.count({ where: { status: "completed" } }),
    electionRepo.count({ where: { status: "scheduled" } }),
    electionRepo.count({
      where: { status: "completed", resultsPublished: true }
    }),

    userRepo
      .createQueryBuilder("user")
      .select("user.className", "className")
      .addSelect("COUNT(user.id)", "totalStudents")
      .where("user.role = :role", { role: "voter" })
      .andWhere("user.className IS NOT NULL")
      .groupBy("user.className")
      .orderBy("user.className", "ASC")
      .getRawMany(),

    userRepo
      .createQueryBuilder("user")
      .select("user.className", "className")
      .addSelect("user.section", "section")
      .addSelect("COUNT(user.id)", "totalStudents")
      .where("user.role = :role", { role: "voter" })
      .andWhere("user.className IS NOT NULL")
      .groupBy("user.className")
      .addGroupBy("user.section")
      .orderBy("user.className", "ASC")
      .addOrderBy("user.section", "ASC")
      .getRawMany(),

    electionRepo.find({
      order: { createdAt: "DESC" }
    })
  ]);

  const electionReports = await Promise.all(
    elections.map(async (election) => {
      const [ballots, candidates, turnout] = await Promise.all([
        ballotRepo.count({
          where: { electionId: election.id }
        }),
        candidateRepo.count({
          where: { electionId: election.id }
        }),
        computeElectionTurnout(election)
      ]);

      return {
        electionId: election.id,
        title: election.title,
        status: election.status,
        targetClass: election.targetClass,
        targetSection: election.targetSection,
        resultsPublished: Boolean(election.resultsPublished),
        resultsPublishedAt: election.resultsPublishedAt ?? null,
        eligibleVoters: turnout.eligibleVoters,
        totalVotersParticipated: turnout.totalVotersParticipated,
        totalBallotsCast: ballots,
        totalVotes: ballots,
        turnoutPercentage: turnout.turnoutPercentage,
        totalCandidates: candidates,
        createdAt: election.createdAt,
        startDate: election.startDate,
        endDate: election.endDate
      };
    })
  );

  const reportPayload = {
    summary: {
      totalStudents,
      approvedVoters,
      totalElections,
      totalCandidates,
      totalVotersParticipated,
      totalBallotsCast,
      totalVotes: totalBallotsCast,
      activeElections,
      completedElections,
      upcomingElections,
      publishedElections
    },
    classWise: classData.map((item) => ({
      className: item.className,
      totalStudents: Number(item.totalStudents)
    })),
    sectionWise: sectionData.map((item) => ({
      className: item.className,
      section: item.section,
      totalStudents: Number(item.totalStudents)
    })),
    elections: electionReports
  };

  await cacheService.setJson(CACHE_KEYS.reportsAdmin, reportPayload, 20);
  return reportPayload;
};
