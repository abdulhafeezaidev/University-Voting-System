
import { Router } from "express";

import {
  getVoters,
  updateStatus,
  getStudents,
  addStudent,
  editStudent,
  approveAllStudents
} from "../controllers/user.controller";

import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";

const router = Router();

router.use(authenticate);
router.use(authorizeRoles("admin"));

router.get("/voters", getVoters);
router.patch("/:id/status", updateStatus);

router.get("/students", getStudents);
router.post("/students", addStudent);
router.post("/students/approve-all", approveAllStudents);
router.patch("/students/:id", editStudent);

export default router;
