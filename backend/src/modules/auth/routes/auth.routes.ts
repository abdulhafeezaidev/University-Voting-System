
import { Router } from "express";

import {
  login,
  studentLogin,
  studentRegister,
  getMe
} from "../controllers/auth.controller";

import { authenticate } from "../../../middlewares/auth.middleware";

const router = Router();

router.post("/login", login);
router.post("/student-login", studentLogin);
router.post("/student-register", studentRegister);

router.get("/me", authenticate, getMe);

export default router;
