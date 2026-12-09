import { AppDataSource } from "../infra/database/data-source";

async function main() {
  try {
    await AppDataSource.initialize();

    await AppDataSource.query(`
      ALTER TABLE elections
      ADD COLUMN IF NOT EXISTS "targetClass" VARCHAR(100) NULL;
    `);

    await AppDataSource.query(`
      ALTER TABLE elections
      ADD COLUMN IF NOT EXISTS "targetSection" VARCHAR(50) NULL;
    `);

    console.log("Election class and section columns added successfully.");
  } catch (error) {
    console.error("Database update failed:", error);
    process.exitCode = 1;
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

main();
