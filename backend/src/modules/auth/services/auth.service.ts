
import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../../../infra/database/data-source";
import { CACHE_KEYS, cacheService } from "../../../infra/cache/redis";
import { User } from "../../users/entities/User";

const ACCESS_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const generateUniqueAccessCode = (): string => {
  const bytes = crypto.randomBytes(8);
  let raw = "";
  for (let i = 0; i < 8; i += 1) {
    raw += ACCESS_CODE_ALPHABET[bytes[i] % ACCESS_CODE_ALPHABET.length];
  }
  return `VG-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
};

export class AuthError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface RegisterStudentInput {
  fullName: string;
  rollNumber: string;
  className: string;
  section: string;
  accessCode?: string;
}

const getUserRepository = () => AppDataSource.getRepository(User);

const createToken = (user: User) => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    {
      userId: user.id,
      role: user.role
    },
    secret,
    { expiresIn: "1d" }
  );
};

const formatUser = (user: User) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  rollNumber: user.rollNumber,
  className: user.className,
  section: user.section
});

// Admin login
export const loginUser = async (
  email: string,
  password: string
) => {
  const user = await getUserRepository().findOne({
    where: { email: email.toLowerCase() }
  });

  // Email/password login is reserved for administrators.
  if (
    !user ||
    user.role !== "admin" ||
    !user.isActive ||
    !user.passwordHash
  ) {
    throw new Error("Invalid email or password");
  }

  const passwordMatch = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!passwordMatch) {
    throw new Error("Invalid email or password");
  }

  return {
    user: formatUser(user),
    token: createToken(user)
  };
};

// Approved student login (case-insensitive roll number; clear pending-approval message)
export const loginStudent = async (
  rollNumber: string,
  accessCode: string
) => {
  const normalizedRoll = rollNumber.trim();
  const user = await getUserRepository()
    .createQueryBuilder("u")
    .where('LOWER(u."rollNumber") = LOWER(:rollNumber)', {
      rollNumber: normalizedRoll
    })
    .andWhere("u.role = :role", { role: "voter" })
    .getOne();

  if (!user || !user.passwordHash || !user.className) {
    throw new AuthError(
      "Invalid roll number or access code",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  const codeMatches = await bcrypt.compare(
    accessCode,
    user.passwordHash
  );

  if (!codeMatches) {
    throw new AuthError(
      "Invalid roll number or access code",
      401,
      "INVALID_CREDENTIALS"
    );
  }

  if (!user.isActive) {
    throw new AuthError(
      "Your registration is pending Admin approval. Please wait for your administrator to activate your account.",
      403,
      "PENDING_APPROVAL"
    );
  }

  return {
    user: formatUser(user),
    token: createToken(user)
  };
};

// Fast student self-registration (Option 3: created as pending until Admin approves)
export const registerStudent = async (input: RegisterStudentInput) => {
  const userRepository = getUserRepository();
  const normalizedRoll = input.rollNumber.trim().toUpperCase();

  const existing = await userRepository
    .createQueryBuilder("u")
    .where('LOWER(u."rollNumber") = LOWER(:rollNumber)', {
      rollNumber: normalizedRoll
    })
    .getOne();

  if (existing) {
    throw new AuthError(
      "This roll number is already registered. Please sign in or contact your administrator.",
      409,
      "DUPLICATE_ROLL_NUMBER"
    );
  }

  const plainAccessCode = input.accessCode?.trim() || generateUniqueAccessCode();
  const passwordHash = await bcrypt.hash(plainAccessCode, 12);

  const student = userRepository.create({
    fullName: input.fullName.trim(),
    email: null,
    passwordHash,
    role: "voter",
    rollNumber: normalizedRoll,
    className: input.className.trim().toUpperCase(),
    section: input.section.trim().toUpperCase(),
    isActive: false
  });

  try {
    const saved = await userRepository.save(student);
    await Promise.all([
      cacheService.del(CACHE_KEYS.reportsAdmin),
      cacheService.delByPrefix("results:")
    ]);

    return {
      status: "pending_approval" as const,
      generatedAccessCode: plainAccessCode,
      student: {
        ...formatUser(saved),
        isActive: saved.isActive
      }
    };
  } catch (error) {
    const dbErr = error as { driverError?: { code?: string } };
    if (dbErr.driverError?.code === "23505") {
      throw new AuthError(
        "This roll number is already registered. Please sign in or contact your administrator.",
        409,
        "DUPLICATE_ROLL_NUMBER"
      );
    }
    throw error;
  }
};

export const getUserProfileById = async (userId: string) => {
  const user = await getUserRepository().findOne({
    where: { id: userId }
  });

  if (!user) {
    return null;
  }

  return {
    ...formatUser(user),
    userId: user.id
  };
};
