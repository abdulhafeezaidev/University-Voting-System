import path from "path";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import jwt from "jsonwebtoken";

import { AppDataSource } from "./infra/database/data-source";
import { cacheService } from "./infra/cache/redis";
import { ResilientRateLimitStore } from "./infra/cache/rate-limit-store";

import authRoutes from "./modules/auth/routes/auth.routes";
import electionRoutes from "./modules/elections/routes/election.routes";
import candidateRoutes from "./modules/candidates/routes/candidate.routes";
import candidateImageRoutes from "./modules/candidates/routes/candidate-image.routes";
import voteRoutes from "./modules/votes/routes/vote.routes";
import resultRoutes from "./modules/results/routes/result.routes";
import userRoutes from "./modules/users/routes/user.routes";
import reportRoutes from "./modules/reports/routes/report.routes";
import notificationRoutes from "./modules/notifications/routes/notification.routes";

const DEFAULT_CORS_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173"
];

export const getAllowedOrigins = (raw = process.env.CORS_ORIGINS): string[] => {
  if (!raw || !raw.trim()) {
    return [...DEFAULT_CORS_ORIGINS];
  }

  const parsed = raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter((origin) => origin.length > 0 && origin !== "*");

  return parsed.length > 0 ? parsed : [...DEFAULT_CORS_ORIGINS];
};

class CorsOriginError extends Error {
  public readonly statusCode = 403;
  public readonly code = "CORS_ORIGIN_FORBIDDEN";

  constructor(origin: string) {
    super(`Origin '${origin}' is not allowed by CORS policy`);
    this.name = "CorsOriginError";
  }
}

const extractVoteRateKey = (req: Request): string => {
  const authHeader = req.headers.authorization;
  const secret = process.env.JWT_SECRET;

  if (authHeader?.startsWith("Bearer ") && secret) {
    try {
      const token = authHeader.slice(7);
      const decoded = jwt.verify(token, secret);
      if (typeof decoded !== "string" && typeof decoded.userId === "string") {
        return `voter:${decoded.userId}`;
      }
    } catch {
      // Fall back to IP key if token is invalid/expired
    }
  }

  return ipKeyGenerator(req.ip || "127.0.0.1");
};

const app = express();

// Trust reverse proxies (Vercel, Render, Railway, Cloudflare, Supabase edge)
app.set("trust proxy", 1);

// Security headers with cross-origin asset support for uploaded candidate photos
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);

app.use(compression());

// Strict Origin CORS allowlist (never wildcard '*')
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }

      const normalized = origin.trim().replace(/\/+$/, "");
      const allowedOrigins = getAllowedOrigins();

      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }

      return callback(new CorsOriginError(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);

app.use(express.json({ limit: "1mb" }));

app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT_MAX || 20) || 20,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  store: new ResilientRateLimitStore("rl:auth:"),
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many authentication attempts. Try again later."
  }
});

const voteLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: Number(process.env.VOTE_RATE_LIMIT_MAX || 15) || 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: extractVoteRateKey,
  store: new ResilientRateLimitStore("rl:vote:"),
  message: {
    success: false,
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many voting requests. Please wait before retrying."
  }
});

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Welcome to VoteGuard — University Online Voting System API"
  });
});

app.get("/ping", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "University Voting System API is running!",
    status: "OK"
  });
});

app.get("/health", async (_req, res) => {
  const timestamp = new Date().toISOString();
  const uptimeSeconds = Math.floor(process.uptime());
  const cacheHealth = await cacheService.ping();
  const cacheSummary =
    cacheHealth.mode === "redis" ? "connected" : "fallback-memory";

  try {
    if (!AppDataSource.isInitialized) {
      return res.status(503).json({
        success: false,
        status: "unhealthy",
        database: "down",
        cache: cacheSummary,
        timestamp,
        uptimeSeconds,
        services: {
          database: {
            status: "down",
            error: "Database connection not initialized"
          },
          cache: cacheHealth
        }
      });
    }

    const dbStart = Date.now();
    await AppDataSource.query("SELECT 1");
    const dbLatencyMs = Date.now() - dbStart;

    return res.status(200).json({
      success: true,
      status: "ok",
      database: "up",
      cache: cacheSummary,
      timestamp,
      uptimeSeconds,
      services: {
        database: {
          status: "up",
          latencyMs: dbLatencyMs
        },
        cache: cacheHealth
      }
    });
  } catch (error) {
    return res.status(503).json({
      success: false,
      status: "unhealthy",
      database: "down",
      cache: cacheSummary,
      timestamp,
      uptimeSeconds,
      services: {
        database: {
          status: "down",
          error:
            error instanceof Error
              ? error.message
              : "Database connectivity check failed"
        },
        cache: cacheHealth
      }
    });
  }
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/elections", electionRoutes);
app.use("/api/candidates", candidateImageRoutes);
app.use("/api/candidates", candidateRoutes);
app.use("/api/votes", voteLimiter, voteRoutes);
app.use("/api/results", resultRoutes);
app.use("/api/users", userRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/notifications", notificationRoutes);

// Central error handler (including strict CORS rejections & malformed JSON)
app.use(
  (
    error: Error & { statusCode?: number; status?: number; code?: string },
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    if (error instanceof CorsOriginError) {
      return res.status(403).json({
        success: false,
        code: error.code,
        message: error.message
      });
    }

    const status = error.statusCode || error.status || 500;
    return res.status(status).json({
      success: false,
      code: error.code || "INTERNAL_SERVER_ERROR",
      message: error.message || "Unexpected server error"
    });
  }
);

export default app;
