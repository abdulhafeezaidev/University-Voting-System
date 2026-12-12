import { Router } from "express";

import {
  sendBroadcast,
  getNotifications,
  markRead,
  markAllRead
} from "../controllers/notification.controller";

import { authenticate } from "../../../middlewares/auth.middleware";
import { authorizeRoles } from "../../../middlewares/role.middleware";

const router = Router();

// Admin broadcast announcement
router.post(
  "/broadcast",
  authenticate,
  authorizeRoles("admin"),
  sendBroadcast
);

// Authenticated user notifications (voter or admin)
router.get(
  "/",
  authenticate,
  authorizeRoles("voter", "admin"),
  getNotifications
);

// Mark all notifications as read
router.patch(
  "/read-all",
  authenticate,
  authorizeRoles("voter", "admin"),
  markAllRead
);

// Mark one notification as read
router.patch(
  "/:id/read",
  authenticate,
  authorizeRoles("voter", "admin"),
  markRead
);

export default router;
