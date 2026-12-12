import { Request, Response } from "express";

import {
  createCandidateSchema,
  updateCandidateSchema
} from "../validators/candidate.schema";

import {
  createCandidate,
  getCandidatesByElection,
  getCandidateById,
  updateCandidate,
  deleteCandidate
} from "../services/candidate.service";

export const create = async (req: Request, res: Response) => {
  const validation = createCandidateSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: validation.error.issues[0]?.message || "Invalid candidate payload",
      errors: validation.error.issues
    });
  }

  try {
    const electionId = String(req.params.electionId);

    const candidate = await createCandidate(electionId, validation.data);

    return res.status(201).json({
      success: true,
      message: "Candidate added successfully",
      data: candidate
    });
  } catch (error) {
    console.error("Create candidate error:", error);

    return res.status(400).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Unable to add candidate"
    });
  }
};

export const getByElection = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.electionId);

    const candidates = await getCandidatesByElection(electionId);

    return res.status(200).json({
      success: true,
      data: candidates
    });
  } catch (error) {
    console.error("Get candidates error:", error);

    return res.status(404).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Unable to fetch candidates"
    });
  }
};

export const getOne = async (req: Request, res: Response) => {
  try {
    const candidateId = String(req.params.id);
    const candidate = await getCandidateById(candidateId);

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found"
      });
    }

    return res.status(200).json({
      success: true,
      data: candidate
    });
  } catch (error) {
    console.error("Get candidate error:", error);

    return res.status(400).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Unable to fetch candidate"
    });
  }
};

export const update = async (req: Request, res: Response) => {
  const validation = updateCandidateSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: validation.error.issues[0]?.message || "Invalid candidate update",
      errors: validation.error.issues
    });
  }

  try {
    const candidateId = String(req.params.id);

    const candidate = await updateCandidate(candidateId, validation.data);

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Candidate updated successfully",
      data: candidate
    });
  } catch (error) {
    console.error("Update candidate error:", error);

    return res.status(400).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Unable to update candidate"
    });
  }
};

export const remove = async (req: Request, res: Response) => {
  try {
    const candidateId = String(req.params.id);

    const result = await deleteCandidate(candidateId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Candidate not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Candidate removed successfully"
    });
  } catch (error) {
    console.error("Delete candidate error:", error);

    return res.status(400).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Unable to delete candidate"
    });
  }
};
