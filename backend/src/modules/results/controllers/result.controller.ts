import { Request, Response } from "express";
import {
  getElectionResultsForRole,
  getAllAdminResults,
  getLiveElectionCount,
  getPublicLiveElectionsSummary
} from "../services/result.service";

export const getRoleAwareResults = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.electionId);
    const role = req.user?.role ?? "voter";

    const results = await getElectionResultsForRole(electionId, role);

    return res.status(200).json({
      success: true,
      message: results.masked
        ? results.message
        : "Election results retrieved successfully",
      data: results
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to retrieve election results";

    const statusCode = message === "Election not found" ? 404 : 400;

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};

export const getResults = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.electionId);
    const results = await getElectionResultsForRole(electionId, "admin");

    return res.status(200).json({
      success: true,
      message: "Election results retrieved successfully",
      data: results
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to retrieve election results";

    const statusCode = message === "Election not found" ? 404 : 400;

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};

export const getStudentResults = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.electionId);
    const role = req.user?.role ?? "voter";
    const results = await getElectionResultsForRole(electionId, role);

    return res.status(200).json({
      success: true,
      message: results.masked
        ? results.message
        : "Published election results retrieved successfully",
      data: results
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to retrieve election results";

    const statusCode = message === "Election not found" ? 404 : 400;

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};

export const getAllResults = async (_req: Request, res: Response) => {
  try {
    const results = await getAllAdminResults();

    return res.status(200).json({
      success: true,
      message: "All election results retrieved successfully",
      data: results
    });
  } catch (error) {
    console.error("Get all results error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve election results"
    });
  }
};

export const getLiveCount = async (req: Request, res: Response) => {
  try {
    const electionId = String(req.params.electionId);
    const live = await getLiveElectionCount(electionId);

    res.setHeader("Cache-Control", "private, max-age=5");
    return res.status(200).json({
      success: true,
      message: "Live turnout count retrieved",
      data: live
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to retrieve live count";

    return res.status(message === "Election not found" ? 404 : 400).json({
      success: false,
      message
    });
  }
};

export const getPublicLive = async (_req: Request, res: Response) => {
  try {
    const summary = await getPublicLiveElectionsSummary();

    res.setHeader("Cache-Control", "public, max-age=5, stale-while-revalidate=5");
    return res.status(200).json({
      success: true,
      message: "Public live voting summary retrieved",
      data: summary
    });
  } catch (error) {
    console.error("Public live summary error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve live voting summary"
    });
  }
};
