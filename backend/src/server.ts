import "reflect-metadata";
import "dotenv/config";

import http from "http";
import app from "./app";
import {
  AppDataSource,
  ensureDataSourceInitialized
} from "./infra/database/data-source";
import { cacheService } from "./infra/cache/redis";

const PORT = Number(process.env.PORT || 5000);

let server: http.Server | null = null;
let isShuttingDown = false;

const gracefulShutdown = async (signal: string) => {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`\nReceived ${signal}. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error("Graceful shutdown timed out; forcing exit.");
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
      });
      console.log("HTTP server closed.");
    }

    await cacheService.close();
    console.log("Cache client closed.");

    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
      console.log("PostgreSQL DataSource closed.");
    }

    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (error) {
    console.error("Error during graceful shutdown:", error);
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
};

process.on("SIGINT", () => {
  void gracefulShutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void gracefulShutdown("SIGTERM");
});

const startServer = async () => {
  try {
    await ensureDataSourceInitialized();
    console.log("PostgreSQL database connected successfully!");

    const cacheStatus = await cacheService.ping();
    console.log(
      `Cache layer ready (${cacheStatus.mode}${cacheStatus.latencyMs !== undefined ? `, ${cacheStatus.latencyMs}ms` : ""}).`
    );

    server = app.listen(PORT, () => {
      console.log(`VoteGuard University Voting Backend running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

void startServer();
