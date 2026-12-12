# Parallel Implementation & Verification Tasks: VoteGuard (Steps 10–16)

This plan assigns **disjoint write-sets** so Backend, Frontend, and QA work safely in parallel without file collisions.

## Disjoint Write-Set Ownership Matrix

| Track / Role | Exclusive File Ownership | Forbidden Paths |
|---|---|---|
| **Backend Engineer** | `backend/**`, `docker-compose.yml`, `.env.example` | `frontend/**`, `DESIGN.md`, `docs/**` |
| **Frontend Engineer** | `frontend/**` (including `frontend/vercel.json`, `frontend/.env.example`) | `backend/**`, `DESIGN.md`, `docs/**` |
| **QA & Release Verifier** | `backend/tests/**` (or `tests/**`), `docs/08-quality/**` | Application source edits (report defects to authors) |

---

## Phase 1 — Backend Core, Schema, Caching & Concurrency (`backend/`)

- [ ] **`T001` [US-008] [REQ-010] [ISC-5] Database Pool, SSL & Production Migration**
  - Update `backend/src/infra/database/data-source.ts`: env-driven SSL (`DB_SSL` / auto-detect Supabase vs localhost), `pg` pool `extra: { max: 25, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000 }`, singleton `ensureDataSourceInitialized()`, and register `Notification` entity.
  - Populate or remove empty `backend/src/infra/migrations/1796367000000-StudentRosterAndClassVoting.ts` and add idempotent `1796800000000-VoteGuardProductionSchema.ts` creating/reconciling `users` student columns, `elections.resultsPublished`, `elections.resultsPublishedAt`, `candidates.position`, `ballots.position`, `vote_participations.receiptHash`, `notifications` table, and all 6 composite indexes.
- [ ] **`T002` [P] [US-008] [REQ-014] [ISC-4] Redis Cache, Distributed Lock & Graceful In-Memory Fallback**
  - Install `ioredis` in `backend/package.json`.
  - Implement `backend/src/infra/cache/redis.client.ts` (TLS for `rediss://`, `maxRetriesPerRequest: 1`, safe error handling) and `backend/src/infra/cache/cache.service.ts` (`get`, `set`, `del`, `delByPrefix`, `acquireLock`, `releaseLock` with Lua compare-and-delete + in-memory TTL/mutex fallback).
  - Add Redis-backed rate limiting (with memory fallback) for `/api/auth` and `/api/votes`, strict `CORS_ORIGINS` allowlist in `backend/src/app.ts`, and `GET /health` endpoint checking DB latency + cache mode.
- [ ] **`T003` [US-001] [REQ-001] [REQ-002] [ISC-7] Candidate Profiles, Single-Candidate Read & HTTPS Photo Support**
  - Add `GET /api/candidates/:id` route/controller/service.
  - Update `candidate.schema.ts` and `candidate.service.ts` to accept optional validated `https://` `imageUrl` on create/update and invalidate `candidates:election:{electionId}` cache.
  - Update `candidate-image.routes.ts` to support both `multipart/form-data` upload AND JSON `{ "imageUrl": "https://..." }` for `draft` and `scheduled` elections.
- [ ] **`T004` [US-003] [US-006] [REQ-003] [REQ-004] [ISC-1] Election Lifecycle, Unified Activation, Close & Publish-Results**
  - Update `Election` entity with `resultsPublished: boolean` (default `false`) and `resultsPublishedAt: Date | null`.
  - Unify `activateElection` in `election.service.ts` (require `>=2` candidates in all 5 positions, valid schedule, remove duplicate logic from `candidate.service.ts`).
  - Add `PATCH /api/elections/:id/close` (`active -> completed`, sealed) and `PATCH /api/elections/:id/publish-results` (`completed -> resultsPublished = true`, invalidate caches, trigger `results_published` notifications).
- [ ] **`T005` [US-002] [US-004] [REQ-005] [REQ-006] [REQ-007] [ISC-2] [ISC-3] Two-Layer Locked 5-Position Voting & SHA-256 Audit Receipt**
  - Update `VoteParticipation` entity with `receiptHash` (`varchar(64) nullable`).
  - Wrap `castVote` in Redis/memory lock `vote:lock:{electionId}:{voterId}` (`10s` TTL) + `AppDataSource.transaction`, compute SHA-256 `auditReceiptToken` (excluding `candidateId`), return `auditReceiptToken` + `auditReceiptShort` (`VG-XXXXXXXX`), invalidate results/report caches, and dispatch `vote_confirmation` notification outside the DB transaction.
  - Update `GET /api/votes/history` to include `auditReceiptToken`, `auditReceiptShort`, `electionStatus`, and `resultsPublished`.
- [ ] **`T006` [US-003] [US-004] [REQ-008] [REQ-009] [ISC-1] Per-Position Results & Zero-Leak Result Masking**
  - Refactor `result.service.ts` to compute per-position grouped tallies, percentages, winners, and ties across all 5 positions, plus accurate `turnout` (`eligibleVoters`, `totalVotersParticipated`, `turnoutPercentage`).
  - Implement strict server-side masking for voters whenever `status !== "completed" || !resultsPublished` (never querying candidate counts; separate `:masked` vs `:full` cache keys).
  - Expose canonical `GET /api/results/:electionId` (role-aware) alongside backward-compatible `/api/results/election/:electionId` and `/api/results/election/:electionId/published`.
- [ ] **`T007` [P] [US-005] [US-006] [REQ-010] [REQ-011] [REQ-012] [ISC-6] Notifications Entity/Auto-Triggers & Accurate Reports**
  - Create `Notification` TypeORM entity (`backend/src/modules/notifications/entities/Notification.ts`) and helper functions `notifyVoteConfirmation` & `notifyResultsPublished` + optional `targetClass`/`targetSection` on broadcast.
  - Update `report.service.ts` to report `totalVotersParticipated`, `totalBallotsCast`, `eligibleVoters`, `turnoutPercentage`, `resultsPublished`, and `publishedElections`, cached under `reports:admin`.
- [ ] **`T008` [US-008] [REQ-015] [ISC-8] [ISC-10] Idempotent Demo Seeder, Serverless Entry & Docker Compose**
  - Create `backend/src/scripts/seed-demo.ts` (strictly non-destructive find-or-create: 4 elections, 12+ candidates including Ahmed Raza, Hassan Ali, Usman Khalid, Abdullah, Hamza Tariq, Bilal Ahmed, Saad across all 5 positions, demo students, admin, announcements, and real ballots/participations). Add `"seed:demo": "tsx src/scripts/seed-demo.ts"` to `backend/package.json`.
  - Create `backend/api/index.ts` (Vercel Serverless Express wrapper awaiting `ensureDataSourceInitialized()`), `backend/.env.example`, and root `docker-compose.yml` (PostgreSQL 16 + Redis 7).

---

## Phase 2 — VoteGuard Frontend UI & Cloud Deployment (`frontend/`) [P with Phase 1]

- [ ] **`T009` [P] [US-007] [REQ-013] [ISC-9] [ISC-10] Design System Tokens, App Shell & Environment Config**
  - Update `frontend/src/services/api.ts` to use `import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api"` and handle `401` session expiry cleanly.
  - Create `frontend/vercel.json` (SPA fallback rewrite), `frontend/.env.example`, and `frontend/src/styles/voteguard.css` implementing all `:root` tokens, typography (`Inter` + `JetBrains Mono` `tabular-nums`), and layout primitives from `DESIGN.md`.
  - Build the responsive VoteGuard Shell (`Sidebar` 260px collapsible on mobile + `TopHeader` 64px with "Secure Connection · TLS 1.3" badge, unread notification bell, and user chip) replacing legacy Bootstrap navbar styling.
- [ ] **`T010` [P] [US-007] [REQ-001] [REQ-002] [ISC-9] Auth, Voter Dashboard & Candidate Discovery Views**
  - Upgrade `StudentLogin.tsx`, `Login.tsx`, `Dashboard.tsx`, `AvailableElections.tsx`, `CandidateListing.tsx`, and `CandidateDetails.tsx` to VoteGuard design standards with election status badges (`ACTIVE`, `PENDING AUDIT`, `CLOSED`, `SCHEDULED`), external HTTPS + `/uploads` + monogram avatar fallback, and clear loading/empty/error states.
- [ ] **`T011` [P] [US-002] [US-004] [REQ-005] [REQ-006] [ISC-2] [ISC-9] 5-Position Ballot Flow & Audit Receipt Card**
  - Upgrade `VotingPage.tsx` with 5-position progress tracker, candidate selection cards, Ballot Review & Confirmation modal before submit, optimistic double-click disable, and post-vote **SHA-256 Audit Trail Token Receipt Card** (with copy-to-clipboard).
  - Upgrade `VotingHistory.tsx` to show each election's Audit Trail Token (`auditReceiptShort` + copyable full SHA-256 hash), election status, and direct link to sealed/published results.
- [ ] **`T012` [P] [US-003] [US-004] [REQ-008] [REQ-009] [ISC-1] [ISC-9] Masked/Sealed Results Shield & Per-Position Results View**
  - Upgrade `ElectionResults.tsx` to consume `GET /api/results/:electionId`:
    - When `masked === true`: render the VoteGuard **Sealed Results Shield Card** showing turnout % progress bar, total voters participated vs eligible voters, and "Results Sealed Pending Official Publication" notice (zero candidate tallies).
    - When `masked === false`: render 5 per-position tally cards with tabular-nums counts, percentage bars, and Winner / Tie badges.
- [ ] **`T013` [P] [US-005] [US-006] [REQ-004] [REQ-011] [ISC-6] [ISC-7] [ISC-9] Complete Admin Panel & Notification Center**
  - Upgrade `ElectionManagement.tsx` (add **Close Election** and **Publish Official Results** controls with confirmation prompts + publication status badges).
  - Upgrade `CandidateManagement.tsx` (5-position readiness indicator `2–3 per position`, file upload + external HTTPS photo URL input).
  - Upgrade `AdminResults.tsx` (per-position breakdown + one-click Publish Results button for `completed` unpublished elections), `AdminReports.tsx` (accurate turnout % + CSV export), `StudentManagement.tsx`, `VoterManagement.tsx`, `AnnouncementManagement.tsx`, and `Notifications.tsx` (unread filter, vote confirmation & result published badges, mark read / mark all read).

---

## Phase 3 — Verification, Concurrency Testing & Release Gate (`tests/` & `docs/08-quality/`)

- [ ] **`T014` [US-008] [ISC-5] [ISC-8] Build, Migration & Idempotent Seeder Verification**
  - Run `npm run build` in both `backend/` and `frontend/` (zero TypeScript errors).
  - Run TypeORM migrations against PostgreSQL and execute `seed-demo.ts` twice, asserting zero duplicate records and zero deleted pre-existing rows.
- [ ] **`T015` [US-002] [US-003] [US-008] [ISC-1] [ISC-2] [ISC-3] [ISC-4] Automated Integration, Masking & 50+ Concurrent Voter Load Test**
  - Execute `TC-001`..`TC-008`:
    - `TC-001`: 50+ simultaneous unique voters casting 5-position ballots -> `0` 5xx, `50+` participations, exact `5x` ballots.
    - `TC-002`: Redis disabled (`REDIS_URL` unset) -> `/health` returns `200` (`fallback-memory`), all flows pass.
    - `TC-004`: 10x concurrent identical-voter race -> `1 x 201`, `9 x 409`.
    - `TC-005`: Voter result masking while `active` & `completed (unpublished)` -> `masked: true`, zero leaked counts; after `publish-results` -> `masked: false` with 5-position winners + auto-notifications.
    - `TC-006`..`TC-008`: Ballot tampering, RBAC boundaries, and CORS/rate-limit enforcement.
- [ ] **`T016` [US-007] [US-008] [ISC-9] [ISC-10] End-to-End UI Audit & Cloud Deployment Readiness Report**
  - Verify live frontend against running API (desktop & mobile), check `DESIGN.md` compliance, confirm `frontend/vercel.json`, `backend/api/index.ts`, `docker-compose.yml`, and `.env.example` completeness, and write final QA verification report.
