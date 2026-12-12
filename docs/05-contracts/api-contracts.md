# REST API Contracts: VoteGuard — University Voting Management System

- **Base URL (Local):** `http://localhost:5000`
- **Base URL (Production):** Configured via `VITE_API_BASE_URL` (e.g., `https://api.voteguard.edu/api`)
- **Auth Header:** `Authorization: Bearer <JWT>` (1-day expiry; payload `{ userId: uuid, role: "admin" | "voter" }`)
- **Content-Type:** `application/json` (except multipart image upload `multipart/form-data`)

---

## 1. Standard Envelopes & Shared Constants

### Canonical 5 Candidate Positions
```json
[
  "President",
  "Vice President",
  "General Secretary",
  "Media Cameraman",
  "Graphic Designer"
]
```

### Standard Success Envelope
```json
{
  "success": true,
  "message": "Optional human-readable confirmation",
  "data": {}
}
```

### Standard Error Envelope
```json
{
  "success": false,
  "code": "ERROR_CODE_OPTIONAL",
  "message": "Human-readable error description",
  "errors": {}
}
```

| HTTP Status | Meaning |
|---|---|
| `400` | Validation failed (Zod) or business-rule precondition violated |
| `401` | Missing, expired, or invalid Bearer JWT |
| `403` | Authenticated role lacks permission or class/section ineligible |
| `404` | Entity not found (or outside voter's class/section scope) |
| `409` | Conflict — duplicate roll number/email, already voted, or vote lock in progress |
| `429` | Rate limit exceeded |
| `503` | Database unavailable / pool saturation |

---

## 2. System & Health Endpoints

### `GET /health` (Public)
Reports live PostgreSQL health, latency, and Redis cache mode (`connected` vs `fallback-memory`).
- **Response `200 OK` (DB healthy):**
```json
{
  "success": true,
  "status": "ok",
  "timestamp": "2026-12-12T11:30:00.000Z",
  "uptimeSeconds": 142,
  "services": {
    "database": {
      "status": "up",
      "latencyMs": 4
    },
    "cache": {
      "status": "connected",
      "mode": "redis"
    }
  }
}
```
*(When Redis is unavailable or `REDIS_URL` is unset, `cache` reports `{ "status": "degraded", "mode": "fallback-memory" }` and overall HTTP status remains `200 OK`.)*
- **Response `503 Service Unavailable` (DB unreachable):**
```json
{
  "success": false,
  "status": "unhealthy",
  "timestamp": "2026-12-12T11:30:00.000Z",
  "services": {
    "database": { "status": "down", "error": "Connection timeout" },
    "cache": { "status": "degraded", "mode": "fallback-memory" }
  }
}
```

### `GET /ping` (Public)
Lightweight liveness probe returning `200 OK` `{ "success": true, "message": "University Voting System API is running!", "status": "OK" }`.

---

## 3. Authentication (`/api/auth`)

*Rate Limit: 20 failed attempts / 15 min per IP (Redis-backed with memory fallback).*

### `POST /api/auth/login` (Admin Login)
- **Request:** `{ "email": "admin@university.edu", "password": "string (min 6)" }`
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "uuid",
      "fullName": "Election Commissioner",
      "email": "admin@university.edu",
      "role": "admin",
      "rollNumber": null,
      "className": null,
      "section": null
    },
    "token": "<jwt>"
  }
}
```

### `POST /api/auth/student-login` (Approved Student Login)
- **Request:** `{ "rollNumber": "BSCS-2023-001", "accessCode": "string (min 6)" }`
- **Response `200 OK`:** Same envelope with `user.role: "voter"`, `rollNumber`, `className`, `section`, and `token`.

### `GET /api/auth/me` (Authenticated: `admin` | `voter`)
- **Response `200 OK`:** `{ "success": true, "data": { "id", "fullName", "email", "role", "rollNumber", "className", "section" } }`.

---

## 4. Elections (`/api/elections`)

*All endpoints require `Authorization: Bearer <JWT>`.*

### Election Object Shape
```json
{
  "id": "uuid",
  "title": "Fall 2026 Student Council General Election",
  "description": "Campus-wide 5-position executive council election.",
  "startDate": "2026-12-01T08:00:00.000Z",
  "endDate": "2026-12-20T18:00:00.000Z",
  "status": "draft | scheduled | active | completed",
  "targetClass": "BSCS | null",
  "targetSection": "A | null",
  "resultsPublished": false,
  "resultsPublishedAt": null,
  "createdAt": "2026-12-01T07:00:00.000Z",
  "updatedAt": "2026-12-01T07:00:00.000Z"
}
```

### `GET /api/elections` (`admin` | `voter`)
- Admin receives all elections; voter receives only campus-wide (`targetClass IS NULL`) or matching `(className, section)` elections. Cached via Redis (`30s`).
- **Response `200 OK`:** `{ "success": true, "data": Election[] }`.

### `GET /api/elections/:id` (`admin` | `voter`)
- Returns single election (`404` if not found or voter ineligible).

### `POST /api/elections` (`admin`)
- **Request (Zod):**
```json
{
  "title": "string (3..150)",
  "description": "string (<=2000) | null (optional)",
  "startDate": "ISO-8601 datetime",
  "endDate": "ISO-8601 datetime (> startDate)",
  "targetClass": "string | null (optional)",
  "targetSection": "string | null (optional)"
}
```
- **Response `201 Created`:** `{ "success": true, "message": "Election created successfully", "data": Election }`.

### `PATCH /api/elections/:id` (`admin`)
- Allowed for `draft`, `scheduled`, or `active` elections. Invalidates election caches.
- **Response `200 OK`:** `{ "success": true, "message": "Election updated successfully", "data": Election }`.

### `DELETE /api/elections/:id` (`admin`)
- Allowed ONLY for `draft` elections. Invalidates election caches.
- **Response `200 OK`:** `{ "success": true, "message": "Election deleted successfully" }`.

### `PATCH /api/elections/:id/activate` (`admin`)
- **Preconditions:** Election is `draft` or `scheduled`, `now <= endDate`, AND all 5 canonical positions have `>= 2` candidates.
- **Effect:** Sets `status = "active"`, `resultsPublished = false`, invalidates caches.
- **Response `200 OK`:** `{ "success": true, "message": "Election activated successfully", "data": Election }`.
- **Response `400 Bad Request`:** `{ "success": false, "message": "Graphic Designer needs at least 2 candidates (currently 1)" }`.

### `PATCH /api/elections/:id/close` (`admin`)
- **Preconditions:** Election `status === "active"`.
- **Effect:** Sets `status = "completed"`, keeps `resultsPublished = false` (Pending Audit / Sealed state), invalidates election & results caches.
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Election closed. Results remain sealed pending audit and publication.",
  "data": {
    "id": "uuid",
    "status": "completed",
    "resultsPublished": false,
    "resultsPublishedAt": null
  }
}
```

### `PATCH /api/elections/:id/publish-results` (`admin`)
- **Preconditions:** Election `status === "completed"`. (Idempotent if already published, returning `200 OK` without duplicate notifications.)
- **Effect:** Sets `resultsPublished = true`, `resultsPublishedAt = NOW()`, invalidates `results:{id}:*` and `elections:*` caches, and auto-inserts `results_published` notifications for all eligible active voters.
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Election results published successfully",
  "data": {
    "election": {
      "id": "uuid",
      "title": "Fall 2026 Student Council General Election",
      "status": "completed",
      "resultsPublished": true,
      "resultsPublishedAt": "2026-12-20T19:00:00.000Z"
    },
    "notificationsSent": 42
  }
}
```
- **Response `400 Bad Request`:** `{ "success": false, "message": "Election must be completed before publishing results" }`.

---

## 5. Candidates (`/api/candidates`)

*All endpoints require `Authorization: Bearer <JWT>`.*

### `GET /api/candidates/election/:electionId` (`admin` | `voter`)
- Returns all candidates for an election sorted in canonical 5-position order (`President` -> `Graphic Designer`). Cached (`60s`).
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "fullName": "Ahmed Raza",
      "position": "President",
      "manifesto": "Transparent student council budgets and 24/7 library access.",
      "electionId": "uuid",
      "imageUrl": "https://api.dicebear.com/9.x/initials/svg?seed=Ahmed+Raza",
      "createdAt": "2026-12-01T08:00:00.000Z"
    }
  ]
}
```

### `GET /api/candidates/:id` (`admin` | `voter`)
- Returns single candidate profile (used by `CandidateDetails.tsx`).
- **Response `200 OK`:** `{ "success": true, "data": Candidate }`, or `404 Not Found`.

### `POST /api/candidates/election/:electionId` (`admin`)
- **Preconditions:** Election `status` is `draft` or `scheduled`; target `position` has `< 3` candidates.
- **Request (Zod):**
```json
{
  "fullName": "Ahmed Raza",
  "position": "President",
  "manifesto": "Optional manifesto (<= 5000 chars)",
  "imageUrl": "https://... (optional HTTPS URL)"
}
```
- **Response `201 Created`:** `{ "success": true, "message": "Candidate added successfully", "data": Candidate }`.

### `PATCH /api/candidates/:id` (`admin`)
- **Preconditions:** Election is `draft` or `scheduled`; if changing `position`, new position has `< 3` candidates.
- **Request (Zod):** Partial `{ fullName?, position?, manifesto?, imageUrl? }`.
- **Response `200 OK`:** `{ "success": true, "message": "Candidate updated successfully", "data": Candidate }`.

### `DELETE /api/candidates/:id` (`admin`)
- **Preconditions:** Election is `draft` or `scheduled`.
- **Response `200 OK`:** `{ "success": true, "message": "Candidate removed successfully" }`.

### `PATCH /api/candidates/:candidateId/image` (`admin`)
- **Preconditions:** Election is `draft` or `scheduled`.
- **Request Option A (`multipart/form-data`):** Field `image` (`image/jpeg`, `image/png`, `image/webp`, max `2MB`).
- **Request Option B (`application/json`):** `{ "imageUrl": "https://..." }` (strictly `https://` protocol).
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Candidate image updated successfully",
  "data": {
    "candidateId": "uuid",
    "imageUrl": "https://..."
  }
}
```

---

## 6. Voting & Audit Receipts (`/api/votes`)

*Requires `Authorization: Bearer <JWT>` + `role === "voter"`. Rate Limit: 15 req / 5 min per user/IP.*

### `POST /api/votes` (`voter`)
- **Request (Zod):**
```json
{
  "electionId": "uuid",
  "selections": [
    { "position": "President", "candidateId": "uuid-1" },
    { "position": "Vice President", "candidateId": "uuid-2" },
    { "position": "General Secretary", "candidateId": "uuid-3" },
    { "position": "Media Cameraman", "candidateId": "uuid-4" },
    { "position": "Graphic Designer", "candidateId": "uuid-5" }
  ]
}
```
- **Response `201 Created`:**
```json
{
  "success": true,
  "message": "Your votes were submitted successfully",
  "data": {
    "receiptId": "uuid-of-vote-participation",
    "auditReceiptToken": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    "auditReceiptShort": "VG-9F86D081",
    "electionId": "uuid",
    "positionsCount": 5,
    "submittedAt": "2026-12-12T11:45:00.000Z"
  }
}
```
- **Error Responses:**
  - `400 Bad Request`: Missing positions, invalid candidate ownership, election not active/outside date window.
  - `403 Forbidden`: Student not eligible for election's `targetClass` / `targetSection`.
  - `409 Conflict`: `{ "success": false, "code": "ALREADY_VOTED", "message": "You have already voted in this election" }` (or `VOTE_IN_PROGRESS` on concurrent lock hit).

### `GET /api/votes/history` (`voter`)
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-of-vote-participation",
      "electionId": "uuid",
      "electionTitle": "Fall 2026 Student Council General Election",
      "electionStatus": "completed",
      "resultsPublished": true,
      "status": "Submitted",
      "auditReceiptToken": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
      "auditReceiptShort": "VG-9F86D081",
      "participatedAt": "2026-12-12T11:45:00.000Z"
    }
  ]
}
```

---

## 7. Results & Masking Contract (`/api/results`)

*All endpoints require `Authorization: Bearer <JWT>`.*

### Canonical Endpoint: `GET /api/results/:electionId` (`admin` | `voter`)
- **Legacy Aliases (maintained for backward compatibility):**
  - `GET /api/results/election/:electionId` (`admin` only -> full unmasked audit view)
  - `GET /api/results/election/:electionId/published` (`voter` -> delegates to identical masked-or-published logic as `GET /api/results/:electionId`)

#### Case A — Masked / Sealed Response (Voter when `status !== "completed"` OR `resultsPublished === false`)
- **HTTP `200 OK`** (ZERO candidate vote counts, ZERO percentages, ZERO winners leaked):
```json
{
  "success": true,
  "message": "Election results are sealed until officially published by the Election Commission.",
  "data": {
    "masked": true,
    "resultsPublished": false,
    "resultsPublishedAt": null,
    "sealReason": "active_voting | pending_audit",
    "election": {
      "id": "uuid",
      "title": "Fall 2026 Student Council General Election",
      "description": "Campus-wide 5-position executive council election.",
      "status": "active",
      "targetClass": null,
      "targetSection": null,
      "startDate": "2026-12-01T08:00:00.000Z",
      "endDate": "2026-12-20T18:00:00.000Z",
      "resultsPublished": false,
      "resultsPublishedAt": null
    },
    "turnout": {
      "eligibleVoters": 120,
      "totalVotersParticipated": 78,
      "turnoutPercentage": 65.0
    },
    "totalCandidates": 12,
    "positions": []
  }
}
```

#### Case B — Unmasked / Published Response (Voter when `status === "completed" && resultsPublished === true`, OR Admin at any time)
- **HTTP `200 OK`** (Per-position winner breakdown computed strictly from `ballots`):
```json
{
  "success": true,
  "message": "Election results retrieved successfully",
  "data": {
    "masked": false,
    "previewOnly": false,
    "resultsPublished": true,
    "resultsPublishedAt": "2026-12-20T19:00:00.000Z",
    "election": {
      "id": "uuid",
      "title": "Fall 2026 Student Council General Election",
      "description": "Campus-wide 5-position executive council election.",
      "status": "completed",
      "targetClass": null,
      "targetSection": null,
      "startDate": "2026-12-01T08:00:00.000Z",
      "endDate": "2026-12-20T18:00:00.000Z",
      "resultsPublished": true,
      "resultsPublishedAt": "2026-12-20T19:00:00.000Z"
    },
    "turnout": {
      "eligibleVoters": 120,
      "totalVotersParticipated": 96,
      "turnoutPercentage": 80.0
    },
    "totalCandidates": 12,
    "totalVotersParticipated": 96,
    "totalBallotsCast": 480,
    "positions": [
      {
        "position": "President",
        "totalVotes": 96,
        "resultStatus": "winner_declared",
        "winners": [
          {
            "candidateId": "uuid-1",
            "candidateName": "Ahmed Raza",
            "imageUrl": "https://...",
            "totalVotes": 58,
            "percentage": 60.42
          }
        ],
        "candidates": [
          {
            "candidateId": "uuid-1",
            "candidateName": "Ahmed Raza",
            "position": "President",
            "manifesto": "...",
            "imageUrl": "https://...",
            "totalVotes": 58,
            "percentage": 60.42,
            "isWinner": true
          },
          {
            "candidateId": "uuid-2",
            "candidateName": "Hassan Ali",
            "position": "President",
            "manifesto": "...",
            "imageUrl": "https://...",
            "totalVotes": 38,
            "percentage": 39.58,
            "isWinner": false
          }
        ]
      }
    ]
  }
}
```
*(Note: When an Admin views a `completed` or `active` election with `resultsPublished === false`, `masked` is `false` and `previewOnly` is `true` so the Admin UI displays a "Pending Official Publication" banner alongside the "Publish Official Results" action.)*

### `GET /api/results` (`admin`)
- Returns an array of Case B result objects across all elections ordered by `createdAt DESC`.

---

## 8. Notifications (`/api/notifications`)

*All endpoints require `Authorization: Bearer <JWT>`.*

### Allowed Notification `type` Values
`"announcement" | "election" | "reminder" | "important" | "vote_confirmation" | "results_published"`

### `GET /api/notifications` (`voter` | `admin`)
- **Response `200 OK`:**
```json
{
  "success": true,
  "data": {
    "unreadCount": 2,
    "notifications": [
      {
        "id": "uuid",
        "title": "Ballot Recorded — Audit Token VG-9F86D081",
        "message": "Your anonymous 5-position ballot for Fall 2026 Student Council General Election was sealed.",
        "type": "vote_confirmation",
        "isRead": false,
        "createdAt": "2026-12-12T11:45:01.000Z"
      }
    ]
  }
}
```

### `PATCH /api/notifications/:id/read` (`voter` | `admin`)
- Marks a single notification belonging to `req.user.userId` as read. Returns `200 OK` or `404 Not Found`.

### `PATCH /api/notifications/read-all` (`voter` | `admin`)
- Marks all unread notifications belonging to `req.user.userId` as read. Returns `200 OK`.

### `POST /api/notifications/broadcast` (`admin`)
- **Request:**
```json
{
  "title": "Voting Closes at 6:00 PM",
  "message": "Please cast your 5-position ballot before polls close today.",
  "type": "announcement | election | reminder | important",
  "targetClass": "BSCS (optional)",
  "targetSection": "A (optional)"
}
```
- **Response `201 Created`:** `{ "success": true, "message": "Announcement sent successfully.", "data": { "sent": 42 } }`.

---

## 9. Admin Roster & Reports (`/api/users`, `/api/reports`)

*All endpoints require `Authorization: Bearer <JWT>` + `role === "admin"`.*

- `GET /api/users/students` — List all student accounts (`role = 'voter'`).
- `POST /api/users/students` — Add approved student `{ fullName, rollNumber, className, section, accessCode }` (`201` / `409`).
- `PATCH /api/users/students/:id` — Edit student profile, reset `accessCode`, or toggle `isActive`.
- `GET /api/users/voters` — Voter roster view.
- `PATCH /api/users/:id/status` — `{ isActive: boolean }` toggle.
- `GET /api/reports` — Returns `{ summary: { totalStudents, approvedVoters, totalElections, totalCandidates, totalVotersParticipated, totalBallotsCast, totalVotes, activeElections, completedElections, upcomingElections, publishedElections }, classWise[], sectionWise[], elections[] }` where each election row includes `eligibleVoters`, `totalVotersParticipated`, `totalBallotsCast`, `turnoutPercentage`, and `resultsPublished`.
