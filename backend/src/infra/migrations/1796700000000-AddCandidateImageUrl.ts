import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCandidateImageUrl1796700000000
  implements MigrationInterface {

  name = "AddCandidateImageUrl1796700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "candidates"
      ADD COLUMN IF NOT EXISTS "imageUrl" varchar
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "candidates"
      DROP COLUMN IF EXISTS "imageUrl"
    `);
  }
}
