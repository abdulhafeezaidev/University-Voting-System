import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn
} from "typeorm";

import { Election } from "../../elections/entities/Election";

export const CANDIDATE_POSITIONS = [
  "President",
  "Vice President",
  "General Secretary",
  "Media Cameraman",
  "Graphic Designer"
] as const;

export type CandidatePosition = (typeof CANDIDATE_POSITIONS)[number];

@Entity("candidates")
export class Candidate {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100 })
  fullName!: string;

  @Column({ type: "varchar", length: 50 })
  position!: CandidatePosition;

  @Column({ type: "text", nullable: true })
  manifesto!: string | null;

  @Column({ type: "uuid" })
  electionId!: string;

  @ManyToOne(() => Election, { onDelete: "CASCADE" })
  @JoinColumn({ name: "electionId" })
  election!: Election;

  @Column({ type: "varchar", nullable: true })
  imageUrl!: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}