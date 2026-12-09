import "reflect-metadata";
import "dotenv/config";
import { AppDataSource } from "../infra/database/data-source";

async function fixDatabase() {
  try {
    await AppDataSource.initialize();

    await AppDataSource.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "rollNumber" varchar(50)
    `);

    await AppDataSource.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "className" varchar(100)
    `);

    await AppDataSource.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "section" varchar(50)
    `);

    console.log("User table columns updated successfully!");
  } catch (error) {
    console.error("Database update failed:", error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

fixDatabase();
