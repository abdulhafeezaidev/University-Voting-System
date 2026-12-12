import "reflect-metadata";
import "dotenv/config";

import { DataSource } from "typeorm";

import { User } from "../../modules/users/entities/User";
import { Election } from "../../modules/elections/entities/Election";
import { Candidate } from "../../modules/candidates/entities/Candidate";
import { VoteParticipation } from "../../modules/votes/entities/VoteParticipation";
import { Ballot } from "../../modules/votes/entities/Ballot";
import { Notification } from "../../modules/notifications/entities/Notification";

import { InitialSchema1796366439674 } from "../migrations/1796366439674-InitialSchema";
import { StudentRosterAndClassVoting1796367000000 } from "../migrations/1796367000000-StudentRosterAndClassVoting";
import { AddCandidateImageUrl1796700000000 } from "../migrations/1796700000000-AddCandidateImageUrl";
import { VoteGuardProductionSchema1796800000000 } from "../migrations/1796800000000-VoteGuardProductionSchema";

export const resolveDatabaseSsl = (
  databaseUrl = process.env.DATABASE_URL,
  dbSslEnv = process.env.DB_SSL
): false | { rejectUnauthorized: false } => {
  const normalized = dbSslEnv?.trim().toLowerCase();

  if (normalized === "true" || normalized === "1") {
    return { rejectUnauthorized: false };
  }

  if (normalized === "false" || normalized === "0") {
    return false;
  }

  if (!databaseUrl) {
    return false;
  }

  try {
    const parsed = new URL(databaseUrl);
    const host = parsed.hostname.toLowerCase();
    const isLocalHost =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "postgres";

    return isLocalHost ? false : { rejectUnauthorized: false };
  } catch {
    return false;
  }
};

const poolMax = Math.max(1, Number(process.env.DB_POOL_MAX || 25) || 25);

export const AppDataSource = new DataSource({
  type: "postgres",
  url: process.env.DATABASE_URL,
  ssl: resolveDatabaseSsl(),
  synchronize: false,
  logging: false,
  extra: {
    max: poolMax,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000
  },
  entities: [
    User,
    Election,
    Candidate,
    VoteParticipation,
    Ballot,
    Notification
  ],
  migrations: [
    InitialSchema1796366439674,
    StudentRosterAndClassVoting1796367000000,
    AddCandidateImageUrl1796700000000,
    VoteGuardProductionSchema1796800000000
  ]
});

let initPromise: Promise<DataSource> | null = null;

export const ensureDataSourceInitialized = async (): Promise<DataSource> => {
  if (AppDataSource.isInitialized) {
    return AppDataSource;
  }

  if (!initPromise) {
    initPromise = AppDataSource.initialize().catch((error) => {
      initPromise = null;
      throw error;
    });
  }

  return initPromise;
};
