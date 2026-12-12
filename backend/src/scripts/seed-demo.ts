import "reflect-metadata";
import "dotenv/config";

import bcrypt from "bcrypt";
import { randomUUID } from "crypto";

import {
  AppDataSource,
  ensureDataSourceInitialized
} from "../infra/database/data-source";
import { cacheService } from "../infra/cache/redis";
import { User } from "../modules/users/entities/User";
import {
  Election,
  ElectionStatus
} from "../modules/elections/entities/Election";
import {
  Candidate,
  CandidatePosition,
  CANDIDATE_POSITIONS
} from "../modules/candidates/entities/Candidate";
import { VoteParticipation } from "../modules/votes/entities/VoteParticipation";
import { Ballot } from "../modules/votes/entities/Ballot";
import {
  Notification,
  NotificationType
} from "../modules/notifications/entities/Notification";
import {
  formatAuditReceiptShort,
  generateAuditReceiptToken
} from "../modules/votes/services/vote.service";

const avatarUrl = (fullName: string, bg = "0f4c81") =>
  `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(fullName)}&backgroundColor=${bg}&textColor=ffffff`;

const daysFromNow = (days: number) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000);

interface DemoStudentSeed {
  fullName: string;
  rollNumber: string;
  className: string;
  section: string;
}

const DEMO_STUDENTS: DemoStudentSeed[] = [
  { fullName: "Ali Raza (Demo Student)", rollNumber: "DEMO-BSCS-001", className: "BSCS", section: "A" },
  { fullName: "Sana Tariq (Demo Student)", rollNumber: "DEMO-BSCS-002", className: "BSCS", section: "A" },
  { fullName: "Zainab Malik (Demo Student)", rollNumber: "DEMO-BSCS-003", className: "BSCS", section: "A" },
  { fullName: "Farhan Ahmed (Demo Student)", rollNumber: "DEMO-BSCS-004", className: "BSCS", section: "A" },
  { fullName: "Amina Khalid (Demo Student)", rollNumber: "DEMO-BSCS-005", className: "BSCS", section: "A" },
  { fullName: "Talha Iqbal (Demo Student)", rollNumber: "DEMO-BSCS-006", className: "BSCS", section: "B" },
  { fullName: "Hira Nawaz (Demo Student)", rollNumber: "DEMO-BSCS-007", className: "BSCS", section: "B" },
  { fullName: "Danish Siddiqui (Demo Student)", rollNumber: "DEMO-BSCS-008", className: "BSCS", section: "B" },
  { fullName: "Maryam Zahid (Demo Student)", rollNumber: "DEMO-BSSE-001", className: "BSSE", section: "A" },
  { fullName: "Omar Farooq (Demo Student)", rollNumber: "DEMO-BSSE-002", className: "BSSE", section: "A" },
  { fullName: "Ayesha Noor (Demo Student)", rollNumber: "DEMO-BSSE-003", className: "BSSE", section: "A" },
  { fullName: "Kamran Shah (Demo Student)", rollNumber: "DEMO-BSSE-004", className: "BSSE", section: "A" }
];

interface DemoCandidateSeed {
  fullName: string;
  position: CandidatePosition;
  manifesto: string;
  bg: string;
}

const FULL_COUNCIL_SLATE: DemoCandidateSeed[] = [
  // President (3)
  {
    fullName: "Ahmed Raza",
    position: "President",
    manifesto:
      "Transparent student council budgets, 24/7 exam-week library hours, and quarterly open town halls.",
    bg: "0f4c81"
  },
  {
    fullName: "Hassan Ali",
    position: "President",
    manifesto:
      "Expanded research micro-grants, modernized CS labs, and direct faculty-student curriculum panels.",
    bg: "1e3a8a"
  },
  {
    fullName: "Ayesha Siddiqui",
    position: "President",
    manifesto:
      "Inclusive campus transport schedules, mental-health counseling expansion, and merit scholarship transparency.",
    bg: "0f766e"
  },
  // Vice President (3)
  {
    fullName: "Usman Khalid",
    position: "Vice President",
    manifesto:
      "Streamlined society funding approvals within 72 hours and inter-department hackathon sponsorship.",
    bg: "1d4ed8"
  },
  {
    fullName: "Abdullah",
    position: "Vice President",
    manifesto:
      "Digital campus helpdesk, improved cafeteria quality audits, and student club equipment sharing.",
    bg: "334155"
  },
  {
    fullName: "Fatima Noor",
    position: "Vice President",
    manifesto:
      "Dedicated alumni mentorship circles, career-fair expansion, and accessible study lounges.",
    bg: "0369a1"
  },
  // General Secretary (2)
  {
    fullName: "Hamza Tariq",
    position: "General Secretary",
    manifesto:
      "Public meeting minutes within 24 hours, digital attendance logs, and accountable resolution tracking.",
    bg: "0f4c81"
  },
  {
    fullName: "Hira Tariq",
    position: "General Secretary",
    manifesto:
      "Unified academic calendar notifications, transparent club elections, and timely student notices.",
    bg: "475569"
  },
  // Media Cameraman (2)
  {
    fullName: "Bilal Ahmed",
    position: "Media Cameraman",
    manifesto:
      "Live HD streaming for university convocations, sports galas, and high-resolution open event archives.",
    bg: "1e293b"
  },
  {
    fullName: "Daniyal Shah",
    position: "Media Cameraman",
    manifesto:
      "Weekly campus video digests, student documentary series, and dedicated photography coverage for all clubs.",
    bg: "0e7490"
  },
  // Graphic Designer (2)
  {
    fullName: "Saad",
    position: "Graphic Designer",
    manifesto:
      "Consistent university visual identity, accessible WCAG-compliant event posters, and open Figma templates.",
    bg: "1e40af"
  },
  {
    fullName: "Noor Fatima",
    position: "Graphic Designer",
    manifesto:
      "Modern digital signage across campus halls, crisp social-media kits, and annual student yearbook redesign.",
    bg: "047857"
  }
];

interface DemoElectionSeed {
  key: "active" | "published" | "sealed" | "draft";
  title: string;
  description: string;
  status: ElectionStatus;
  resultsPublished: boolean;
  resultsPublishedAt: Date | null;
  targetClass: string | null;
  targetSection: string | null;
  startDate: Date;
  endDate: Date;
}

const DEMO_ELECTIONS: DemoElectionSeed[] = [
  {
    key: "active",
    title: "Fall 2026 Student Council General Election",
    description:
      "Campus-wide 5-position executive student council election. Results remain cryptographically sealed while polls are active.",
    status: "active",
    resultsPublished: false,
    resultsPublishedAt: null,
    targetClass: null,
    targetSection: null,
    startDate: daysFromNow(-3),
    endDate: daysFromNow(14)
  },
  {
    key: "published",
    title: "Spring 2026 Student Council Election",
    description:
      "Completed campus-wide student council election with officially audited and published per-position winners.",
    status: "completed",
    resultsPublished: true,
    resultsPublishedAt: daysFromNow(-10),
    targetClass: null,
    targetSection: null,
    startDate: daysFromNow(-40),
    endDate: daysFromNow(-12)
  },
  {
    key: "sealed",
    title: "BSCS Section A Class Council Election",
    description:
      "Completed BSCS Section A election currently sealed in Pending Audit review prior to official publication.",
    status: "completed",
    resultsPublished: false,
    resultsPublishedAt: null,
    targetClass: "BSCS",
    targetSection: "A",
    startDate: daysFromNow(-20),
    endDate: daysFromNow(-2)
  },
  {
    key: "draft",
    title: "Winter 2027 Media & Tech Society Election",
    description:
      "Upcoming draft election open for candidate nomination review before activation.",
    status: "draft",
    resultsPublished: false,
    resultsPublishedAt: null,
    targetClass: null,
    targetSection: null,
    startDate: daysFromNow(25),
    endDate: daysFromNow(40)
  }
];

interface DemoAnnouncementSeed {
  title: string;
  message: string;
  type: NotificationType;
}

const DEMO_ANNOUNCEMENTS: DemoAnnouncementSeed[] = [
  {
    title: "Fall 2026 General Election Polls Are Open",
    message:
      "Approved students may cast one anonymous 5-position ballot before polls close. Your SHA-256 Audit Receipt Token will be issued immediately upon submission.",
    type: "election"
  },
  {
    title: "Spring 2026 Official Results Published",
    message:
      "The Election Commission has certified and published the final per-position tallies for the Spring 2026 Student Council Election.",
    type: "results_published"
  },
  {
    title: "Reminder: Ballot Secrecy & Verification Policy",
    message:
      "VoteGuard separates voter participation records from anonymous ballots. Never share your student access code.",
    type: "announcement"
  }
];

async function seedDemoData() {
  await ensureDataSourceInitialized();

  const userRepo = AppDataSource.getRepository(User);
  const electionRepo = AppDataSource.getRepository(Election);
  const candidateRepo = AppDataSource.getRepository(Candidate);
  const participationRepo = AppDataSource.getRepository(VoteParticipation);
  const notificationRepo = AppDataSource.getRepository(Notification);

  const stats = {
    adminsCreated: 0,
    studentsCreated: 0,
    electionsCreated: 0,
    candidatesCreated: 0,
    votesCast: 0,
    notificationsCreated: 0
  };

  // 1. Idempotent Admin Account
  const adminEmail = "admin@voteguard.edu";
  let admin = await userRepo.findOne({ where: { email: adminEmail } });
  if (!admin) {
    const passwordHash = await bcrypt.hash("Admin@12345", 10);
    admin = await userRepo.save(
      userRepo.create({
        fullName: "VoteGuard Election Commissioner",
        email: adminEmail,
        passwordHash,
        role: "admin",
        rollNumber: null,
        className: null,
        section: null,
        isActive: true
      })
    );
    stats.adminsCreated += 1;
  }

  // 2. Idempotent Demo Student Roster
  const defaultStudentHash = await bcrypt.hash("Demo@1234", 10);
  const seededStudents: User[] = [];

  for (const spec of DEMO_STUDENTS) {
    let student = await userRepo.findOne({
      where: { rollNumber: spec.rollNumber }
    });

    if (!student) {
      student = await userRepo.save(
        userRepo.create({
          fullName: spec.fullName,
          email: null,
          passwordHash: defaultStudentHash,
          role: "voter",
          rollNumber: spec.rollNumber,
          className: spec.className,
          section: spec.section,
          isActive: true
        })
      );
      stats.studentsCreated += 1;
    }

    seededStudents.push(student);
  }

  // 3. Idempotent Demo Elections & 5-Position Candidates
  const electionByKey = new Map<DemoElectionSeed["key"], Election>();
  const candidatesByElection = new Map<string, Candidate[]>();

  for (const spec of DEMO_ELECTIONS) {
    let election = await electionRepo.findOne({
      where: { title: spec.title }
    });

    if (!election) {
      election = await electionRepo.save(
        electionRepo.create({
          title: spec.title,
          description: spec.description,
          status: spec.status,
          resultsPublished: spec.resultsPublished,
          resultsPublishedAt: spec.resultsPublishedAt,
          targetClass: spec.targetClass,
          targetSection: spec.targetSection,
          startDate: spec.startDate,
          endDate: spec.endDate
        })
      );
      stats.electionsCreated += 1;
    }

    electionByKey.set(spec.key, election);

    const existingCandidates = await candidateRepo.find({
      where: { electionId: election.id }
    });

    const slate =
      spec.key === "draft"
        ? FULL_COUNCIL_SLATE.slice(0, 10)
        : FULL_COUNCIL_SLATE;

    const currentCandidates: Candidate[] = [...existingCandidates];

    for (const candidateSpec of slate) {
      const found = existingCandidates.find(
        (c) =>
          c.fullName === candidateSpec.fullName &&
          c.position === candidateSpec.position
      );

      if (!found) {
        const created = await candidateRepo.save(
          candidateRepo.create({
            fullName: candidateSpec.fullName,
            position: candidateSpec.position,
            manifesto: candidateSpec.manifesto,
            electionId: election.id,
            imageUrl: avatarUrl(candidateSpec.fullName, candidateSpec.bg)
          })
        );
        currentCandidates.push(created);
        stats.candidatesCreated += 1;
      }
    }

    candidatesByElection.set(election.id, currentCandidates);
  }

  // Helper to idempotently cast real 5-position anonymous ballots for demo elections
  const castDemoVoteIfMissing = async (
    voter: User,
    election: Election,
    preferenceIndex: number
  ) => {
    const existing = await participationRepo.findOne({
      where: { voterId: voter.id, electionId: election.id }
    });

    if (existing) {
      return;
    }

    const candidates = candidatesByElection.get(election.id) || [];
    const selectedByPosition = CANDIDATE_POSITIONS.map((position, posIdx) => {
      const options = candidates
        .filter((c) => c.position === position)
        .sort((a, b) => a.fullName.localeCompare(b.fullName));

      if (options.length === 0) {
        throw new Error(
          `Missing candidate for position ${position} in election ${election.title}`
        );
      }

      // Deterministic realistic distribution (skewed slightly so clear winners emerge)
      const pickIndex =
        (preferenceIndex + posIdx) % 3 === 0
          ? 0
          : (preferenceIndex + posIdx) % options.length;
      return {
        position,
        candidateId: options[pickIndex].id
      };
    });

    const participationId = randomUUID();
    const participatedAt = new Date();
    const receiptHash = generateAuditReceiptToken(
      participationId,
      election.id,
      participatedAt
    );

    await AppDataSource.transaction(async (manager) => {
      const txParticipationRepo = manager.getRepository(VoteParticipation);
      const txBallotRepo = manager.getRepository(Ballot);

      await txParticipationRepo.save(
        txParticipationRepo.create({
          id: participationId,
          voterId: voter.id,
          electionId: election.id,
          receiptHash,
          participatedAt
        })
      );

      await txBallotRepo.save(
        selectedByPosition.map((sel) =>
          txBallotRepo.create({
            electionId: election.id,
            position: sel.position,
            candidateId: sel.candidateId
          })
        )
      );
    });

    // Idempotent vote confirmation notification for the student
    const shortCode = formatAuditReceiptShort(receiptHash);
    const notifTitle = `Ballot Recorded — Audit Token ${shortCode}`;
    const existingNotif = await notificationRepo.findOne({
      where: { userId: voter.id, title: notifTitle }
    });

    if (!existingNotif) {
      await notificationRepo.save(
        notificationRepo.create({
          userId: voter.id,
          title: notifTitle,
          message: `Your anonymous 5-position ballot for ${election.title} was sealed and verified.`,
          type: "vote_confirmation",
          isRead: election.status === "completed"
        })
      );
      stats.notificationsCreated += 1;
    }

    stats.votesCast += 1;
  };

  // 4. Cast real anonymous ballots for Completed+Published election (10 demo voters)
  const publishedElection = electionByKey.get("published");
  if (publishedElection) {
    for (let i = 0; i < Math.min(10, seededStudents.length); i += 1) {
      await castDemoVoteIfMissing(seededStudents[i], publishedElection, i);
    }
  }

  // 5. Cast real anonymous ballots for Completed+Sealed (BSCS Section A) election (4 eligible students)
  const sealedElection = electionByKey.get("sealed");
  if (sealedElection) {
    const bscsAStudents = seededStudents.filter(
      (s) => s.className === "BSCS" && s.section === "A"
    );
    for (let i = 0; i < Math.min(4, bscsAStudents.length); i += 1) {
      await castDemoVoteIfMissing(bscsAStudents[i], sealedElection, i);
    }
  }

  // 6. Cast 3 real ballots in Active election so live turnout % is visible (leaving 9 demo students ready to vote!)
  const activeElection = electionByKey.get("active");
  if (activeElection) {
    for (let i = 9; i < seededStudents.length; i += 1) {
      await castDemoVoteIfMissing(seededStudents[i], activeElection, i);
    }
  }

  // 7. Idempotent Sample Announcements for demo students
  for (const announcement of DEMO_ANNOUNCEMENTS) {
    for (const student of seededStudents) {
      const existing = await notificationRepo.findOne({
        where: { userId: student.id, title: announcement.title }
      });

      if (!existing) {
        await notificationRepo.save(
          notificationRepo.create({
            userId: student.id,
            title: announcement.title,
            message: announcement.message,
            type: announcement.type,
            isRead: false
          })
        );
        stats.notificationsCreated += 1;
      }
    }
  }

  console.log("=== VoteGuard Idempotent Demo Seed Complete ===");
  console.table(stats);
  console.log("Demo Credentials:");
  console.log("  Admin   : admin@voteguard.edu / Admin@12345");
  console.log("  Students: DEMO-BSCS-001 .. DEMO-BSSE-004 / Demo@1234");
}

seedDemoData()
  .then(async () => {
    await cacheService.close();
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
    process.exit(0);
  })
  .catch(async (error) => {
    console.error("Demo seed failed:", error);
    await cacheService.close().catch(() => undefined);
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy().catch(() => undefined);
    }
    process.exit(1);
  });
