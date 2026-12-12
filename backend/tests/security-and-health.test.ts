import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

import app, { getAllowedOrigins } from "../src/app";
import {
  AppDataSource,
  resolveDatabaseSsl
} from "../src/infra/database/data-source";
import { isValidHttpsImageUrl } from "../src/modules/candidates/validators/candidate.schema";

const TEST_JWT_SECRET = "voteguard-security-test-secret-2026";

describe("Security, Strict CORS, RBAC, SSL Resolution & /health Endpoint", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = TEST_JWT_SECRET;
    process.env.CORS_ORIGINS =
      "http://localhost:5173,https://voteguard.vercel.app";
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("allows configured CORS origins and strictly rejects unknown or wildcard origins", async () => {
    expect(getAllowedOrigins("*")).toEqual([
      "http://localhost:5173",
      "http://127.0.0.1:5173"
    ]);

    const allowedRes = await request(app)
      .get("/ping")
      .set("Origin", "https://voteguard.vercel.app");

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers["access-control-allow-origin"]).toBe(
      "https://voteguard.vercel.app"
    );
    expect(allowedRes.headers["access-control-allow-origin"]).not.toBe("*");

    const blockedRes = await request(app)
      .get("/ping")
      .set("Origin", "https://evil-attacker.example.com");

    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.code).toBe("CORS_ORIGIN_FORBIDDEN");
    expect(blockedRes.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("returns 200 OK on /health when PostgreSQL is reachable and Redis is in fallback-memory", async () => {
    vi.spyOn(AppDataSource, "isInitialized", "get").mockReturnValue(true);
    vi.spyOn(AppDataSource, "query").mockResolvedValue([{ "?column?": 1 }]);

    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("up");
    expect(res.body.cache).toBe("fallback-memory");
    expect(typeof res.body.timestamp).toBe("string");
    expect(typeof res.body.uptimeSeconds).toBe("number");
    expect(res.body.services.database.status).toBe("up");
    expect(res.body.services.cache.mode).toBe("fallback-memory");
  });

  it("returns 503 Service Unavailable on /health when PostgreSQL is unreachable", async () => {
    vi.spyOn(AppDataSource, "isInitialized", "get").mockReturnValue(false);

    const res = await request(app).get("/health");

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
    expect(res.body.status).toBe("unhealthy");
    expect(res.body.database).toBe("down");
  });

  it("enforces authentication and admin RBAC on protected election lifecycle and admin result routes", async () => {
    const unauthRes = await request(app).get("/api/elections");
    expect(unauthRes.status).toBe(401);

    const voterToken = jwt.sign(
      { userId: "voter-99", role: "voter" },
      TEST_JWT_SECRET,
      { expiresIn: "1h" }
    );

    const closeRes = await request(app)
      .patch("/api/elections/11111111-1111-4111-8111-111111111111/close")
      .set("Authorization", `Bearer ${voterToken}`);
    expect(closeRes.status).toBe(403);

    const publishRes = await request(app)
      .post("/api/elections/11111111-1111-4111-8111-111111111111/publish-results")
      .set("Authorization", `Bearer ${voterToken}`);
    expect(publishRes.status).toBe(403);

    const adminResultsRes = await request(app)
      .get("/api/results/election/11111111-1111-4111-8111-111111111111")
      .set("Authorization", `Bearer ${voterToken}`);
    expect(adminResultsRes.status).toBe(403);
  });

  it("resolves PostgreSQL SSL cleanly for Supabase remote pooler vs localhost and explicit DB_SSL", () => {
    const prevDbSsl = process.env.DB_SSL;
    delete process.env.DB_SSL;
    try {
      expect(resolveDatabaseSsl("postgresql://u:p@localhost:5432/voting_db", undefined)).toBe(false);
      expect(resolveDatabaseSsl("postgresql://u:p@127.0.0.1:5432/voting_db", undefined)).toBe(false);
      expect(
        resolveDatabaseSsl(
          "postgresql://postgres.ref:pass@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
          undefined
        )
      ).toEqual({ rejectUnauthorized: false });
      expect(resolveDatabaseSsl("postgresql://u:p@localhost:5432/voting_db", "true")).toEqual({
        rejectUnauthorized: false
      });
      expect(
        resolveDatabaseSsl(
          "postgresql://postgres.ref:pass@aws-0-us-east-1.pooler.supabase.com:6543/postgres",
          "false"
        )
      ).toBe(false);
    } finally {
      if (prevDbSsl !== undefined) process.env.DB_SSL = prevDbSsl;
    }
  });

  it("validates candidate external image URLs strictly as HTTPS", () => {
    expect(isValidHttpsImageUrl("https://api.dicebear.com/9.x/initials/svg?seed=Ahmed")).toBe(true);
    expect(isValidHttpsImageUrl("http://insecure.example.com/photo.jpg")).toBe(false);
    expect(isValidHttpsImageUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpsImageUrl("not-a-url")).toBe(false);
  });
});
