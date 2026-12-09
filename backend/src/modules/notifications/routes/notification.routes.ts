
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

// Admin announcement
router.post(
  "/broadcast",
  authenticate,
  authorizeRoles("admin"),
  sendBroadcast
);

// Student notifications
router.get(
  "/",
  authenticate,
  authorizeRoles("voter"),
  getNotifications
);

// Mark all notifications as read
router.patch(
  "/read-all",
  authenticate,
  authorizeRoles("voter"),
  markAllRead
);

// Mark one notification as read
router.patch(
  "/:id/read",
  authenticate,
  authorizeRoles("voter"),
  markRead
);

export default router;
