
import { AppDataSource } from "../../../infra/database/data-source";

interface CreateNotificationInput {
  title: string;
  message: string;
  type?: string;
}

export const createBroadcastNotification = async (
  input: CreateNotificationInput
) => {
  const users = await AppDataSource.query(
    `SELECT id FROM users
     WHERE role = $1 AND "isActive" = TRUE`,
    ["voter"]
  );

  if (users.length === 0) {
    return { sent: 0 };
  }

  const values: unknown[] = [];
  const placeholders: string[] = [];

  users.forEach((user: { id: string }, index: number) => {
    const offset = index * 4;

    placeholders.push(
      `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`
    );

    values.push(
      user.id,
      input.title,
      input.message,
      input.type || "announcement"
    );
  });

  await AppDataSource.query(
    `INSERT INTO notifications
      (user_id, title, message, type)
     VALUES ${placeholders.join(", ")}`,
    values
  );

  return { sent: users.length };
};

export const getUserNotifications = async (userId: string) => {
  return AppDataSource.query(
    `SELECT id, title, message, type,
            is_read AS "isRead",
            created_at AS "createdAt"
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
};

export const getUnreadCount = async (userId: string) => {
  const result = await AppDataSource.query(
    `SELECT COUNT(*)::int AS count
     FROM notifications
     WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );

  return Number(result[0]?.count || 0);
};

export const markNotificationRead = async (
  notificationId: string,
  userId: string
) => {
  const result = await AppDataSource.query(
    `UPDATE notifications
     SET is_read = TRUE
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [notificationId, userId]
  );

  return result.length > 0;
};

export const markAllNotificationsRead = async (
  userId: string
) => {
  await AppDataSource.query(
    `UPDATE notifications
     SET is_read = TRUE
     WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
};
