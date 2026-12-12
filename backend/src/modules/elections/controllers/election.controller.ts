import { Request, Response } from "express";

import {
  createElectionSchema,
  updateElectionSchema
} from "../validators/election.schema";

import {
  createElection,
  getElectionsForUser,
  getElectionForUser,
  updateElection,
  deleteElection,
  activateElection,
  closeElection,
  publishElectionResults
} from "../services/election.service";

export const create = async (req: Request, res: Response) => {
  const validation = createElectionSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      errors: validation.error.issues
    });
  }

  try {
    const election = await createElection(validation.data);

    return res.status(201).json({
      success: true,
      message: "Election created successfully",
      data: election
    });
  } catch (error) {
    console.error("Create election error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create election"
    });
  }
};

export const getAll = async (req: Request, res: Response) => {
  try {
    const elections = await getElectionsForUser(
      req.user!.userId,
      req.user!.role
    );

    return res.status(200).json({
      success: true,
      data: elections
    });
  } catch (error) {
    console.error("Get elections error:", error);

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Unable to fetch elections"
    });
  }
};

export const getOne = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.id);

    const election = await getElectionForUser(
      electionId,
      req.user!.userId,
      req.user!.role
    );

    if (!election) {
      return res.status(404).json({
        success: false,
        message: "Election not found or not available for your class/section"
      });
    }

    return res.status(200).json({
      success: true,
      data: election
    });
  } catch (error) {
    console.error("Get election error:", error);

    return res.status(500).json({
      success: false,
      message:
        error instanceof Error ? error.message : "Unable to fetch election"
    });
  }
};

export const update = async (req: Request, res: Response) => {
  const validation = updateElectionSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      errors: validation.error.issues
    });
  }

  try {
    const electionId = String(req.params.id);

    const election = await updateElection(electionId, validation.data);

    if (!election) {
      return res.status(404).json({
        success: false,
        message: "Election not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Election updated successfully",
      data: election
    });
  } catch (error) {
    console.error("Update election error:", error);

    return res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : "Update failed"
    });
  }
};

export const remove = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.id);

    const result = await deleteElection(electionId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Election not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Election deleted successfully"
    });
  } catch (error) {
    console.error("Delete election error:", error);

    return res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : "Delete failed"
    });
  }
};

export const activate = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.id);

    const election = await activateElection(electionId);

    return res.status(200).json({
      success: true,
      message: "Election activated successfully",
      data: election
    });
  } catch (error) {
    console.error("Activate election error:", error);

    const message =
      error instanceof Error ? error.message : "Unable to activate election";
    const statusCode = message === "Election not found" ? 404 : 400;

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};

export const close = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.id);

    const election = await closeElection(electionId);

    return res.status(200).json({
      success: true,
      message:
        "Election closed. Results remain sealed pending audit and publication.",
      data: election
    });
  } catch (error) {
    console.error("Close election error:", error);

    const message =
      error instanceof Error ? error.message : "Unable to close election";
    const statusCode = message === "Election not found" ? 404 : 400;

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};

export const publishResults = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.id);

    const result = await publishElectionResults(electionId);

    return res.status(200).json({
      success: true,
      message: "Election results published successfully",
      data: result
    });
  } catch (error) {
    console.error("Publish election results error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "Unable to publish election results";
    const statusCode = message === "Election not found" ? 404 : 400;

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};
