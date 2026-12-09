
import { Router } from "express";

import {
  submitVote,
  fetchVotingHistory
} from "../controllers/vote.controller";

import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";

const router = Router();

// Every voting endpoint requires a valid login.
router.use(authenticate);

// Only voters can access voting history.
router.get(
  "/history",
  authorizeRoles("voter"),
  fetchVotingHistory
);

// Only voters can submit votes.
router.post(
  "/",
  authorizeRoles("voter"),
  submitVote
);

export default router;
