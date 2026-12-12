import { MigrationInterface, QueryRunner } from "typeorm";

export class StudentRosterAndClassVoting1796367000000
  implements MigrationInterface
{
  name = "StudentRosterAndClassVoting1796367000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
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

    await queryRunner.query(`
      ALTER TABLE "elections"
      ADD COLUMN IF NOT EXISTS "targetClass" character varying(100),
      ADD COLUMN IF NOT EXISTS "targetSection" character varying(50)
    `);

    await queryRunner.query(`
      ALTER TABLE "candidates"
      ADD COLUMN IF NOT EXISTS "position" character varying(50) NOT NULL DEFAULT 'President'
    `);

    await queryRunner.query(`
      ALTER TABLE "ballots"
      ADD COLUMN IF NOT EXISTS "position" character varying(50) NOT NULL DEFAULT 'President'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_rollNumber"`);
    await queryRunner.query(`
      ALTER TABLE "ballots"
      DROP COLUMN IF EXISTS "position"
    `);
    await queryRunner.query(`
      ALTER TABLE "candidates"
      DROP COLUMN IF EXISTS "position"
    `);
    await queryRunner.query(`
      ALTER TABLE "elections"
      DROP COLUMN IF EXISTS "targetSection",
      DROP COLUMN IF EXISTS "targetClass"
    `);
    await queryRunner.query(`
      ALTER TABLE "users"
      DROP COLUMN IF EXISTS "section",
      DROP COLUMN IF EXISTS "className",
      DROP COLUMN IF EXISTS "rollNumber"
    `);
  }
}
