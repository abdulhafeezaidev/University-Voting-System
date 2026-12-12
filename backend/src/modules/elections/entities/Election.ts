
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

export type ElectionStatus =
  | "draft"
  | "scheduled"
  | "active"
  | "completed";

@Entity("elections")
export class Election {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 150 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "timestamp" })
  startDate!: Date;

  @Column({ type: "timestamp" })
  endDate!: Date;

  @Column({ type: "varchar", length: 20, default: "draft" })
  status!: ElectionStatus;

  @Column({ type: "varchar", length: 100, nullable: true })
  targetClass!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  targetSection!: string | null;

  @Column({ type: "boolean", default: false })
  resultsPublished!: boolean;

  @Column({ type: "timestamp", nullable: true })
  resultsPublishedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
