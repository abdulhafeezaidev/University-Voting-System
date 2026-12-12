
import bcrypt from "bcrypt";
import { AppDataSource } from "../../../infra/database/data-source";
import { CACHE_KEYS, cacheService } from "../../../infra/cache/redis";
import { User } from "../entities/User";

const getUserRepository = () => AppDataSource.getRepository(User);

const invalidateRosterCaches = async () => {
  await Promise.all([
    cacheService.del(CACHE_KEYS.reportsAdmin),
    cacheService.delByPrefix("results:")
  ]);
};

export interface CreateStudentInput {
  fullName: string;
  rollNumber: string;
  className: string;
  section: string;
  accessCode: string;
}

export interface UpdateStudentInput {
  fullName?: string;
  className?: string;
  section?: string;
  isActive?: boolean;
  accessCode?: string;
}

export const getAllVoters = async () => {
  return getUserRepository().find({
    where: { role: "voter" },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      rollNumber: true,
      className: true,
      section: true,
      isActive: true,
      createdAt: true
    },
    order: { createdAt: "DESC" }
  });
};

export const updateVoterStatus = async (
  voterId: string,
  isActive: boolean
) => {
  const userRepository = getUserRepository();
  const voter = await userRepository.findOne({
    where: { id: voterId, role: "voter" }
  });

  if (!voter) {
    throw new Error("Voter not found");
  }

  voter.isActive = isActive;
  const saved = await userRepository.save(voter);
  await invalidateRosterCaches();
  return saved;
};

export const getAllStudents = async () => {
  return getUserRepository().find({
    where: { role: "voter" },
    select: {
      id: true,
      fullName: true,
      rollNumber: true,
      className: true,
      section: true,
      isActive: true,
      createdAt: true
    },
    order: {
      className: "ASC",
      section: "ASC",
      rollNumber: "ASC"
    }
  });
};

export const createStudent = async (
  data: CreateStudentInput
) => {
  const userRepository = getUserRepository();
  const rollNumber = data.rollNumber.trim().toUpperCase();

  const existing = await userRepository
    .createQueryBuilder("user")
    .where('LOWER(user."rollNumber") = LOWER(:rollNumber)', { rollNumber })
    .getOne();

  if (existing) {
    throw new Error("This roll number is already registered");
  }

  const passwordHash = await bcrypt.hash(data.accessCode, 12);

  const student = userRepository.create({
    fullName: data.fullName.trim(),
    email: null,
    passwordHash,
    role: "voter",
    rollNumber,
    className: data.className.trim(),
    section: data.section.trim(),
    isActive: true
  });

  const saved = await userRepository.save(student);
  await invalidateRosterCaches();

  return {
    id: saved.id,
    fullName: saved.fullName,
    rollNumber: saved.rollNumber,
    className: saved.className,
    section: saved.section,
    isActive: saved.isActive
  };
};

export const updateStudent = async (
  studentId: string,
  data: UpdateStudentInput
) => {
  const userRepository = getUserRepository();
  const student = await userRepository.findOne({
    where: {
      id: studentId,
      role: "voter"
    }
  });

  if (!student) {
    throw new Error("Student not found");
  }

  if (data.fullName !== undefined) {
    student.fullName = data.fullName.trim();
  }

  if (data.className !== undefined) {
    student.className = data.className.trim();
  }

  if (data.section !== undefined) {
    student.section = data.section.trim();
  }

  if (data.isActive !== undefined) {
    student.isActive = data.isActive;
  }

  if (data.accessCode) {
    student.passwordHash = await bcrypt.hash(
      data.accessCode,
      12
    );
  }

  const saved = await userRepository.save(student);
  await invalidateRosterCaches();

  return {
    id: saved.id,
    fullName: saved.fullName,
    rollNumber: saved.rollNumber,
    className: saved.className,
    section: saved.section,
    isActive: saved.isActive
  };
};

export interface ApproveAllFilter {
  className?: string;
  section?: string;
}

export const approveAllPendingStudents = async (
  filter?: ApproveAllFilter
) => {
  const qb = getUserRepository()
    .createQueryBuilder()
    .update(User)
    .set({ isActive: true })
    .where("role = :role", { role: "voter" })
    .andWhere('"isActive" = :isActive', { isActive: false });

  if (filter?.className && filter.className.trim()) {
    qb.andWhere('LOWER("className") = LOWER(:className)', {
      className: filter.className.trim()
    });
  }

  if (filter?.section && filter.section.trim()) {
    qb.andWhere('LOWER("section") = LOWER(:section)', {
      section: filter.section.trim()
    });
  }

  const result = await qb.execute();
  const approvedCount = result.affected ?? 0;

  if (approvedCount > 0) {
    await invalidateRosterCaches();
  }

  return { approvedCount };
};
