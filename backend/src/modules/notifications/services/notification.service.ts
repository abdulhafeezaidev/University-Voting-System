import { AppDataSource } from "../../../infra/database/data-source";
import { User } from "../../users/entities/User";
import { Election } from "../../elections/entities/Election";
import { Notification } from "../entities/Notification";
import type { NotificationType } from "../entities/Notification";

interface CreateBroadcastInput {
  title: string;
  message: string;
  type?: NotificationType;
  targetClass?: string | null;
  targetSection?: string | null;
}

const getEligibleActiveVoters = async (
  targetClass?: string | null,
  targetSection?: string | null
): Promise<User[]> => {
  const userRepo = AppDataSource.getRepository(User);
  const query = userRepo
    .createQueryBuilder("user")
    .select(["user.id"])
    .where("user.role = :role", { role: "voter" })
    .andWhere("user.isActive = :isActive", { isActive: true });

  if (targetClass && targetClass.trim()) {
    query.andWhere("LOWER(TRIM(user.className)) = LOWER(TRIM(:targetClass))", {
      targetClass
    });
  }

  if (targetSection && targetSection.trim()) {
    query.andWhere("LOWER(TRIM(user.section)) = LOWER(TRIM(:targetSection))", {
      targetSection
    });
  }

  return query.getMany();
};

export const createBroadcastNotification = async (
  input: CreateBroadcastInput
) => {
  const notificationRepo = AppDataSource.getRepository(Notification);
  const voters = await getEligibleActiveVoters(
    input.targetClass,
    input.targetSection
  );

  if (voters.length === 0) {
    return { sent: 0 };
  }

  const records = voters.map((voter) =>
    notificationRepo.create({
      userId: voter.id,
      title: input.title,
      message: input.message,
      type: input.type || "announcement",
      isRead: false
    })
  );

  await notificationRepo.save(records, { chunk: 200 });

  return { sent: voters.length };
};

export const notifyVoteConfirmation = async (
  voterId: string,
  electionTitle: string,
  auditReceiptShort: string
) => {
  try {
    const notificationRepo = AppDataSource.getRepository(Notification);
    const notification = notificationRepo.create({
      userId: voterId,
      title: `Ballot Recorded — Audit Token ${auditReceiptShort}`,
      message: `Your anonymous 5-position ballot for ${electionTitle} was sealed and verified.`,
      type: "vote_confirmation",
      isRead: false
    });
    await notificationRepo.save(notification);
  } catch (error) {
    console.warn(
      "[VoteGuard Notifications] Non-blocking vote confirmation notification failed:",
      error instanceof Error ? error.message : error
    );
  }
};

export const notifyResultsPublished = async (
  election: Pick<Election, "title" | "targetClass" | "targetSection">
): Promise<number> => {
  try {
    const result = await createBroadcastNotification({
      title: `Results Published: ${election.title}`,
      message: `Official 5-position results for ${election.title} are now published and available to view.`,
      type: "results_published",
      targetClass: election.targetClass,
      targetSection: election.targetSection
    });
    return result.sent;
  } catch (error) {
    console.warn(
      "[VoteGuard Notifications] Results published notification broadcast failed:",
      error instanceof Error ? error.message : error
    );
    return 0;
  }
};

export const getUserNotifications = async (userId: string) => {
  const notificationRepo = AppDataSource.getRepository(Notification);
  const rows = await notificationRepo.find({
    where: { userId },
    order: { createdAt: "DESC" },
    take: 100
  });

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    message: row.message,
    type: row.type,
    isRead: row.isRead,
    createdAt: row.createdAt
  }));
};

export const getUnreadCount = async (userId: string) => {
  const notificationRepo = AppDataSource.getRepository(Notification);
  return notificationRepo.count({
    where: { userId, isRead: false }
  });
};

export const markNotificationRead = async (
  notificationId: string,
  userId: string
) => {
  const notificationRepo = AppDataSource.getRepository(Notification);
  const result = await notificationRepo.update(
    { id: notificationId, userId },
    { isRead: true }
  );

  return (result.affected ?? 0) > 0;
};

export const markAllNotificationsRead = async (userId: string) => {
  const notificationRepo = AppDataSource.getRepository(Notification);
  await notificationRepo.update(
    { userId, isRead: false },
    { isRead: true }
  );
};
