import { Router } from "express";

import {
  create,
  getByElection,
  getOne,
  update,
  remove
} from "../controllers/candidate.controller";

import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";

const router = Router();

// All candidate routes require login
router.use(authenticate);

// Admin can add candidates
router.post("/election/:electionId", authorizeRoles("admin"), create);

// Admin and voter can view candidates by election
router.get("/election/:electionId", getByElection);

// Admin and voter can view a single candidate profile
router.get("/:id", getOne);

// Admin can update candidate
router.patch("/:id", authorizeRoles("admin"), update);

// Admin can delete candidate
router.delete("/:id", authorizeRoles("admin"), remove);

export default router;
