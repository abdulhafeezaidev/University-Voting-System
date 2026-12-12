import { Request, Response } from "express";

import {
  createBroadcastNotification,
  getUserNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead
} from "../services/notification.service";
import type { NotificationType } from "../entities/Notification";

const BROADCAST_ALLOWED_TYPES: NotificationType[] = [
  "announcement",
  "election",
  "reminder",
  "important"
];

export const sendBroadcast = async (req: Request, res: Response) => {
  try {
    const { title, message, type, targetClass, targetSection } = req.body;

    if (
      typeof title !== "string" ||
      typeof message !== "string" ||
      !title.trim() ||
      !message.trim() ||
      title.length > 150 ||
      message.length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid title and message are required."
      });
    }

    const notificationType =
      type === undefined ? "announcement" : (type as NotificationType);

    if (
      typeof notificationType !== "string" ||
      !BROADCAST_ALLOWED_TYPES.includes(notificationType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification type."
      });
    }

    const result = await createBroadcastNotification({
      title: title.trim(),
      message: message.trim(),
      type: notificationType,
      targetClass:
        typeof targetClass === "string" && targetClass.trim()
          ? targetClass.trim()
          : null,
      targetSection:
        typeof targetSection === "string" && targetSection.trim()
          ? targetSection.trim()
          : null
    });

    return res.status(201).json({
      success: true,
      message: "Announcement sent successfully.",
      data: result
    });
  } catch (error) {
    console.error("Send notification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send announcement."
    });
  }
};

export const getNotifications = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    const [notifications, unreadCount] = await Promise.all([
      getUserNotifications(userId),
      getUnreadCount(userId)
    ]);

    return res.status(200).json({
      success: true,
      data: {
        notifications,
        unreadCount
      }
    });
  } catch (error) {
    console.error("Get notifications error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve notifications."
    });
  }
};

export const markRead = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    const notificationId = String(req.params.id);

    const updated = await markNotificationRead(notificationId, userId);

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Notification not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read."
    });
  } catch (error) {
    console.error("Mark notification read error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notification."
    });
  }
};

export const markAllRead = async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    await markAllNotificationsRead(userId);

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read."
    });
  } catch (error) {
    console.error("Mark all notifications read error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update notifications."
    });
  }
};
