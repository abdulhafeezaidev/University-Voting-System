import { Request, Response } from "express";

import {
  castVote,
  getVotingHistory,
  VoteError
} from "../services/vote.service";
import { castVoteSchema } from "../validators/vote.schema";

export const submitVote = async (req: Request, res: Response) => {
  try {
    const voterId = req.user?.userId;

    if (!voterId) {
      return res.status(401).json({
        success: false,
        message: "Please login first"
      });
    }

    const validation = castVoteSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        code: "INVALID_BALLOT",
        message: "Please select one candidate for every position",
        errors: validation.error.flatten()
      });
    }

    const result = await castVote({
      voterId,
      electionId: validation.data.electionId,
      selections: validation.data.selections
    });

    return res.status(201).json({
      success: true,
      message: result.message,
      data: {
        receiptId: result.receiptId,
        auditReceiptToken: result.auditReceiptToken,
        auditReceiptShort: result.auditReceiptShort,
        electionId: result.electionId,
        positionsCount: result.positionsCount,
        submittedAt: result.submittedAt
      }
    });
  } catch (error) {
    if (error instanceof VoteError) {
      return res.status(error.statusCode).json({
        success: false,
        code: error.code,
        message: error.message
      });
    }

    const message =
      error instanceof Error ? error.message : "Unable to submit vote";

    const statusCode = message.toLowerCase().includes("already voted")
      ? 409
      : 400;

    return res.status(statusCode).json({
      success: false,
      message
    });
  }
};

export const fetchVotingHistory = async (req: Request, res: Response) => {
  try {
    const voterId = req.user?.userId;

    if (!voterId) {
      return res.status(401).json({
        success: false,
        message: "Please login first"
      });
    }

    const history = await getVotingHistory(voterId);

    return res.status(200).json({
      success: true,
      data: history
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Unable to fetch voting history"
    });
  }
};
