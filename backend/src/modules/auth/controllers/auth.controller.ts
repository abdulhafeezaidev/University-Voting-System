
import { Request, Response } from "express";
import {
  loginSchema,
  studentLoginSchema
} from "../validators/auth.schema";
import {
  loginUser,
  loginStudent,
  getUserProfileById
} from "../services/auth.service";

export const login = async (req: Request, res: Response) => {
  const validation = loginSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid login data",
      errors: validation.error.issues
    });
  }

  try {
    const result = await loginUser(
      validation.data.email.toLowerCase(),
      validation.data.password
    );

    return res.status(200).json({
      success: true,
      message: "Admin login successful",
      data: result
    });
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password"
    });
  }
};

export const studentLogin = async (
  req: Request,
  res: Response
) => {
  const validation = studentLoginSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid student login data",
      errors: validation.error.issues
    });
  }

  try {
    const result = await loginStudent(
      validation.data.rollNumber,
      validation.data.accessCode
    );

    return res.status(200).json({
      success: true,
      message: "Student login successful",
      data: result
    });
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid roll number or access code"
    });
  }
};

export const getMe = async (req: Request, res: Response) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required"
    });
  }

  try {
    const profile = await getUserProfileById(req.user.userId);
    if (profile) {
      return res.status(200).json({
        success: true,
        message: "Authenticated user details",
        data: profile
      });
    }
  } catch {
    // Fallback to decoded JWT claims if DB lookup fails
  }

  return res.status(200).json({
    success: true,
    message: "Authenticated user details",
    data: {
      id: req.user.userId,
      userId: req.user.userId,
      role: req.user.role
    }
  });
};
