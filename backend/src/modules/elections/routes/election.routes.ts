
import { Router } from "express";

import {
  create,
  getAll,
  getOne,
  update,
  remove,
  activate
} from "../controllers/election.controller";

import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";

const router = Router();

// All election routes require login
router.use(authenticate);

// Admin only
router.post("/", authorizeRoles("admin"), create);
router.patch("/:id", authorizeRoles("admin"), update);
router.patch("/:id/activate", authorizeRoles("admin"), activate);
router.delete("/:id", authorizeRoles("admin"), remove);

// Admin and voter can view elections
router.get("/", getAll);
router.get("/:id", getOne);

export default router;
