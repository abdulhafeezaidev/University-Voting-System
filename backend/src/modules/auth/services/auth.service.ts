
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../../../infra/database/data-source";
import { User } from "../../users/entities/User";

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

// Approved student login
export const loginStudent = async (
  rollNumber: string,
  accessCode: string
) => {
  const user = await getUserRepository().findOne({
    where: {
      rollNumber: rollNumber.trim(),
      role: "voter",
      isActive: true
    }
  });

  if (!user || !user.passwordHash || !user.className) {
    throw new Error("Invalid roll number or access code");
  }

  const codeMatches = await bcrypt.compare(
    accessCode,
    user.passwordHash
  );

  if (!codeMatches) {
    throw new Error("Invalid roll number or access code");
  }

  return {
    user: formatUser(user),
    token: createToken(user)
  };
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
