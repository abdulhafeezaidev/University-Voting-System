
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Unique
} from "typeorm";

@Entity("vote_participations")
@Unique(["voterId", "electionId"])
export class VoteParticipation {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid" })
  voterId!: string;

  @Column({ type: "uuid" })
  electionId!: string;

  @Column({ type: "varchar", length: 64, nullable: true })
  receiptHash!: string | null;

  @CreateDateColumn()
  participatedAt!: Date;
}
