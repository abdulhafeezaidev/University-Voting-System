import "reflect-metadata";
import "dotenv/config";
import { AppDataSource } from "../infra/database/data-source";

async function check() {
  try {
    await AppDataSource.initialize();

    const columns = await AppDataSource.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'users'
      ORDER BY ordinal_position
    `);

    const migrations = await AppDataSource.query(`
      SELECT * FROM migrations ORDER BY id
    `);

    console.log("\nUSER TABLE COLUMNS:");
    console.table(columns);

    console.log("\nMIGRATION HISTORY:");
    console.table(migrations);
  } catch (error) {
    console.error(error);
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

check();
