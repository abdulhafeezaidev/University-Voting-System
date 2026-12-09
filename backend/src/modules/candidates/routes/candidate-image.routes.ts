
import { Router, Request, Response, NextFunction } from "express";
import fs from "fs/promises";
import path from "path";

import { AppDataSource } from "../../../infra/database/data-source";
import { Candidate } from "../entities/Candidate";
import { Election } from "../../elections/entities/Election";

import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";
import { candidateImageUpload } from "../../../middlewares/candidate-upload.middleware";

const router = Router();

// Return upload errors as JSON instead of Express HTML errors.
const uploadSingleImage = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  candidateImageUpload.single("image")(req, res, (error) => {
    if (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Image upload failed";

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
  uploadSingleImage,
  async (req: Request, res: Response) => {
    let uploadedPath: string | undefined;

    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Please select a candidate image"
        });
      }

      uploadedPath = req.file.path;

      const candidateRepository =
        AppDataSource.getRepository(Candidate);

      const electionRepository =
        AppDataSource.getRepository(Election);

      const candidate = await candidateRepository.findOne({
        where: {
          id: String(req.params.candidateId)
        }
      });

      if (!candidate) {
        await fs.unlink(uploadedPath).catch(() => undefined);

        return res.status(404).json({
          success: false,
          message: "Candidate not found"
        });
      }

      const election = await electionRepository.findOne({
        where: {
          id: candidate.electionId
        }
      });

      if (!election || election.status !== "draft") {
        await fs.unlink(uploadedPath).catch(() => undefined);

        return res.status(400).json({
          success: false,
          message: "Images can only be changed in draft elections"
        });
      }

      const oldImage = candidate.imageUrl;

      candidate.imageUrl =
        `/uploads/candidates/${req.file.filename}`;

      await candidateRepository.save(candidate);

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
        message: "Candidate image uploaded successfully",
        data: {
          candidateId: candidate.id,
          imageUrl: candidate.imageUrl
        }
      });
    } catch (error) {
      if (uploadedPath) {
        await fs.unlink(uploadedPath).catch(() => undefined);
      }

      console.error("Candidate image upload error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to upload candidate image"
      });
    }
  }
);

export default router;
