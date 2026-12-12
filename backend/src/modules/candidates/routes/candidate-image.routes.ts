import { Router, Request, Response, NextFunction } from "express";
import fs from "fs/promises";
import path from "path";

import { AppDataSource } from "../../../infra/database/data-source";
import { invalidateCandidateCaches } from "../../../infra/cache/redis";
import { Candidate } from "../entities/Candidate";
import { Election } from "../../elections/entities/Election";
import { isValidHttpsImageUrl } from "../validators/candidate.schema";

import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";
import { candidateImageUpload } from "../../../middlewares/candidate-upload.middleware";

const router = Router();
const EDITABLE_STATUSES = ["draft", "scheduled"];

// Run multer only when Content-Type is multipart/form-data; allow JSON { imageUrl } otherwise.
const maybeUploadSingleImage = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const contentType = req.headers["content-type"] || "";
  if (!contentType.toLowerCase().includes("multipart/form-data")) {
    return next();
  }

  candidateImageUpload.single("image")(req, res, (error) => {
    if (error) {
      const message =
        error instanceof Error ? error.message : "Image upload failed";

      return res.status(400).json({
        success: false,
        message
      });
    }

    next();
  });
};

router.patch(
  "/:candidateId/image",
  authenticate,
  authorizeRoles("admin"),
  maybeUploadSingleImage,
  async (req: Request, res: Response) => {
    let uploadedPath: string | undefined;

    try {
      const bodyImageUrl =
        typeof req.body?.imageUrl === "string" ? req.body.imageUrl.trim() : "";

      if (!req.file && !bodyImageUrl) {
        return res.status(400).json({
          success: false,
          message:
            "Please upload a candidate image file or provide an https:// imageUrl"
        });
      }

      if (!req.file && bodyImageUrl && !isValidHttpsImageUrl(bodyImageUrl)) {
        return res.status(400).json({
          success: false,
          message: "Image URL must be a valid https:// URL"
        });
      }

      uploadedPath = req.file?.path;

      const candidateRepository = AppDataSource.getRepository(Candidate);
      const electionRepository = AppDataSource.getRepository(Election);

      const candidate = await candidateRepository.findOne({
        where: { id: String(req.params.candidateId) }
      });

      if (!candidate) {
        if (uploadedPath) {
          await fs.unlink(uploadedPath).catch(() => undefined);
        }

        return res.status(404).json({
          success: false,
          message: "Candidate not found"
        });
      }

      const election = await electionRepository.findOne({
        where: { id: candidate.electionId }
      });

      if (!election || !EDITABLE_STATUSES.includes(election.status)) {
        if (uploadedPath) {
          await fs.unlink(uploadedPath).catch(() => undefined);
        }

        return res.status(400).json({
          success: false,
          message: "Images can only be changed before the election starts"
        });
      }

      const oldImage = candidate.imageUrl;
      candidate.imageUrl = req.file
        ? `/uploads/candidates/${req.file.filename}`
        : bodyImageUrl;

      await candidateRepository.save(candidate);
      await invalidateCandidateCaches(candidate.electionId);

      if (oldImage?.startsWith("/uploads/candidates/")) {
        const oldPath = path.resolve(
          process.cwd(),
          "uploads",
          "candidates",
          path.basename(oldImage)
        );

        if (oldPath !== uploadedPath) {
          await fs.unlink(oldPath).catch(() => undefined);
        }
      }

      return res.status(200).json({
        success: true,
        message: "Candidate image updated successfully",
        data: {
          candidateId: candidate.id,
          imageUrl: candidate.imageUrl
        }
      });
    } catch (error) {
      if (uploadedPath) {
        await fs.unlink(uploadedPath).catch(() => undefined);
      }

      console.error("Candidate image update error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update candidate image"
      });
    }
  }
);

export default router;
