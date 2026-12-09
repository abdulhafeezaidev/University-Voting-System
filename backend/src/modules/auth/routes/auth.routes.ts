
import { Router } from "express";

import {
  login,
  studentLogin,
  getMe
} from "../controllers/auth.controller";

import { authenticate } from "../../../middlewares/auth.middleware";

const router = Router();

router.post("/login", login);
router.post("/student-login", studentLogin);

router.get("/me", authenticate, getMe);

export default router;
