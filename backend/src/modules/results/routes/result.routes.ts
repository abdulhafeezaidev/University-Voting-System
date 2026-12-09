
import { Router } from "express";
import {
  getResults,
  getStudentResults,
  getAllResults
} from "../controllers/result.controller";
import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";

const router = Router();

// Admin can view all election results.
router.get(
  "/",
  authenticate,
  authorizeRoles("admin"),
  getAllResults
);

// Admin can inspect results of any election.
router.get(
  "/election/:electionId",
  authenticate,
  authorizeRoles("admin"),
  getResults
);

// Students can only view completed election results.
router.get(
  "/election/:electionId/published",
  authenticate,
  authorizeRoles("voter"),
  getStudentResults
);

export default router;
