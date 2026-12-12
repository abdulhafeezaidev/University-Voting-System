
import { z } from "zod";

export const registerSchema = z.object({
  fullName: z.string().min(3).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(72)
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export const studentLoginSchema = z.object({
  rollNumber: z
    .string()
    .trim()
    .min(1)
    .max(50)
    .regex(/^[A-Za-z0-9._-]+$/, "Roll number may only contain letters, numbers, dots, hyphens, or underscores"),
  accessCode: z.string().min(6).max(72)
});

export const studentRegisterSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(100),
  rollNumber: z
    .string()
    .trim()
    .min(2, "Roll number must be at least 2 characters")
    .max(50)
    .regex(/^[A-Za-z0-9._-]+$/, "Roll number may only contain letters, numbers, dots, hyphens, or underscores"),
  className: z.string().trim().min(1, "Department is required").max(100),
  section: z.string().trim().min(1, "Section is required").max(50),
  accessCode: z.string().min(6, "Access code must be at least 6 characters").max(72).optional()
});
