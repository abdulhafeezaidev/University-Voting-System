# Product Requirements Document (PRD): VoteGuard — University Voting Management System

- **Product:** VoteGuard — University Online Voting Management System
- **Workspace:** `D:\03_Projects\VotingManagementSystem\University-Voting-System`
- **Scope Posture:** `HOLD SCOPE` (Continuation Roadmap Steps 10–16 + Production Cloud Readiness)
- **Adv-IMBIA Verification:** `imbia_check_passed: true` (No covert telemetry, data exfiltration, or unauthorized persistence; ballot secrecy strictly preserved)
- **Ambiguity Status:** All requirements verified against existing codebase (`VERIFIED_DIRECT`); `0` open `[NEEDS CLARIFICATION]` items.

---

## 1. Product Vision & Objectives

VoteGuard is a secure, auditable, institutional-grade university student election platform supporting multi-position student council elections across campus-wide, class-specific, and section-specific cohorts.

The platform guarantees:
1. **Strict Ballot Secrecy:** Voter participation is recorded separately from anonymous ballots; no record or query can link a student to their candidate choices.
2. **One Voter, One Ballot per Election:** Concurrent double-clicks, multi-tab races, and 50+ simultaneous student submissions are deterministically prevented from creating duplicate participations or ballots.
3. **Result Integrity & Sealed Masking:** Live vote counts and candidate percentages are cryptographically and structurally masked from voters while an election is active or unpublished. Voters see only turnout progress until an administrator explicitly publishes official results.
4. **Full 5-Position Governance:** Every election covers 5 standardized student council positions (`President`, `Vice President`, `General Secretary`, `Media Cameraman`, `Graphic Designer`), with per-position winners, ties, and percentages calculated strictly from real ballots.
5. **Cloud-Ready Operations:** Deployable across Vercel (Frontend SPA & optional Serverless API), Supabase PostgreSQL (Supavisor Transaction Pooler), and Upstash Redis (with graceful in-memory fallback for local/CI), with an idempotent, non-destructive demo dataset seeder.

---

## 2. User Personas

| Persona | Auth Method | Primary Goals |
|---|---|---|
| **University Election Administrator (`admin`)** | Email + bcrypt password (`/api/auth/login`) | Manage approved student roster, configure & activate elections, manage candidates & photos across all 5 positions, monitor turnout & reports, close elections, publish sealed results, and broadcast announcements. |
| **Approved Student Voter (`voter`)** | Roll Number + private Access Code (`/api/auth/student-login`) | View eligible elections (campus-wide or matching class/section), inspect candidate profiles & manifestos, submit one atomic 5-position ballot, receive a SHA-256 audit receipt token, check voting history & notifications, and view sealed turnout or official published per-position results. |

---

## 3. Prioritized User Stories (`US-001` – `US-008`)

### `US-001` (P1) — Candidate Profile & Photo Management Across 5 Positions
As an **Admin**, I want to create, edit, delete, and attach photos (uploaded file or external HTTPS URL) to candidates across the 5 mandatory positions (`President`, `Vice President`, `General Secretary`, `Media Cameraman`, `Graphic Designer`) before an election starts, so voters can review rich candidate profiles before voting.
- **Independent Test:** Create a draft election, add 2–3 candidates per position (10–15 total), set both uploaded and external HTTPS photos, edit a manifesto, delete one candidate, verify max-3-per-position guard, and verify candidate mutations are blocked once election status is `active` or `completed`.

### `US-002` (P1) — Atomic 5-Position Voting with Cryptographic Audit Receipt
As an **Approved Student Voter**, I want to cast exactly one selection for each of the 5 positions in an active, eligible election and receive a unique SHA-256 Audit Trail Token, so my vote is counted atomically without ever linking my identity to my choices.
- **Independent Test:** Log in as an eligible student, submit 5 valid selections (1 per position), assert `201 Created` with a 64-char SHA-256 `auditReceiptToken`, confirm 5 anonymous rows in `ballots` (no `voterId`) and 1 row in `vote_participations`, and confirm any repeat or concurrent submission returns `409 Conflict`.

### `US-003` (P1) — Result Masking (Sealed State) & Explicit Admin Publication
As an **Admin**, I want election results to remain sealed/masked (`resultsPublished = false`) while polls are active or under audit, and become visible to voters only after I explicitly publish them, so live counts never influence ongoing voting.
- **Independent Test:** While an election is `active` or `completed` with `resultsPublished = false`, call `GET /api/results/:electionId` as a `voter` and assert `masked: true`, `turnoutPercentage` present, and zero candidate vote counts/percentages/winners in the response payload. Then call `PATCH /api/elections/:id/publish-results` as `admin`, re-fetch as `voter`, and assert `masked: false` with full per-position tallies and winners.

### `US-004` (P1) — Per-Position Results & Voting History with Audit Receipts
As a **Student Voter**, I want to view my complete voting history (including my SHA-256 audit receipt tokens) and inspect official per-position results (winners, vote counts, percentages, and tie indicators) once published.
- **Independent Test:** Fetch `GET /api/votes/history` and verify each past election displays `electionTitle`, `participatedAt`, `auditReceiptToken`, and `resultsPublished`. Fetch published results for a completed election and verify 5 separate position groups with accurate sums and winner declarations derived solely from `ballots`.

### `US-005` (P2) — Notifications System & Automatic Lifecycle Alerts
As a **Student Voter**, I want to receive persistent notifications when my vote is recorded, when official election results are published, and when administrators send campus announcements, and be able to mark individual or all notifications as read.
- **Independent Test:** Cast a vote and assert a `vote_confirmation` notification is auto-created for the voter. Publish election results as admin and assert `results_published` notifications are created for eligible voters. Send an admin broadcast and verify unread badge count decrements upon `PATCH /api/notifications/:id/read` and reaches `0` upon `PATCH /api/notifications/read-all`.

### `US-006` (P2) — Complete Election Lifecycle & Admin Operations Panel
As an **Admin**, I want to manage students, voters, elections (create, edit, activate with 5-position readiness validation, close, publish results), candidates, announcements, and turnout reports (with CSV export) from a unified dashboard.
- **Independent Test:** Walk an election end-to-end: `draft` -> attempt activation with `<2` candidates in a position (assert `400`) -> populate all 5 positions with `>=2` candidates -> activate (`active`) -> collect votes -> close (`completed`) -> publish results (`resultsPublished: true`) -> verify `/api/reports` accurately distinguishes `totalVotersParticipated` vs `totalBallotsCast`.

### `US-007` (P2) — VoteGuard Institutional Frontend UI
As a **Voter or Admin**, I want a clean, high-trust institutional interface adhering strictly to `DESIGN.md` (VoteGuard Design System: fixed collapsible sidebar, 64px top bar with TLS badge, tabular-nums tallies, ballot confirmation modal, sealed-results shield state, and audit token receipt card) across desktop and mobile viewports.
- **Independent Test:** Build frontend (`npm run build` with zero TypeScript errors), verify responsive desktop (`1440px`) and mobile (`375px`) layouts across login, voter ballot flow, sealed vs published results, voting history, notifications, and admin tables with WCAG AA contrast (`>= 4.5:1`).

### `US-008` (P1) — High-Concurrency Production Readiness & Idempotent Demo Seeder
As a **Platform Operator**, I want the system to handle 50+ concurrent voters without errors or double votes, degrade gracefully if Redis is unavailable, expose `/health`, run cleanly via Docker Compose locally and Vercel + Supabase + Upstash in production, and seed realistic demo data without ever resetting or duplicating `voting_db`.
- **Independent Test:** Run `seed-demo.ts` twice in succession and verify zero duplicate users, elections, candidates, ballots, or notifications and zero dropped existing rows. Run a 50+ concurrent voter load test and verify 100% integrity (no duplicate participations, exact ballot count = `5 * participations`, no 5xx pool crashes).

---

## 4. Functional Requirements & Acceptance Criteria

### Candidate Management (`US-001`)
- **`REQ-001` Five-Position Candidate CRUD:** System MUST support Create, Read (by election and by candidate ID), Update, and Delete for candidates assigned to one of the 5 positions (`President`, `Vice President`, `General Secretary`, `Media Cameraman`, `Graphic Designer`), enforcing 2–3 candidates per position before activation and locking mutations once an election is `active` or `completed`.
  - `AC-REQ001-1`: **Given** an election in `draft` or `scheduled` status with 3 candidates in `President`, **When** Admin posts a 4th `President` candidate, **Then** API returns `400 Bad Request` stating the position already has 3 candidates.
  - `AC-REQ001-2`: **Given** an election in `active` status, **When** Admin attempts `POST`, `PATCH`, or `DELETE` on its candidates, **Then** API returns `400 Bad Request` blocking edits after polls open.
  - `AC-REQ001-3`: **Given** a valid `candidateId`, **When** an authenticated user calls `GET /api/candidates/:id`, **Then** API returns `200 OK` with the candidate's full profile (`id`, `fullName`, `position`, `manifesto`, `imageUrl`, `electionId`).
- **`REQ-002` Candidate Photo Support (Upload + External HTTPS URL):** System MUST support candidate portraits via both multipart image upload (`/uploads/candidates/...`, PNG/JPG/WEBP <= 2MB) AND validated external `https://` image URLs (e.g., Supabase Storage or SVG avatar URLs) during `draft`/`scheduled` states.
  - `AC-REQ002-1`: **Given** a `draft` or `scheduled` candidate, **When** Admin calls `PATCH /api/candidates/:candidateId/image` with multipart `image` or JSON `{ "imageUrl": "https://..." }`, **Then** `imageUrl` is persisted, cache is invalidated, and `200 OK` is returned.
  - `AC-REQ002-2`: **Given** a non-HTTPS or `javascript:` URL in `imageUrl`, **When** submitted, **Then** API rejects it with `400 Bad Request`.

### Election Lifecycle & Access Control (`US-003`, `US-006`)
- **`REQ-003` Unified Election Activation Readiness:** `PATCH /api/elections/:id/activate` MUST verify that the election is `draft` or `scheduled`, current time is not past `endDate`, AND all 5 positions have at least `2` candidates before transitioning to `active`.
  - `AC-REQ003-1`: **Given** a `draft` election with only 1 candidate in `Graphic Designer`, **When** Admin activates it, **Then** API returns `400 Bad Request` naming the under-populated position.
  - `AC-REQ003-2`: **Given** a `draft` election with `>=2` candidates in all 5 positions and valid schedule, **When** Admin activates it, **Then** status becomes `active`, `resultsPublished` remains `false`, and election caches are invalidated.
- **`REQ-004` Election Closure & Explicit Result Publication:** System MUST provide `PATCH /api/elections/:id/close` (transitions `active` -> `completed`, keeping `resultsPublished = false` for audit review) and `PATCH /api/elections/:id/publish-results` (requires `completed` status, sets `resultsPublished = true` and `resultsPublishedAt = NOW()`, invalidates caches, and dispatches `results_published` notifications).
  - `AC-REQ004-1`: **Given** an `active` election, **When** Admin calls `PATCH /api/elections/:id/publish-results` directly without closing it first, **Then** API returns `400 Bad Request` ("Election must be completed before publishing results").
  - `AC-REQ004-2`: **Given** a `completed` election with `resultsPublished = false`, **When** Admin calls `PATCH /api/elections/:id/publish-results`, **Then** API returns `200 OK` with `resultsPublished: true`, `resultsPublishedAt` ISO timestamp, and triggers notifications to eligible active voters.

### 5-Position Voting & Auditability (`US-002`, `US-004`)
- **`REQ-005` Atomic 5-Position Anonymous Voting:** `POST /api/votes` MUST validate active student status, class/section eligibility, election `active` status + time window, exactly 5 unique positions, and candidate-to-election/position ownership inside a single PostgreSQL transaction, writing 1 `vote_participations` row and 5 anonymous `ballots` rows (zero `voterId` on `ballots`).
  - `AC-REQ005-1`: **Given** an eligible voter submitting 5 valid selections, **When** `POST /api/votes` succeeds, **Then** `vote_participations` increases by 1, `ballots` increases by 5, and `ballots` contains zero voter identifiers.
  - `AC-REQ005-2`: **Given** a student from `BSCS Section B`, **When** they submit a ballot for a `BSCS Section A` election, **Then** API returns `403 Forbidden` (or `400` eligibility denial) and records zero rows.
- **`REQ-006` SHA-256 Audit Receipt Token:** Upon ballot submission, the backend MUST generate a cryptographic SHA-256 `auditReceiptToken` derived from `(participationId, electionId, participatedAt, RECEIPT_SECRET/JWT_SECRET)` (strictly excluding `candidateId` to protect secrecy), persist it in `vote_participations.receiptHash`, and return it in both `POST /api/votes` and `GET /api/votes/history`.
  - `AC-REQ006-1`: **Given** a successful vote cast, **When** the voter inspects the `POST /api/votes` response and subsequent `GET /api/votes/history`, **Then** both return the identical 64-hex-character `auditReceiptToken` (plus short display code `VG-XXXXXXXX`).
- **`REQ-007` Two-Layer Concurrency & Double-Vote Prevention:** `POST /api/votes` MUST acquire a short-lived Redis lock (`SET vote:lock:{electionId}:{voterId} <nonce> NX PX 10000`, or in-memory mutex fallback when Redis is unavailable) prior to executing the PostgreSQL transaction guarded by `UNIQUE (voterId, electionId)`.
  - `AC-REQ007-1`: **Given** 2 simultaneous `POST /api/votes` requests from the same voter for the same election, **When** executed concurrently, **Then** exactly 1 returns `201 Created` and the other returns `409 Conflict` ("You have already voted in this election" or "Vote submission already in progress").

### Result Masking & Per-Position Tallying (`US-003`, `US-004`)
- **`REQ-008` Strict Result Masking for Unpublished/Active Elections:** For `voter` role requests to `GET /api/results/:electionId` (and legacy `/api/results/election/:electionId/published`), whenever `election.resultsPublished === false` OR `election.status !== "completed"`, the API MUST return `200 OK` with `masked: true`, `resultsPublished: false`, `turnout` metrics (`eligibleVoters`, `totalVotersParticipated`, `turnoutPercentage`), and MUST OMIT/NULLIFY all per-candidate vote counts, candidate percentages, and winners.
  - `AC-REQ008-1`: **Given** an `active` election with 25 cast ballots, **When** a `voter` requests `GET /api/results/:electionId`, **Then** response contains `masked: true`, `turnout.totalVotersParticipated: 5`, `turnout.turnoutPercentage`, and `positions: []` (zero candidate vote counts anywhere in the JSON body).
  - `AC-REQ008-2`: **Given** a `completed` election with `resultsPublished = false`, **When** an `admin` requests `GET /api/results/:electionId`, **Then** response includes `masked: false`, `resultsPublished: false`, `previewOnly: true`, and full per-position tallies so the admin can audit before publishing.
- **`REQ-009` Per-Position Results Breakdown:** When unmasked (published for voters, or audited by admin), results MUST group candidates into the 5 canonical positions, computing `totalPositionVotes`, per-candidate `totalVotes`, `percentage` (within that position, summing to ~100%), `winners[]`, and `resultStatus` (`winner_declared` | `tie` | `no_votes`) strictly via SQL `COUNT` aggregation on `ballots`.
  - `AC-REQ009-1`: **Given** a completed, published election where 10 voters voted, **When** `GET /api/results/:electionId` is called, **Then** each of the 5 positions has `totalPositionVotes === 10` and independent winner/tie determination.

### Notifications System (`US-005`)
- **`REQ-010` Formal Notifications Table & Migration:** System MUST define a `Notification` TypeORM entity and idempotent PostgreSQL migration creating `notifications` with foreign key to `users(id)` (`ON DELETE CASCADE`) and composite index `(user_id, is_read, created_at DESC)`.
  - `AC-REQ010-1`: **Given** a fresh PostgreSQL database, **When** TypeORM migrations run, **Then** the `notifications` table and index exist without manual SQL scripts.
- **`REQ-011` Automated & Broadcast Notifications:** System MUST auto-insert a `vote_confirmation` notification (containing the short audit receipt code) when a voter submits a ballot, auto-insert `results_published` notifications to all eligible active voters when an election's results are published, and support admin `POST /api/notifications/broadcast` (optional `targetClass`/`targetSection` filtering).
  - `AC-REQ011-1`: **Given** a voter who just voted, **When** they fetch `GET /api/notifications`, **Then** a new unread `vote_confirmation` notification appears with `unreadCount >= 1`.

### Admin Reporting & Operations (`US-006`)
- **`REQ-012` Accurate Admin Turnout Reports:** `GET /api/reports` MUST report both `totalVotersParticipated` (distinct `vote_participations`) and `totalBallotsCast` (`ballots` count), per-election `eligibleVoters` and `turnoutPercentage`, `resultsPublished` flag, and class/section student distributions.
  - `AC-REQ012-1`: **Given** 4 voters who each cast 5 position ballots in an election of 10 eligible students, **When** Admin calls `GET /api/reports`, **Then** that election shows `totalVotersParticipated: 4`, `totalBallotsCast: 20`, and `turnoutPercentage: 40`.

### Frontend UI, Health & Idempotent Seeding (`US-007`, `US-008`)
- **`REQ-013` VoteGuard Design System Compliance:** Frontend MUST implement all tokens, layout shell (`260px` collapsible sidebar + `64px` top header with TLS badge), VoteGuard Ballot Confirmation flow, Sealed Results Shield card, Audit Trail Token receipt card, and Admin Data Tables defined in `DESIGN.md`, configured via `VITE_API_BASE_URL`.
  - `AC-REQ013-1`: **Given** `VITE_API_BASE_URL` is set in Vercel env vars, **When** frontend is built (`npm run build`), **Then** all API requests route to `VITE_API_BASE_URL` and no hardcoded `http://localhost:5000` URL leaks in production builds.
- **`REQ-014` Health Check Endpoint:** `GET /health` MUST return `200 OK` when PostgreSQL is reachable (reporting DB latency and Redis status `connected` | `fallback-memory`) and `503 Service Unavailable` if PostgreSQL connectivity fails.
  - `AC-REQ014-1`: **Given** Redis is stopped while PostgreSQL is healthy, **When** `GET /health` is called, **Then** it returns `200 OK` with `database: "up"` and `cache: "fallback-memory"`.
- **`REQ-015` Non-Destructive Idempotent Demo Seeder:** `backend/src/scripts/seed-demo.ts` MUST NEVER drop, truncate, or delete existing records in `voting_db`. It MUST use natural-key lookups (`email`, `rollNumber`, `election.title`, `(electionId, fullName, position)`, `(voterId, electionId)`) to idempotently ensure:
  - 4 demo elections (covering `completed + published`, `completed + sealed`, `active + sealed`, and `scheduled/draft`),
  - 12+ named candidates across all 5 positions (including Ahmed Raza, Hassan Ali, Usman Khalid, Abdullah, Hamza Tariq, Bilal Ahmed, Saad, plus additional nominees to satisfy `>=2` per position in active/completed elections),
  - Demo approved student accounts across classes/sections + demo admin account,
  - Sample campus announcements,
  - Real `vote_participations` + real `ballots` for demo elections so all published/masked results and turnout metrics are computed strictly from real ballot rows (never hardcoded or fabricated).
  - `AC-REQ015-1`: **Given** `seed-demo.ts` is executed twice back-to-back on an already populated database, **When** row counts are inspected after run 1 and run 2, **Then** zero pre-existing user rows are lost and row counts after run 2 equal row counts after run 1.

---

## 5. Non-Functional Requirements (`NFR-001` – `NFR-008`)

| ID | Category | Target / Constraint |
|---|---|---|
| `NFR-001` | **Concurrency** | Sustain 50+ simultaneous voter ballot submissions with `0` 5xx errors, `0` duplicate `vote_participations`, and `ballots === 5 * vote_participations`. |
| `NFR-002` | **Latency** | Cached read endpoints (`GET /api/elections`, `GET /api/candidates/election/:id`, `GET /api/results/:id`) respond in `< 100ms` p95 on warm cache; `POST /api/votes` `< 500ms` p95 under 50 concurrent voters. |
| `NFR-003` | **Resilience** | Redis outage or unset `REDIS_URL` MUST NOT crash the server or fail reads/writes; service degrades transparently to in-memory cache/lock/rate-limit fallback. |
| `NFR-004` | **Database Pooling** | `pg` pool configured with `max: 25`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 5000`, configurable SSL (`DB_SSL`), compatible with Supabase Supavisor Transaction Pooler (`port 6543`). |
| `NFR-005` | **Security** | Strict CORS allowlist via `CORS_ORIGINS` (no wildcard `*` in production), `helmet` security headers, bcrypt password hashing, JWT (`1d`), Zod input validation on all write endpoints, and Redis-backed rate limiting on auth & voting endpoints. |
| `NFR-006` | **Ballot Anonymity** | `ballots` table MUST NEVER store `voterId`, `rollNumber`, IP address, or `receiptHash`. |
| `NFR-007` | **Accessibility** | Frontend satisfies WCAG 2.1 AA (`>= 4.5:1` contrast), keyboard-navigable ballot selection, `tabular-nums` for all numeric tallies, and explicit loading/empty/error states. |
| `NFR-008` | **Portability** | Backend builds cleanly with `tsc`, runs as a long-lived Node server (`dist/server.js`) AND Vercel Serverless handler (`api/index.ts`), with `docker-compose.yml` (PostgreSQL 16 + Redis 7) for local verification. |

---

## 6. Ideal State Criteria (`ISC-1` – `ISC-10`)

| ID | Criterion | Verification Signal |
|---|---|---|
| `ISC-1` | **Zero-Leak Result Masking** | Voter calls to `GET /api/results/:electionId` while `active` or `resultsPublished=false` return `masked: true` with turnout % only and zero candidate counts; after admin publishes, full 5-position breakdown appears. |
| `ISC-2` | **5-Position Atomic Voting & Secrecy** | `POST /api/votes` writes 1 `vote_participations` row + 5 anonymous `ballots` rows in one DB transaction and returns a 64-char SHA-256 `auditReceiptToken` persisted in voting history. |
| `ISC-3` | **50+ Concurrent Voter Resilience** | Load test with 50+ concurrent unique voters + duplicate-click race produces 0 server errors, 0 double votes, and exact `5x` ballot parity. |
| `ISC-4` | **Graceful Redis Degradation** | With `REDIS_URL` unset or unreachable, `/health` reports `database: "up", cache: "fallback-memory"`, and all auth/vote/result flows succeed. |
| `ISC-5` | **Schema & Migration Completeness** | Running TypeORM migrations on a fresh PostgreSQL 16 / Supabase DB cleanly creates all tables (`users`, `elections`, `candidates`, `vote_participations`, `ballots`, `notifications`), columns (`resultsPublished`, `receiptHash`), and composite indexes. |
| `ISC-6` | **Automated & Broadcast Notifications** | Vote cast auto-notifies voter; result publish auto-notifies eligible voters; admin broadcast delivers announcements; read/read-all updates unread count accurately. |
| `ISC-7` | **Complete Candidate & Admin Operations** | Admin can manage students, elections (create/edit/activate/close/publish), candidates (CRUD + file upload or HTTPS photo URL), announcements, and accurate turnout reports + CSV export. |
| `ISC-8` | **Non-Destructive Idempotent Seeder** | `seed-demo.ts` runs repeatedly without resetting `voting_db` or duplicating records, seeding 4 elections, 12+ named candidates, students, announcements, and real-ballot results. |
| `ISC-9` | **VoteGuard Design System & Build Quality** | Frontend matches `DESIGN.md` across desktop/mobile, uses `VITE_API_BASE_URL`, and passes `npm run build` + `backend` `npm run build` with zero TypeScript errors. |
| `ISC-10` | **Cloud Deployment Ready** | `frontend/vercel.json`, `backend/api/index.ts`, `docker-compose.yml`, `.env.example` templates, and strict `CORS_ORIGINS` + `DB_SSL` configuration are verified and documented. |
