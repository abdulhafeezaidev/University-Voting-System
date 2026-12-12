# VoteGuard — University Voting Management System

A scalable, civic-tech University Voting Management System built with **React 19 + TypeScript + Vite**, **Express 5 + TypeORM**, **PostgreSQL (Supabase)**, and **Redis (Upstash)**.

## Key Features
- **5-Position Voting:** Separate ballot selection for *President*, *Vice President*, *General Secretary*, *Media Cameraman*, and *Graphic Designer* — one ballot per eligible student per election.
- **Secret-Ballot Anonymity & Audit Trail Token:** `vote_participations` and anonymous `ballots` are stored separately; voters receive a verifiable SHA-256 `VG-XXXXXXXX` receipt token.
- **Sealed / Masked Results:** While an election is active or pending audit (`resultsPublished = false`), voters see turnout statistics only — candidate tallies and winners remain cryptographically sealed until an Admin publishes official results.
- **50+ Concurrent Users Ready:** Tuned PostgreSQL pool (`max: 25`) for Supabase Supavisor (port `6543`), Redis cache-aside with instant invalidation, atomic `SET NX PX` vote lock + PostgreSQL `UNIQUE (voterId, electionId)` transaction guard, and rate limiting.
- **VoteGuard Design System:** WCAG 2.1 AA civic-tech UI with fixed 260px navigation, TLS 1.3 status header, tabular figures, and responsive mobile drawer (`DESIGN.md`).
- **Idempotent Demo Seeder:** Populates 4 demo elections, 12 candidates across 5 positions, demo students, announcements, and real ballots without resetting or duplicating existing records.

---

## Cloud Deployment Guide (Vercel + Supabase + Upstash)

### 1. Database — Supabase (PostgreSQL)
1. Create a free project on [Supabase](https://supabase.com).
2. Go to **Project Settings → Database → Connection String → Transaction Pooler** (port **`6543`**).
3. Copy the URI and use it as `DATABASE_URL` (with `DB_SSL=true`).
4. Run migrations and the idempotent demo seeder once from your machine:
   ```bash
   cd backend
   npm ci
   # Set DATABASE_URL in backend/.env first
   npm run migration:run
   npm run seed:demo
   ```

### 2. Cache — Upstash Redis (Recommended, Free Tier)
1. Create a Redis database on [Upstash](https://upstash.com).
2. Copy the **`rediss://...`** TLS URL and set it as `REDIS_URL`. *(If omitted, the backend gracefully falls back to in-memory caching.)*

### 3. Backend API — Vercel Serverless (or Render / Railway)
1. Import `abdulhafeezaidev/University-Voting-System` in Vercel with **Root Directory = `backend`** (uses `backend/vercel.json` and `backend/api/index.ts`), or deploy `backend/` as a Node Web Service on Render/Railway (`npm run build` → `npm start`).
2. Set Environment Variables (see `backend/.env.example`):
   - `DATABASE_URL` (Supabase Transaction Pooler port `6543`)
   - `DB_SSL=true`
   - `REDIS_URL` (Upstash `rediss://...`)
   - `JWT_SECRET` (strong 32+ char random string)
   - `CORS_ORIGINS=https://your-frontend.vercel.app`
3. Verify `GET https://your-backend-url/health` returns `"status": "ok"`.

### 4. Frontend — Vercel
1. Import `abdulhafeezaidev/University-Voting-System` in Vercel with **Root Directory = `frontend`** (uses `frontend/vercel.json` for SPA routing and security headers).
2. Set Environment Variable:
   - `VITE_API_BASE_URL=https://your-backend-url/api`
3. Deploy — HTTPS is provisioned automatically by Vercel.

---

## Local Development (Optional)
```bash
docker compose up -d
cp backend/.env.example backend/.env
npm --prefix backend run migration:run
npm --prefix backend run seed:demo
npm --prefix backend run dev
npm --prefix frontend run dev
```

## Verification
```bash
npm --prefix backend run build && npm --prefix backend test
npm --prefix frontend run lint && npm --prefix frontend run build
```
