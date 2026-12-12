import { MigrationInterface, QueryRunner } from "typeorm";

export class VoteGuardProductionSchema1796800000000
  implements MigrationInterface
{
  name = "VoteGuardProductionSchema1796800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    // Ensure student roster columns exist cleanly on both fresh and legacy DBs
    await queryRunner.query(`
      ALTER TABLE "users"
      ALTER COLUMN "email" DROP NOT NULL,
      ALTER COLUMN "passwordHash" DROP NOT NULL,
      ADD COLUMN IF NOT EXISTS "rollNumber" character varying(50),
      ADD COLUMN IF NOT EXISTS "className" character varying(100),
      ADD COLUMN IF NOT EXISTS "section" character varying(50)
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_rollNumber"
      ON "users" ("rollNumber")
      WHERE "rollNumber" IS NOT NULL
    `);

    // Election scoping + publication sealing columns
    await queryRunner.query(`
      ALTER TABLE "elections"
      ADD COLUMN IF NOT EXISTS "targetClass" character varying(100),
      ADD COLUMN IF NOT EXISTS "targetSection" character varying(50),
      ADD COLUMN IF NOT EXISTS "resultsPublished" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "resultsPublishedAt" TIMESTAMP NULL
    `);

    // Candidate 5-position + photo URL columns
    await queryRunner.query(`
      ALTER TABLE "candidates"
      ADD COLUMN IF NOT EXISTS "position" character varying(50) NOT NULL DEFAULT 'President',
      ADD COLUMN IF NOT EXISTS "imageUrl" character varying NULL
    `);

    // Ballot position column (strictly anonymous: zero voterId or receiptHash)
    await queryRunner.query(`
      ALTER TABLE "ballots"
      ADD COLUMN IF NOT EXISTS "position" character varying(50) NOT NULL DEFAULT 'President'
    `);

    // Cryptographic audit receipt token hash on vote_participations
    await queryRunner.query(`
      ALTER TABLE "vote_participations"
      ADD COLUMN IF NOT EXISTS "receiptHash" character varying(64) NULL
    `);

    // Formal notifications table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notifications" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "title" character varying(150) NOT NULL,
        "message" text NOT NULL,
        "type" character varying(30) NOT NULL DEFAULT 'announcement',
        "is_read" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notifications_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notifications_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    // All 6 composite performance & integrity indexes from architecture.md
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_ballots_election_position_candidate"
      ON "ballots" ("electionId", "position", "candidateId")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_vote_participations_voter_election"
      ON "vote_participations" ("voterId", "electionId")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_vote_participations_election_time"
      ON "vote_participations" ("electionId", "participatedAt")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_candidates_election_position"
      ON "candidates" ("electionId", "position")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notifications_user_read_created"
      ON "notifications" ("user_id", "is_read", "created_at" DESC)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_role_active_class_section"
      ON "users" ("role", "isActive", "className", "section")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_role_active_class_section"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notifications_user_read_created"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_candidates_election_position"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_vote_participations_election_time"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_vote_participations_voter_election"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_ballots_election_position_candidate"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notifications"`);
    await queryRunner.query(`
      ALTER TABLE "vote_participations"
      DROP COLUMN IF EXISTS "receiptHash"
    `);
    await queryRunner.query(`
      ALTER TABLE "elections"
      DROP COLUMN IF EXISTS "resultsPublishedAt",
      DROP COLUMN IF EXISTS "resultsPublished"
    `);
  }
}
