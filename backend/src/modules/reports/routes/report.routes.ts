
import { Router } from "express";
import { getReports } from "../controllers/report.controller";
import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";

const router = Router();

router.get(
  "/",
  authenticate,
  authorizeRoles("admin"),
  getReports
);

export default router;
