
import { Request, Response } from "express";
import { getAdminReports } from "../services/report.service";

export const getReports = async (_req: Request, res: Response) => {
  try {
    const reports = await getAdminReports();

    return res.status(200).json({
      success: true,
      message: "Admin reports retrieved successfully",
      data: reports
    });
  } catch (error) {
    console.error("Admin reports error:", error);

    return res.status(500).json({
      success: false,
      message: error instanceof Error
        ? error.message
        : "Unable to retrieve reports"
    });
  }
};
