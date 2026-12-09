
import { AppDataSource } from "../../../infra/database/data-source";
import { User } from "../../users/entities/User";
import { Election } from "../../elections/entities/Election";
import { Candidate } from "../../candidates/entities/Candidate";
import { Ballot } from "../../votes/entities/Ballot";

export const getAdminReports = async () => {
  const userRepo = AppDataSource.getRepository(User);
  const electionRepo = AppDataSource.getRepository(Election);
  const candidateRepo = AppDataSource.getRepository(Candidate);
  const ballotRepo = AppDataSource.getRepository(Ballot);

  const [
    totalStudents,
    approvedVoters,
    totalElections,
    totalCandidates,
    totalVotes,
    activeElections,
    completedElections,
    upcomingElections,
    classData,
    sectionData,
    elections
  ] = await Promise.all([
    userRepo.count({ where: { role: "voter" } }),
    userRepo.count({ where: { role: "voter", isActive: true } }),
    electionRepo.count(),
    candidateRepo.count(),
    ballotRepo.count(),
    electionRepo.count({ where: { status: "active" } }),
    electionRepo.count({ where: { status: "completed" } }),
    electionRepo.count({ where: { status: "scheduled" } }),

    userRepo.createQueryBuilder("user")
      .select("user.className", "className")
      .addSelect("COUNT(user.id)", "totalStudents")
      .where("user.role = :role", { role: "voter" })
      .andWhere("user.className IS NOT NULL")
      .groupBy("user.className")
      .orderBy("user.className", "ASC")
      .getRawMany(),

    userRepo.createQueryBuilder("user")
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
      const [votes, candidates] = await Promise.all([
        ballotRepo.count({
          where: { electionId: election.id }
        }),
        candidateRepo.count({
          where: { electionId: election.id }
        })
      ]);

      return {
        electionId: election.id,
        title: election.title,
        status: election.status,
        targetClass: election.targetClass,
        targetSection: election.targetSection,
        totalVotes: votes,
        totalCandidates: candidates,
        createdAt: election.createdAt,
        startDate: election.startDate,
        endDate: election.endDate
      };
    })
  );

  return {
    summary: {
      totalStudents,
      approvedVoters,
      totalElections,
      totalCandidates,
      totalVotes,
      activeElections,
      completedElections,
      upcomingElections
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
};
