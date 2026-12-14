import { Router } from "express";
import {
  getRoleAwareResults,
  getResults,
  getStudentResults,
  getAllResults,
  getLiveCount,
  getPublicLive
} from "../controllers/result.controller";
import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";

const router = Router();

// Public (unauthenticated) Redis-cached live turnout monitor (never exposes candidate tallies)
router.get("/live/public", getPublicLive);

// Admin can view all election results.
router.get("/", authenticate, authorizeRoles("admin"), getAllResults);

// Legacy admin route: inspect full results of any election.
router.get(
  "/election/:electionId",
  authenticate,
  authorizeRoles("admin"),
  getResults
);

// Legacy student route: returns sealed masked payload when unpublished, or full per-position results once published.
router.get(
  "/election/:electionId/published",
  authenticate,
  authorizeRoles("voter", "admin"),
  getStudentResults
);

// High-concurrency Redis-cached live turnout counter (must be registered before /:electionId)
router.get(
  "/:electionId/live-count",
  authenticate,
  authorizeRoles("admin", "voter"),
  getLiveCount
);

// Canonical role-aware results endpoint (masked for voters until published, full audit preview for admins).
router.get(
  "/:electionId",
  authenticate,
  authorizeRoles("admin", "voter"),
  getRoleAwareResults
);

export default router;
