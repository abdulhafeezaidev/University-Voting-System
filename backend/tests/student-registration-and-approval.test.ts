import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import request from "supertest";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-for-vitest";
process.env.CORS_ORIGINS = "http://localhost:5173";

const store = {
  users: [] as Array<{
    id: string;
    fullName: string;
    email: string | null;
    passwordHash: string;
    role: string;
    rollNumber: string | null;
    className: string | null;
    section: string | null;
    isActive: boolean;
  }>
};

vi.mock("../src/infra/database/data-source", () => {
  const fakeUserRepo = {
    findOne: vi.fn(async ({ where }: { where: Record<string, unknown> }) => {
      return (
        store.users.find((u) => {
          for (const [k, v] of Object.entries(where)) {
            if (v && typeof v === "object" && "_value" in (v as Record<string, unknown>)) {
              const target = String((v as { _value: string })._value).toLowerCase();
              const actual = String((u as Record<string, unknown>)[k] ?? "").toLowerCase();
              if (actual !== target) return false;
            } else if ((u as Record<string, unknown>)[k] !== v) {
              return false;
            }
          }
          return true;
        }) ?? null
      );
    }),
    create: vi.fn((data: Record<string, unknown>) => ({
      id: `user-${store.users.length + 1}`,
      ...data
    })),
    save: vi.fn(async (entity: (typeof store.users)[number]) => {
      const idx = store.users.findIndex((u) => u.id === entity.id);
      if (idx >= 0) store.users[idx] = entity;
      else store.users.push(entity);
      return entity;
    }),
    createQueryBuilder: vi.fn(() => {
      let classFilter: string | undefined;
      let sectionFilter: string | undefined;
      let rollFilter: string | undefined;
      let roleFilter: string | undefined;
      const qb = {
        update: () => qb,
        set: () => qb,
        where: (sql?: string, params?: Record<string, string>) => {
          if (sql?.includes('"rollNumber"') && params?.rollNumber) {
            rollFilter = params.rollNumber.toLowerCase();
          }
          if (sql?.includes("role") && params?.role) {
            roleFilter = params.role;
          }
          return qb;
        },
        andWhere: (sql: string, params?: Record<string, string>) => {
          if (sql.includes('"className"') && params?.className) {
            classFilter = params.className.toLowerCase();
          }
          if (sql.includes('"section"') && params?.section) {
            sectionFilter = params.section.toLowerCase();
          }
          if (sql.includes("role") && params?.role) {
            roleFilter = params.role;
          }
          return qb;
        },
        getOne: async () => {
          return (
            store.users.find((u) => {
              if (rollFilter && (u.rollNumber ?? "").toLowerCase() !== rollFilter) return false;
              if (roleFilter && u.role !== roleFilter) return false;
              return true;
            }) ?? null
          );
        },
        execute: async () => {
          let affected = 0;
          for (const u of store.users) {
            if (u.role !== "voter" || u.isActive) continue;
            if (classFilter && (u.className ?? "").toLowerCase() !== classFilter) continue;
            if (sectionFilter && (u.section ?? "").toLowerCase() !== sectionFilter) continue;
            u.isActive = true;
            affected += 1;
          }
          return { affected };
        }
      };
      return qb;
    })
  };

  return {
    AppDataSource: {
      isInitialized: true,
      getRepository: vi.fn(() => fakeUserRepo),
      query: vi.fn(async () => [{ "?column?": 1 }])
    },
    ensureDataSourceInitialized: vi.fn(async () => undefined),
    resolveDatabaseSsl: vi.fn(() => false)
  };
});

import app from "../src/app";

describe("Student Self-Registration & Admin 1-Click Approval (Option 3)", () => {
  beforeEach(() => {
    store.users = [];
  });

  it("registers a student as pending approval (isActive=false) and rejects duplicate roll numbers", async () => {
    const res = await request(app).post("/api/auth/student-register").send({
      fullName: "Bilal Khan",
      rollNumber: "bscs-2026-042",
      className: "BSCS",
      section: "A",
      accessCode: "Secret123"
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe("pending_approval");
    expect(res.body.data.student.rollNumber).toBe("BSCS-2026-042");
    expect(res.body.data.student.isActive).toBe(false);

    // Duplicate registration (different case) must be rejected with 409
    const dup = await request(app).post("/api/auth/student-register").send({
      fullName: "Bilal Duplicate",
      rollNumber: "BSCS-2026-042",
      className: "BSCS",
      section: "A",
      accessCode: "Secret123"
    });

    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe("DUPLICATE_ROLL_NUMBER");
  });

  it("blocks pending students from logging in with 403 PENDING_APPROVAL until Admin approves", async () => {
    store.users.push({
      id: "pending-1",
      fullName: "Pending Student",
      email: null,
      passwordHash: await bcrypt.hash("MyPass123", 4),
      role: "voter",
      rollNumber: "BSSE-2026-010",
      className: "BSSE",
      section: "B",
      isActive: false
    });

    const blocked = await request(app).post("/api/auth/student-login").send({
      rollNumber: "bsse-2026-010",
      accessCode: "MyPass123"
    });

    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("PENDING_APPROVAL");

    // Non-admin cannot call approve-all
    const voterToken = jwt.sign(
      { userId: "voter-1", role: "voter" },
      process.env.JWT_SECRET!
    );
    const forbidden = await request(app)
      .post("/api/users/students/approve-all")
      .set("Authorization", `Bearer ${voterToken}`)
      .send({});
    expect(forbidden.status).toBe(403);

    // Admin approves all pending students in 1 click
    const adminToken = jwt.sign(
      { userId: "admin-1", role: "admin" },
      process.env.JWT_SECRET!
    );
    const approved = await request(app)
      .post("/api/users/students/approve-all")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    expect(approved.status).toBe(200);
    expect(approved.body.data.approvedCount).toBe(1);

    // Now student login succeeds
    const ok = await request(app).post("/api/auth/student-login").send({
      rollNumber: "BSSE-2026-010",
      accessCode: "MyPass123"
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();
  });

  it("auto-generates a unique VG-XXXX-XXXX access code when accessCode is omitted and lets student sign in after approval", async () => {
    const res = await request(app).post("/api/auth/student-register").send({
      fullName: "Hina Tariq",
      rollNumber: "CS-2026-101",
      className: "CS",
      section: "A"
    });

    expect(res.status).toBe(201);
    const code = res.body.data.generatedAccessCode as string;
    expect(code).toMatch(/^VG-[A-Z2-9]{4}-[A-Z2-9]{4}$/);

    const adminToken = jwt.sign(
      { userId: "admin-1", role: "admin" },
      process.env.JWT_SECRET!
    );
    await request(app)
      .post("/api/users/students/approve-all")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({});

    const loginRes = await request(app).post("/api/auth/student-login").send({
      rollNumber: "CS-2026-101",
      accessCode: code
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeTruthy();
  });

  it("rejects invalid and SQL-wildcard registration/login payloads with 400", async () => {
    const res = await request(app).post("/api/auth/student-register").send({
      fullName: "A",
      rollNumber: "",
      className: "",
      section: "",
      accessCode: "123"
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);

    const wildcardLogin = await request(app).post("/api/auth/student-login").send({
      rollNumber: "%",
      accessCode: "Secret123"
    });
    expect(wildcardLogin.status).toBe(400);

    const wildcardRegister = await request(app).post("/api/auth/student-register").send({
      fullName: "Wildcard Tester",
      rollNumber: "BSCS-%",
      className: "BSCS",
      section: "A",
      accessCode: "Secret123"
    });
    expect(wildcardRegister.status).toBe(400);
  });
});
