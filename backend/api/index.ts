/// <reference path="../src/types/express.d.ts" />
import "reflect-metadata";
import "dotenv/config";

import type { Request, Response } from "express";
import app from "../src/app";
import { ensureDataSourceInitialized } from "../src/infra/database/data-source";

export default async function handler(req: Request, res: Response) {
  try {
    await ensureDataSourceInitialized();
  } catch (error) {
    console.error("[Vercel Serverless] Database initialization failed:", error);
    return res.status(503).json({
      success: false,
      code: "DB_UNAVAILABLE",
      message: "Database connection temporarily unavailable"
    });
  }

  return app(req, res);
}
