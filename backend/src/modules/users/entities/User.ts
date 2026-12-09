
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn
} from "typeorm";

export type UserRole = "admin" | "voter";

@Entity("users")
export class User {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 100 })
  fullName!: string;

  @Column({
    type: "varchar",
    length: 150,
    unique: true,
    nullable: true
  })
  email!: string | null;

  // Admin password or student's hashed private access code
  @Column({ type: "varchar", length: 255, nullable: true })
  passwordHash!: string | null;

  @Column({
    type: "varchar",
    length: 20,
    default: "voter"
  })
  role!: UserRole;

  @Column({ type: "varchar", length: 50, unique: true, nullable: true })
  rollNumber!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  className!: string | null;

  @Column({ type: "varchar", length: 50, nullable: true })
  section!: string | null;

  @Column({ type: "boolean", default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
