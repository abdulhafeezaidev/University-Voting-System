# System Architecture: VoteGuard — University Voting Management System

- **System:** VoteGuard (`University-Voting-System`)
- **Architecture Pattern:** Layered Modular Monolith (Express 5 + TypeORM) with Cache-Aside / Distributed Lock Layer (Redis + Graceful In-Memory Fallback) and SPA Frontend (React 19 + Redux Toolkit)
- **Host Runtime Verification (`OBS-002`):**
  - `node --version`: `v24.14.0`
  - `npm --version`: `11.9.0`
  - Backend dependencies (`VERIFIED_DIRECT`): `express@5.3.0`, `typeorm@1.1.4`, `pg@8.23.1`, `zod@4.6.7`, `bcrypt@6.0.0`, `jsonwebtoken@9.0.3`, `helmet@8.3.0`, `cors@2.8.6`, `express-rate-limit@8.7.5`, `multer@2.5.0`, `typescript@5.9.3` (plus `ioredis` to be added for Upstash/local Redis).
  - Frontend dependencies (`VERIFIED_DIRECT`): `react@19.3.1`, `@reduxjs/toolkit@2.16.0`, `react-router-dom@7.18.7`, `axios@1.22.0`, `vite@8.4.0`, `typescript@~7.0.2`.

---

## 1. C4 Architecture Diagrams

### 1.1 C4 Container & Cloud Deployment Diagram

```mermaid
flowchart TB
    subgraph Clients["Users (HTTPS / TLS 1.3)"]
        Student["Student Voter Browser\n(Desktop & Mobile)"]
        Admin["Election Admin Browser\n(Desktop & Mobile)"]
    end

    subgraph VercelEdge["Vercel Edge Network"]
        SPA["VoteGuard React 19 SPA\n(Vite 8 + Redux Toolkit)\nvercel.json SPA rewrites"]
        ServerlessAPI["Optional Serverless Entry\nbackend/api/index.ts"]
    end

    subgraph BackendCompute["API Compute (Render / Railway / Fly.io OR Vercel Serverless)"]
        ExpressAPI["Express 5 REST API\n(Helmet, Strict CORS, Zod, JWT/RBAC,\nRedis Rate Limiter, Multer / HTTPS URLs)"]
        CacheLock["Cache & Lock Adapter\n(Upstash Redis via REDIS_URL\n+ Graceful In-Memory Fallback)"]
    end

    subgraph DataPlane["Managed Cloud Data Plane"]
        Upstash["Upstash Redis (TLS)\n• Cache-Aside (elections/candidates/results)\n• SET NX PX Vote Lock\n• Distributed Rate-Limit Store"]
        Supavisor["Supabase Supavisor\nTransaction Pooler (Port 6543, SSL)"]
        Postgres[("Supabase PostgreSQL 16\n• users, elections, candidates\n• vote_participations (UNIQUE voterId, electionId)\n• ballots (anonymous, no voterId)\n• notifications")]
        Storage["External HTTPS Media\n(Supabase Storage / Avatar URLs\n+ /uploads fallback)"]
    end

    Student -->|HTTPS| SPA
    Admin -->|HTTPS| SPA
    SPA -->|HTTPS JSON + Bearer JWT| ExpressAPI
    SPA -.->|Alternative Serverless Deploy| ServerlessAPI
    ServerlessAPI -.-> ExpressAPI

    ExpressAPI --> CacheLock
    CacheLock -->|TLS rediss://| Upstash
    ExpressAPI -->|pg pool max:25, SSL| Supavisor
    Supavisor --> Postgres
    SPA -->|HTTPS Images| Storage
    ExpressAPI -.->|/uploads local fallback| Storage
```

### 1.2 Election Lifecycle & Result Masking State Machine

```mermaid
stateDiagram-v2
    [*] --> draft: Admin creates election\n(resultsPublished=false)
    draft --> scheduled: Schedule future window\n(resultsPublished=false)
    draft --> active: PATCH /:id/activate\n[>=2 candidates in all 5 positions]
    scheduled --> active: PATCH /:id/activate\n[>=2 candidates in all 5 positions]
    active --> completed: PATCH /:id/close\n[resultsPublished stays false -> SEALED]
    completed --> published: PATCH /:id/publish-results\n[resultsPublished=true, notify voters]

    note right of active
      Voters: CAN vote once (5 positions)
      Voter Results: MASKED (turnout % only)
      Candidate CRUD: LOCKED
    end note

    note right of completed
      Voters: Voting closed
      Voter Results: STILL MASKED (Pending Audit)
      Admin Results: Full audit preview
    end note

    note right of published
      Voter Results: UNMASKED (5-position winners)
      Cache invalidated + auto-notifications sent
    end note
```

### 1.3 Two-Layer Atomic Vote Submission Flow (`POST /api/votes`)

```mermaid
sequenceDiagram
    actor Voter
    participant API as Express API + Rate Limiter
    participant Lock as Redis / Memory Lock
    participant PG as PostgreSQL (Supavisor 6543)
    participant Cache as Cache Adapter
    participant Notif as Notification Service

    Voter->>API: POST /api/votes (JWT + electionId + 5 selections)
    API->>API: Zod validation (5 unique positions, valid UUIDs)
    API->>Lock: SET vote:lock:{electionId}:{voterId} nonce NX PX 10000
    alt Lock already held
        Lock-->>API: null (busy)
        API-->>Voter: 409 Conflict (Vote submission already in progress)
    else Lock acquired
        Lock-->>API: OK
        API->>PG: BEGIN TRANSACTION
        PG->>PG: Verify voter active + class/section eligible
        PG->>PG: Verify election active & within [startDate, endDate]
        PG->>PG: Verify all 5 candidates belong to election & position
        PG->>PG: INSERT vote_participations (voterId, electionId, receiptHash)\n[UNIQUE(voterId, electionId) DB Guard]
        PG->>PG: INSERT 5 anonymous ballots (NO voterId)
        PG-->>API: COMMIT (returns participation + SHA-256 auditReceiptToken)
        API->>Cache: Invalidate results:{electionId}:* & reports:admin
        API->>Notif: Async/safe INSERT vote_confirmation notification
        API->>Lock: Lua/compare-and-delete release(key, nonce)
        API-->>Voter: 201 Created { receiptId, auditReceiptToken, submittedAt }
    end
```

---

## 2. Database Schema & Migration Reconciliation Plan

### Ground-Truth Schema Gaps Identified (`VERIFIED_DIRECT`)
Inspection of `backend/src/infra/migrations/` revealed:
- `1796367000000-StudentRosterAndClassVoting.ts` is an **empty 0-byte file** that TypeORM tries to load.
- `InitialSchema` lacks `users.rollNumber`, `users.className`, `users.section`, nullable `users.email`/`passwordHash`, `elections.targetClass`, `elections.targetSection`, `candidates.position`, `ballots.position`, and `notifications`.
- New Steps 10–16 columns required:
  - `elections.resultsPublished` (`boolean NOT NULL DEFAULT false`)
  - `elections.resultsPublishedAt` (`timestamp NULL`)
  - `vote_participations.receiptHash` (`varchar(64) NULL`)
  - `notifications` table (`id uuid`, `user_id uuid FK -> users(id) ON DELETE CASCADE`, `title varchar(150)`, `message text`, `type varchar(30)`, `is_read boolean DEFAULT false`, `created_at timestamp DEFAULT now()`)

### Required Composite Indexes (Performance under 50+ Concurrent Voters & Reports)
| Table | Index Name | Columns | Purpose |
|---|---|---|---|
| `ballots` | `IDX_ballots_election_position_candidate` | `("electionId", "position", "candidateId")` | Index-only/fast `GROUP BY` per-position tallying |
| `vote_participations` | `UQ_vote_participations_voter_election` | `("voterId", "electionId")` | Hard DB-level duplicate vote prevention |
| `vote_participations` | `IDX_vote_participations_election_time` | `("electionId", "participatedAt")` | Fast turnout count & election audit queries |
| `candidates` | `IDX_candidates_election_position` | `("electionId", "position")` | Fast per-position ballot & readiness checks |
| `notifications` | `IDX_notifications_user_read_created` | `(user_id, is_read, created_at DESC)` | Fast unread count & inbox pagination |
| `users` | `IDX_users_role_active_class_section` | `("role", "isActive", "className", "section")` | Fast eligible voter count for turnout % |

### Supavisor Transaction Pooler (`port 6543`) Compatibility Notes
- Supavisor in **Transaction Mode** does not support session-level prepared statements across pooled connections.
- `AppDataSource` MUST configure:
  - `extra: { max: Number(process.env.DB_POOL_MAX ?? 25), idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000 }`
  - `ssl`: Controlled by `DB_SSL` env (`"false"` -> `false`; `"true"` or non-local Supabase URL -> `{ rejectUnauthorized: false }`).
  - TypeORM query runner operates with standard parameterized queries compatible with Supavisor transaction pooling; `AppDataSource` initialization is guarded by an idempotent singleton promise (`ensureDataSourceInitialized()`) so Vercel Serverless cold/warm invocations never re-initialize or leak connections.

---

## 3. Failure-Mode & Error-Path Matrix (YC `/plan-eng-review`)

| # | Failure Mode / Threat | Detection Mechanism | Architectural Mitigation | Typed HTTP Error Response | Verification (`TC-###`) |
|---|---|---|---|---|---|
| **FM-1** | **50+ Concurrent Voters Submitting Simultaneously** | Load test burst against `POST /api/votes` | `pg` pool `max: 25` + `connectionTimeoutMillis: 5000`; lightweight transaction (batch `In(...)` candidate lookup, single batch insert of 5 ballots); non-blocking notification insert + cache invalidation outside DB transaction. | `201 Created` for all unique valid voters; if DB overloaded `503 Service Unavailable` (`{ success: false, code: "SERVICE_BUSY", message }`). | `TC-001` (50+ concurrent voters load test) |
| **FM-2** | **Redis Down / Unreachable / `REDIS_URL` Unset** | `ioredis` connection error / `maxRetriesPerRequest: 1` / timeout `<= 1000ms` | `CacheService` & `LockService` automatically fall back to bounded in-memory `Map` (LRU/TTL cleanup) and `express-rate-limit` defaults to memory store. Zero unhandled promise rejections. `/health` reports `cache: "fallback-memory"`. | Normal `200`/`201` responses; zero 5xx crashes. | `TC-002` (Redis unset + Redis killed mid-run) |
| **FM-3** | **DB Connection Pool Exhaustion** | `pg` pool wait exceeds `connectionTimeoutMillis: 5000` | Read endpoints served via Redis cache-aside (TTL 30–60s) reducing DB read load by >80%; `AppDataSource` singleton prevents duplicate pools in serverless; `/health` probes `SELECT 1` and flags degradation. | `503 Service Unavailable` (`{ success: false, code: "DB_UNAVAILABLE", message: "Database temporarily busy" }`). | `TC-003` (Pool exhaustion & `/health` 503 test) |
| **FM-4** | **Double-Click / Dual-Tab Duplicate Ballot Race** | Same `voterId + electionId` arrives within milliseconds | **Layer 1:** Redis `SET NX PX 10000` lock rejects concurrent in-flight request immediately (`409`). **Layer 2:** PostgreSQL `UNIQUE (voterId, electionId)` catches `23505` inside `AppDataSource.transaction` and rolls back all 5 ballots atomically. | `409 Conflict` (`{ success: false, code: "ALREADY_VOTED" \| "VOTE_IN_PROGRESS", message }`). | `TC-004` (10x parallel identical voter race) |
| **FM-5** | **Result Leak Before Publish (Masking Bypass)** | Voter calls `/api/results/:id`, `/api/results/election/:id/published`, or tampers query params while `active` or `resultsPublished=false` | Enforcement strictly server-side from verified JWT `req.user.role`: voters NEVER receive `ballots` aggregates unless `election.status === "completed" && election.resultsPublished === true`. Separate cache keys (`results:{id}:masked` vs `results:{id}:full`) prevent cache poisoning between admin and voter! | `200 OK` with `masked: true`, `positions: []`, turnout % only. Direct admin route `/api/results/election/:id` returns `403 Forbidden` for voters. | `TC-005` (Voter vs Admin masking & cache isolation test) |
| **FM-6** | **Partial Ballot / Cross-Election Candidate Spoofing** | Zod validation + transactional ownership check | Zod enforces `selections.length === 5` and valid enum positions; service verifies `new Set(positions).size === 5` and every `candidate.electionId === electionId && candidate.position === selection.position`. | `400 Bad Request` (`{ success: false, code: "INVALID_BALLOT", message }`). | `TC-006` (Partial, duplicate position, wrong election tests) |
| **FM-7** | **Ephemeral Disk on Serverless / Invalid Candidate Photo URL** | Vercel serverless filesystem is read-only/ephemeral | Candidate image endpoint accepts both multipart uploads (for local/Node hosts) AND validated `https://` URLs (Supabase Storage / SVG avatars); frontend gracefully renders monogram avatar fallback on image load error. | `400 Bad Request` on invalid MIME/size (`>2MB`) or non-HTTPS URL. | `TC-007` (HTTPS URL + upload validation + error fallback) |
| **FM-8** | **Wildcard CORS / Auth Brute Force / Unauthorized Access** | Security audit & rate limiter | Replace `cors()` with strict origin allowlist (`CORS_ORIGINS` env + `http://localhost:5173` in dev only); Redis-backed rate limit on `/api/auth` (20 req/15m) and `/api/votes` (15 req/5m per IP/user); RBAC middleware enforces `admin` vs `voter` on every protected route. | `401 Unauthorized`, `403 Forbidden`, `429 Too Many Requests`. | `TC-008` (RBAC, CORS & rate-limit security tests) |

---

## 4. Architecture Decision Records (ADRs) with Proof Obligations

### `ADR-001`: Anonymous Ballot Separation & SHA-256 Audit Receipt Token
- **Context:** Voters require verifiable confirmation that their vote was recorded (`DESIGN.md` Audit Trail Token), yet ballots must remain 100% anonymous.
- **Decision:** Keep `vote_participations` (`voterId`, `electionId`, `participatedAt`, `receiptHash`) strictly separate from `ballots` (`electionId`, `position`, `candidateId`, `castAt`). Compute `receiptHash = SHA256("${participationId}:${electionId}:${participatedAt.toISOString()}:${RECEIPT_SECRET}")` (64 lowercase hex chars). Never include `candidateId` or any ballot ID in the hash input, and never store `voterId` or `receiptHash` in `ballots`.
- **Proof Obligations:**
  1. `Ballot` entity (`backend/src/modules/votes/entities/Ballot.ts`) contains zero voter-identifying or receipt columns.
  2. `VoteParticipation` entity has `receiptHash: string | null` (`varchar(64)`).
  3. `POST /api/votes` returns `auditReceiptToken` (64 hex chars) + `auditReceiptShort` (`VG-XXXXXXXX`), and `GET /api/votes/history` returns the exact same token.
  4. Unit/integration test asserts `SHA-256` format (`/^[a-f0-9]{64}$/`) and verifies `ballots` columns exclude `voterId` and `receiptHash`.

### `ADR-002`: Two-Layer Concurrency Control (Redis Lock + PostgreSQL Unique Transaction)
- **Context:** University elections experience login/voting spikes at bell times and accidental double-clicks.
- **Decision:** Guard `castVote` with:
  1. Distributed Redis lock `SET vote:lock:{electionId}:{voterId} <uuid> NX PX 10000` (with Lua atomic compare-and-delete release, or in-process `Map` mutex when Redis is in fallback mode).
  2. PostgreSQL ACID transaction (`AppDataSource.transaction`) inserting into `vote_participations` (protected by `UNIQUE (voterId, electionId)`) before batch-inserting the 5 `ballots`. Catch PG error code `23505` and return `409 Conflict`.
- **Proof Obligations:**
  1. Lock key release uses compare-and-delete (never blindly `DEL` another request's lock) inside a `finally` block.
  2. `vote.controller.ts` maps both lock contention and PG `23505` to HTTP `409`.
  3. Automated concurrency test firing 10 simultaneous identical requests produces `1 x 201` and `9 x 409`, and 50 concurrent unique voters produce `50 x 201` and `250` ballots.

### `ADR-003`: Sealed/Masked Result Publication Gate & Cache Key Isolation
- **Context:** Revealing live vote counts during active voting biases turnout and violates university election fairness rules.
- **Decision:** Add `resultsPublished: boolean` (default `false`) and `resultsPublishedAt: Date | null` to `elections`. Expose `PATCH /api/elections/:id/close` (`active -> completed`, `resultsPublished` remains `false`) and `PATCH /api/elections/:id/publish-results` (requires `completed`, sets `resultsPublished = true`).
  - `GET /api/results/:electionId` checks `req.user.role`:
    - **Voter:** If `status !== "completed" || !resultsPublished`, return **Masked Payload** (`masked: true`, `turnout` metrics only, `positions: []`, NO candidate vote counts). Cache under `results:{electionId}:masked` (TTL 20s).
    - **Admin (or Voter when published):** Return full **Per-Position Payload** (`masked: false`, 5 grouped `positions[]` with per-position winners/ties). Cache under `results:{electionId}:full` (TTL 30s).
- **Proof Obligations:**
  1. Masked response serializer constructs a brand-new DTO that never queries `ballots` grouped by `candidateId` — only `vote_participations` count and eligible voter count!
  2. Cache keys strictly separate `:masked` and `:full` namespaces; `castVote`, `closeElection`, and `publishElectionResults` immediately invalidate `results:{electionId}:*`.
  3. Integration test asserts response JSON string for an active/unpublished election contains zero candidate vote counts or winner names.

### `ADR-004`: Cache-Aside Service with Graceful In-Memory Fallback
- **Context:** Production uses Upstash Redis (`REDIS_URL`), while local developer machines and CI runners may run without Redis.
- **Decision:** Create `backend/src/infra/cache/redis.client.ts` and `backend/src/infra/cache/cache.service.ts`:
  - If `process.env.REDIS_URL` is set, connect via `ioredis` (auto-enabling TLS for `rediss://`, `maxRetriesPerRequest: 1`, `connectTimeout: 3000`, `enableOfflineQueue: false`).
  - If `REDIS_URL` is unset or Redis throws a runtime error, seamlessly fall back to an in-memory TTL `Map` and log a single warning (never throw unhandled errors).
  - Cache targets & TTLs:
    - `elections:all` / `elections:scope:{class}:{section}` (TTL 30s) — invalidated on election create/update/delete/activate/close/publish.
    - `candidates:election:{electionId}` (TTL 60s) — invalidated on candidate create/update/delete/image update.
    - `results:{electionId}:masked` (TTL 20s) & `results:{electionId}:full` (TTL 30s) — invalidated on vote cast, close, publish.
    - `reports:admin` (TTL 20s) — invalidated on vote cast, election/candidate/student mutation.
- **Proof Obligations:**
  1. Starting backend with `REDIS_URL` unset boots cleanly and `/health` returns `200` with `cache: "fallback-memory"`.
  2. Rate limiter uses Redis store when Redis is healthy and automatically falls back to memory store otherwise.

### `ADR-005`: Supabase Supavisor Transaction Pooler (`6543`) & Idempotent Migrations
- **Context:** Existing `data-source.ts` hardcoded `ssl: { rejectUnauthorized: false }` (breaking local non-SSL Postgres) and had an empty migration file + missing `notifications` table migration.
- **Decision:**
  1. Make SSL env-driven (`DB_SSL=true|false`, defaulting to `true` when `DATABASE_URL` points to a non-local host like `.supabase.co` / `.pooler.supabase.com`, and `false` for `localhost`/`127.0.0.1`/`postgres`).
  2. Configure `extra: { max: 25, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000 }`.
  3. Replace the empty `1796367000000-StudentRosterAndClassVoting.ts` and add a comprehensive idempotent migration (`1796800000000-VoteGuardProductionSchema.ts`) using `IF NOT EXISTS` / `CREATE EXTENSION IF NOT EXISTS pgcrypto` so both fresh Supabase DBs and existing local `voting_db` instances migrate cleanly with zero data loss.
- **Proof Obligations:**
  1. `npm run migration:run` succeeds on a brand-new Docker PostgreSQL 16 database AND on an already-populated database.
  2. `Notification` TypeORM entity is registered in `AppDataSource.entities`.

### `ADR-006`: Hybrid Cloud Deployment & Non-Destructive Idempotent Seeder
- **Context:** Frontend deploys on Vercel; backend must run both as a standard Node server (Render/Railway/Fly.io) and optionally on Vercel Serverless (`backend/api/index.ts`), plus local `docker-compose.yml`. Demo seeding must never destroy `voting_db`.
- **Decision:**
  1. Frontend uses `import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"` and includes `frontend/vercel.json` with SPA fallback rewrite `/(.*) -> /index.html`.
  2. Backend exposes `backend/api/index.ts` that awaits singleton `ensureDataSourceInitialized()` before passing `(req, res)` to Express `app`.
  3. Root `docker-compose.yml` provisions PostgreSQL 16 + Redis 7 with healthchecks for local verification.
  4. `backend/src/scripts/seed-demo.ts` uses strictly idempotent find-or-create logic (zero `DROP`, `TRUNCATE`, or `DELETE`) and inserts real `vote_participations` + `ballots` for demo elections so tallies are always genuinely derived.
- **Proof Obligations:**
  1. `seed-demo.ts` contains zero `TRUNCATE`, `DROP`, `clear()`, or bulk `delete` calls; running it twice produces identical row counts.
  2. `CORS_ORIGINS` is parsed from comma-separated env var; wildcard `*` is never emitted in production.
  3. `frontend/src/services/api.ts` has no hardcoded non-fallback localhost URL.
