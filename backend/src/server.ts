
import "reflect-metadata";
import "dotenv/config";

import app from "./app";
import { AppDataSource } from "./infra/database/data-source";

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await AppDataSource.initialize();

    console.log("PostgreSQL database connected successfully!");

    app.listen(PORT, () => {
      console.log(
        `University Voting Backend running on port ${PORT}`
      );
    });

  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

startServer();
