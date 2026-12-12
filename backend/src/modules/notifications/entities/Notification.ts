import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Index
} from "typeorm";

import { User } from "../../users/entities/User";

export const NOTIFICATION_TYPES = [
  "announcement",
  "election",
  "reminder",
  "important",
  "vote_confirmation",
  "results_published"
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

@Entity("notifications")
@Index("IDX_notifications_user_read_created", ["userId", "isRead", "createdAt"])
export class Notification {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ type: "varchar", length: 150 })
  title!: string;

  @Column({ type: "text" })
  message!: string;

  @Column({ type: "varchar", length: 30, default: "announcement" })
  type!: NotificationType;

  @Column({ name: "is_read", type: "boolean", default: false })
  isRead!: boolean;

  @CreateDateColumn({ name: "created_at" })
  createdAt!: Date;
}
