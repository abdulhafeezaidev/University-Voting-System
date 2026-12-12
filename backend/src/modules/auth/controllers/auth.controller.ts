
import { Request, Response } from "express";
import {
  loginSchema,
  studentLoginSchema,
  studentRegisterSchema
} from "../validators/auth.schema";
import {
  AuthError,
  loginUser,
  loginStudent,
  registerStudent,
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
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid roll number or access code"
    });
  }
};

export const studentRegister = async (
  req: Request,
  res: Response
) => {
  const validation = studentRegisterSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Please check your registration details",
      errors: validation.error.flatten().fieldErrors
    });
  }

  try {
    const result = await registerStudent(validation.data);

    return res.status(201).json({
      success: true,
      message:
        "Registration submitted! Your account is pending Admin approval before you can vote.",
      data: result
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to complete registration right now"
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
