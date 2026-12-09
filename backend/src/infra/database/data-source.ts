
import "reflect-metadata";
import "dotenv/config";

import { DataSource } from "typeorm";

// Import entities
import { User } from "../../modules/users/entities/User";
import { Election } from "../../modules/elections/entities/Election";
import { Candidate } from "../../modules/candidates/entities/Candidate";
import { VoteParticipation } from "../../modules/votes/entities/VoteParticipation";
import { Ballot } from "../../modules/votes/entities/Ballot";

export const AppDataSource = new DataSource({
  type: "postgres",

  url: process.env.DATABASE_URL,

  ssl: {
    rejectUnauthorized: false
  },

  synchronize: false,

  logging: false,

  entities: [
    User,
    Election,
    Candidate,
    VoteParticipation,
    Ballot
  ],

  migrations: ["src/infra/migrations/*.ts"]
});
