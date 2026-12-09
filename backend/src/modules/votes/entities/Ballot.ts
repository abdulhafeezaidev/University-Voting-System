import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index
} from "typeorm";

import type { CandidatePosition } from "../../candidates/entities/Candidate";

@Entity("ballots")
@Index(["electionId", "position"])
export class Ballot {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "uuid" })
  electionId!: string;

  @Column({ type: "varchar", length: 50 })
  position!: CandidatePosition;

  @Column({ type: "uuid" })
  candidateId!: string;

  // voterId yahan kabhi store nahi hoga (anonymous ballot)
  @CreateDateColumn()
  castAt!: Date;
}