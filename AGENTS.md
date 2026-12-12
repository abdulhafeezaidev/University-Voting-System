# AGENTS.md — VoteGuard University Voting Management System

## Project Overview
- **Repository:** `https://github.com/abdulhafeezaidev/University-Voting-System`
- **Stack:** React 19 + TypeScript + Vite 8 + Redux Toolkit (`frontend/`), Express 5 + TypeScript + TypeORM + PostgreSQL/Supabase + Upstash/ioredis (`backend/`).
- **Design System:** VoteGuard (`DESIGN.md`) — Civic-tech WCAG 2.1 AA palette (`#1E3A8A`, `#2563EB`, `#059669`, `#D97706`, `#DC2626`), Inter + JetBrains Mono (`tabular-nums`), fixed `260px` sidebar + `64px` top header.

## Architecture & Spec Documents
- Requirements (PRD & ISC): `docs/02-requirements/prd.md`
- Design System Contract: `DESIGN.md`
- Architecture, C4 & Failure-Mode Matrix: `docs/04-architecture/architecture.md`
- API Contracts: `docs/05-contracts/api-contracts.md`
- Task Checklist: `docs/07-plan/tasks.md`

## Non-Negotiable Engineering Invariants
1. **Secret-Ballot Anonymity:** Never store `voterId` in `ballots`. Participation is tracked separately in `vote_participations` with a `UNIQUE (voterId, electionId)` constraint and a SHA-256 `receiptHash`.
2. **Result Masking:** Non-admin callers MUST NEVER receive candidate vote counts or percentages while `election.resultsPublished !== true`. Redis cache keys MUST remain isolated (`results:{id}:masked` vs `results:{id}:full`).
3. **50+ User Concurrency:** Voting uses a two-layer guard: Redis `SET NX PX` lock (`backend/src/infra/cache/redis.ts`) + PostgreSQL ACID transaction (`AppDataSource.transaction`) + `pg` pool tuned (`max: DB_POOL_MAX || 25`) for Supabase Supavisor Transaction Pooler (port `6543`).
4. **Zero Fabrication:** Never hardcode election results or mock API responses in `src/**`. Seed scripts (`backend/src/scripts/seed-demo.ts`) are strictly idempotent and never drop/reset `voting_db`.
5. **Strict Security:** Never use wildcard `cors()`. Always configure `CORS_ORIGINS` and `VITE_API_BASE_URL` via environment variables.

## Standard Commands
```bash
# Backend build & tests
npm --prefix backend run build
npm --prefix backend test

# Frontend build & lint
npm --prefix frontend run build
npm --prefix frontend run lint

# Idempotent demo seeding (requires DATABASE_URL)
npm --prefix backend run migration:run
npm --prefix backend run seed:demo
```
