import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1796366439674 implements MigrationInterface {
    name = 'InitialSchema1796366439674'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "fullName" character varying(100) NOT NULL, "email" character varying(150) NOT NULL, "passwordHash" character varying(255) NOT NULL, "role" character varying(20) NOT NULL DEFAULT 'voter', "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "elections" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(150) NOT NULL, "description" text, "startDate" TIMESTAMP NOT NULL, "endDate" TIMESTAMP NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'draft', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_21abca6e4191b830d1eb8379cf0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "candidates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "fullName" character varying(100) NOT NULL, "manifesto" text, "electionId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_140681296bf033ab1eb95288abb" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "vote_participations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "voterId" uuid NOT NULL, "electionId" uuid NOT NULL, "participatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_e444e06c0f54d019218c8455310" UNIQUE ("voterId", "electionId"), CONSTRAINT "PK_7ab199ca7d6576824813fd57183" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "ballots" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "electionId" uuid NOT NULL, "candidateId" uuid NOT NULL, "castAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1c29cf82a8045f839f8639634e9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FK_a5c9743cdb2b629ccc67fb860f1') THEN ALTER TABLE "candidates" ADD CONSTRAINT "FK_a5c9743cdb2b629ccc67fb860f1" FOREIGN KEY ("electionId") REFERENCES "elections"("id") ON DELETE CASCADE ON UPDATE NO ACTION; END IF; END $$`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "candidates" DROP CONSTRAINT "FK_a5c9743cdb2b629ccc67fb860f1"`);
        await queryRunner.query(`DROP TABLE "ballots"`);
        await queryRunner.query(`DROP TABLE "vote_participations"`);
        await queryRunner.query(`DROP TABLE "candidates"`);
        await queryRunner.query(`DROP TABLE "elections"`);
        await queryRunner.query(`DROP TABLE "users"`);
    }

}
