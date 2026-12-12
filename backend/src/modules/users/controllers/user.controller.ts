
import type { Request, Response } from "express";
import { z } from "zod";

import {
  getAllVoters,
  updateVoterStatus,
  getAllStudents,
  createStudent,
  updateStudent,
  approveAllPendingStudents
} from "../services/user.service";

const updateStatusSchema = z.object({
  isActive: z.boolean()
});

const createStudentSchema = z.object({
  fullName: z.string().trim().min(3).max(100),
  rollNumber: z.string().trim().min(1).max(50),
  className: z.string().trim().min(1).max(100),
  section: z.string().trim().min(1).max(50),
  accessCode: z.string().min(6).max(72)
});

const updateStudentSchema = z.object({
  fullName: z.string().trim().min(3).max(100).optional(),
  className: z.string().trim().min(1).max(100).optional(),
  section: z.string().trim().min(1).max(50).optional(),
  isActive: z.boolean().optional(),
  accessCode: z.string().min(6).max(72).optional()
});

// Existing voter list
export const getVoters = async (
  _req: Request,
  res: Response
) => {
  try {
    const voters = await getAllVoters();

    return res.status(200).json({
      success: true,
      data: voters
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve voters"
    });
  }
};

export const updateStatus = async (
  req: Request,
  res: Response
) => {
  try {
    const validation = updateStatusSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid status value"
      });
    }

    const voter = await updateVoterStatus(
      req.params.id as string,
      validation.data.isActive
    );

    return res.status(200).json({
      success: true,
      message: "Student status updated",
      data: {
        id: voter.id,
        fullName: voter.fullName,
        isActive: voter.isActive
      }
    });
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "Failed to update status";

    return res.status(message === "Voter not found" ? 404 : 500).json({
      success: false,
      message
    });
  }
};

// Admin: list approved students
export const getStudents = async (
  _req: Request,
  res: Response
) => {
  try {
    const students = await getAllStudents();

    return res.status(200).json({
      success: true,
      data: students
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve students"
    });
  }
};

// Admin: add a student to the approved roster
export const addStudent = async (
  req: Request,
  res: Response
) => {
  const validation = createStudentSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid student information",
      errors: validation.error.flatten().fieldErrors
    });
  }

  try {
    const student = await createStudent(validation.data);

    return res.status(201).json({
      success: true,
      message: "Student added successfully",
      data: student
    });
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "Unable to add student";

    return res.status(409).json({
      success: false,
      message
    });
  }
};

// Admin: update student information or deactivate account
export const editStudent = async (
  req: Request,
  res: Response
) => {
  const validation = updateStudentSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid student information",
      errors: validation.error.flatten().fieldErrors
    });
  }

  try {
    const student = await updateStudent(
      req.params.id as string,
      validation.data
    );

    return res.status(200).json({
      success: true,
      message: "Student updated successfully",
      data: student
    });
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "Unable to update student";

    return res.status(message === "Student not found" ? 404 : 500).json({
      success: false,
      message
    });
  }
};

const approveAllSchema = z.object({
  className: z.string().trim().max(100).optional(),
  section: z.string().trim().max(50).optional()
});

// Admin: 1-click approve all pending student registrations
export const approveAllStudents = async (
  req: Request,
  res: Response
) => {
  const validation = approveAllSchema.safeParse(req.body ?? {});

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid filter parameters"
    });
  }

  try {
    const result = await approveAllPendingStudents(validation.data);

    return res.status(200).json({
      success: true,
      message:
        result.approvedCount === 0
          ? "No pending student registrations to approve"
          : `Approved ${result.approvedCount} pending student${result.approvedCount === 1 ? "" : "s"}`,
      data: result
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Unable to approve pending students"
    });
  }
};
