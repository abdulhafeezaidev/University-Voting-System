# DESIGN.md — VoteGuard Design System

Contract for the React frontend. Source: `VotingManagementSystemDesignLanguage.jpeg` ("VOTEGUARD DESIGN SYSTEM — Voting Management System Front-End Design Language & UI Kit"). Hex values, sizes and layout numbers below are taken from that image. Anything marked **(derived)** was added to meet WCAG AA and is not in the image.

**Surface modes:** the Admin console is `Operate` (dense, tabular). The voter ballot flow is `Experience` (touch targets ≥ 44px, clear confirmation). The Results page is `Operate`.

**Principles (from the image):** Accessibility (WCAG 2.1 AA, contrast ≥ 4.5:1) · Security Focus (clear confirmation steps before ballot submission) · State Preservation (fail-safe caching for offline polling stations) · Tabular Precision (tabular numbers for accurate tallying).

---

## 1. Color Tokens

```css
:root {
  /* Primary — Civic & Trust */
  --vg-navy-900:   #1E3A8A; /* navigation, main headers, core identity */
  --vg-blue-600:   #2563EB; /* primary actions, active states, buttons */
  --vg-blue-500:   #3B82F6; /* links, focus rings, selection highlight */
  --vg-blue-50:    #EFF6FF; /* selected row, subtle surface background */

  /* Secondary — Verified & Success */
  --vg-green-600:  #059669; /* verified voter, cast ballot, active polls */
  --vg-green-100:  #D1FAE5; /* success status background */

  /* Alert & Pending — Caution */
  --vg-amber-600:  #D97706; /* pending audit, review required, counting */
  --vg-amber-100:  #FEF3C7; /* pending status background */

  /* Destructive & Emergency */
  --vg-red-600:    #DC2626; /* closed election, disqualified, error state */

  /* Neutrals & Surfaces */
  --vg-slate-900:  #0F172A; /* primary text & titles */
  --vg-slate-600:  #475569; /* body text & sub-labels */
  --vg-slate-400:  #94A3B8; /* placeholders, secondary borders (NEVER body text) */
  --vg-slate-200:  #E2E8F0; /* dividers, card outlines */
  --vg-white:      #FFFFFF; /* cards, form controls, tables */
  --vg-slate-50:   #F8FAFC; /* canvas background */

  /* Image-specified text shades used in the type scale */
  --vg-slate-700:  #334155; /* H3 subtitle / form labels */
  --vg-slate-500:  #64748B; /* caption / metadata */

  /* (derived) AA-safe text-on-tint pairs — see contrast table */
  --vg-green-800:  #065F46; /* text on --vg-green-100 */
  --vg-amber-800:  #92400E; /* text on --vg-amber-100 */
  --vg-red-100:    #FEE2E2; /* closed/error tint */
  --vg-red-800:    #991B1B; /* text on --vg-red-100 */

  /* Semantic aliases — components use ONLY these */
  --bg-canvas:      var(--vg-slate-50);
  --bg-surface:     var(--vg-white);
  --bg-selected:    var(--vg-blue-50);
  --border-default: var(--vg-slate-200);
  --border-strong:  var(--vg-slate-400);
  --text-primary:   var(--vg-slate-900);
  --text-body:      var(--vg-slate-600);
  --text-muted:     var(--vg-slate-500);
  --brand:          var(--vg-navy-900);
  --action:         var(--vg-blue-600);
  --action-hover:   var(--vg-navy-900);
  --focus-ring:     var(--vg-blue-500);
  --success:        var(--vg-green-600);
  --success-bg:     var(--vg-green-100);
  --warning:        var(--vg-amber-600);
  --warning-bg:     var(--vg-amber-100);
  --danger:         var(--vg-red-600);
  --danger-bg:      var(--vg-red-100);
}
```

### Contrast table (WCAG 2.1 AA; text needs ≥ 4.5:1, UI/graphics ≥ 3:1)

| Foreground / Background | Ratio (approx.) | Verdict |
| :--- | :--- | :--- |
| `#0F172A` on `#FFFFFF` / `#F8FAFC` | 17.8 / 17.0 | Pass — primary text |
| `#475569` on `#FFFFFF` / `#F8FAFC` | 7.6 / 7.2 | Pass — body |
| `#64748B` on `#FFFFFF` / `#F8FAFC` | 4.8 / 4.5 | Pass — captions (use on white where possible; do not go smaller than 12px) |
| `#1E3A8A` on `#FFFFFF` | 10.4 | Pass — H2, nav |
| `#FFFFFF` on `#2563EB` | 5.2 | Pass — primary button text |
| `#FFFFFF` on `#1E3A8A` | 10.4 | Pass — nav/header text |
| `#2563EB` on `#FFFFFF` / `#EFF6FF` | 5.2 / 4.8 | Pass — links |
| `#DC2626` on `#FFFFFF` | 4.8 | Pass — error text |
| `#059669` on `#D1FAE5` | 3.2 | **FAIL as text** — use `#065F46` (≈ 6.9) |
| `#D97706` on `#FEF3C7` | 2.9 | **FAIL as text** — use `#92400E` (≈ 6.4) |
| `#DC2626` on `#FEE2E2` | 4.1 | **FAIL as text** — use `#991B1B` (≈ 6.8) |
| `#94A3B8` on `#FFFFFF` | 2.6 | **FAIL as text** — borders/icons/disabled only. Placeholder text must use `#64748B` |
| `#3B82F6` on `#FFFFFF` | 3.7 | Focus rings / non-text only; never for body-size link text (use `#2563EB`) |

Rule: the saturated 600 colors (`#059669`, `#D97706`) are used as **dots, icons, borders and bars**, never as small text on their own tint. Color is never the only signal — every status also carries a text label and an icon/dot.

---

## 2. Typography

```css
:root {
  --font-sans: 'Public Sans', 'Inter', -apple-system, 'Segoe UI', system-ui, sans-serif;
  --font-mono: 'JetBrains Mono', 'SF Mono', ui-monospace, Consolas, monospace;
}
body { font-family: var(--font-sans); font-size: 14px; line-height: 1.5; color: var(--text-body); background: var(--bg-canvas); }
.num, .mono, table td.num, [data-numeric] { font-variant-numeric: tabular-nums; }
```

Font family per image: "Inter / Public Sans (High legibility UI typeface)". Load **Public Sans** (400/500/600/700) as primary with Inter as fallback, plus **JetBrains Mono** (400/500) — via `@fontsource` (self-hosted, no third-party CDN, since this is a privacy-sensitive app). `font-display: swap`.

| Role | Size / Weight | Color | Usage | Extra |
| :--- | :--- | :--- | :--- | :--- |
| Display H1 | 32px / 700 | `#0F172A` | Page title (e.g. "Election Dashboard") | line-height 1.2, letter-spacing -0.01em |
| Section H2 | 22px / 600 | `#1E3A8A` | Component & card titles | line-height 1.3 |
| Subtitle H3 | 16px / 500 | `#334155` | Subsections, form labels | line-height 1.4 |
| Body | 14px / 400 | `#475569` | Base text, voter instructions | line-height 1.5; max measure 70ch for manifestos |
| Caption / Small | 12px / 500 | `#64748B` | Metadata, timestamps, counts | line-height 1.4 |
| Code / Tabular | 13px / 400–500 mono | `#0F172A` | Hash IDs, ballot tokens (`0x4F29...92BC`), SHA-256 audit tokens | `font-variant-numeric: tabular-nums` |
| Big stat | 32px / 700 mono | `#0F172A` | Turnout %, KPI numbers | tabular-nums |

Mobile (< 768px): H1 → 26px, H2 → 20px; body stays 14px (16px for form inputs to prevent iOS zoom).

**Numerics rule:** every vote count, percentage, turnout figure, timestamp and hash is rendered with `font-variant-numeric: tabular-nums` (counts/percentages may use Public Sans tabular figures or `--font-mono`; hashes and tokens ALWAYS `--font-mono`). Right-align numeric table columns. Format counts with thousands separators (`1,482,901`), percentages with one decimal (`74.2%`). Long hashes: truncate in the middle (`0x4F29…92BC`) with a copy button and a full value in a `title`/tooltip and `aria-label`.

---

## 3. Layout Architecture

```
┌──────────────┬──────────────────────────────────────────────────────┐
│ Logo         │ Global Top Header (64px): search | TLS badge | user  │
│ Fixed Left   ├──────────────────────────────────────────────────────┤
│ Navigation   │ Page padding 32px                                    │
│ 260px        │  Breadcrumb · H1 · primary action                    │
│              │  ── 24px ──                                          │
│ Dashboard    │  KPI row (3 stat cards, 12-col grid)                 │
│ Elections    │  ── 24px ──                                          │
│ Voter Registry│ Data table / Ballot / Results                       │
│ Ballot Builder│                                                     │
│ Polling Stns │                                                      │
│ Results & Analytics                                                 │
│ Audit Log    │                                                      │
│ System Settings                                                     │
└──────────────┴──────────────────────────────────────────────────────┘
```

```css
:root {
  --nav-width: 260px;
  --header-height: 64px;
  --page-padding: 32px;
  --section-gap: 24px;
  --grid-columns: 12;
  --grid-gutter: 24px;
  --radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px;
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-5: 24px; --space-6: 32px; --space-7: 48px;
  --shadow-card: 0 1px 2px rgba(15,23,42,.06);
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --dur-fast: 120ms; --dur-base: 200ms;
}
```

### 3.1 Fixed Left Navigation — 260px
- `position: fixed; inset: 0 auto 0 0; width: 260px; background: #FFFFFF; border-right: 1px solid #E2E8F0`. (The image shows a white sidebar with a navy logo; navy `#1E3A8A` is used for the active item text/icon and the logo lockup.)
- Top: logo (shield-with-check mark + "VoteGuard") in a 64px block aligned with the header.
- Items: icon (20px) + label, 14px/500, `#475569`, row height 40px, padding `0 16px`, radius 8px, `gap: 12px`. Items: Dashboard, Elections, Voter Registry, Ballot Builder, Polling Stations, Results & Analytics, Audit Log, System Settings.
- Hover: bg `#F8FAFC`. **Active** (`aria-current="page"`): bg `#EFF6FF`, text `#1E3A8A`, weight 600. No colored side-stripe on the active item — the bg tint + weight carries it.
- Role-based: voters see only *Elections / My Ballot / Receipts*; admins see all. Hide, don't disable.
- **Mobile (< 1024px):** collapses off-canvas; hamburger button in the header (44×44) toggles it as a drawer (`role="dialog"`, focus trapped, `Esc` closes, scrim `rgba(15,23,42,.5)`). Main content margin-left is 0.

### 3.2 Global Top Header — 64px
- `position: sticky; top: 0; height: 64px; background: #FFFFFF; border-bottom: 1px solid #E2E8F0; padding: 0 32px (16px mobile)`; `margin-left: 260px` on desktop.
- Left: search input (`Search`, 36px tall, radius 8px, border `#E2E8F0`). Hidden behind an icon button on mobile. Voter role: search omitted.
- Right (in order): **Secure Connection badge**, **user chip**.
- **Secure Connection badge:** text `Secure Connection · TLS 1.3`, 12px/500, bg `#D1FAE5`, text `#065F46`, lock icon `#059669`, padding `4px 10px`, radius 4px (static; no pulsing). On narrow screens collapse to lock icon + `TLS 1.3` (full text in `aria-label`). If connection is not secure/offline: bg `#FEE2E2`, text `#991B1B`, label `Not Secure` / `Offline`.
- **User chip:** 32px avatar (initials fallback on `#EFF6FF` / `#1E3A8A`), two lines: name (13px/600 `#0F172A`) and role/precinct (11–12px `#64748B`, e.g. "Precinct 04"), chevron. Opens a menu (Profile, Sign out) — `aria-haspopup="menu"`.
- Notification bell sits left of the user chip (see 4.7).

### 3.3 Page frame & Grid
- Main: `margin-left: 260px; padding: 32px; background: #F8FAFC; min-height: calc(100vh - 64px)`. Max content width 1440px, centered.
- Breadcrumb above H1: `Elections › Presidential 2026`, 13px, `#64748B`, current page `#0F172A`/600. Page action(s) (e.g. **+ New Election**) right-aligned on the H1 row.
- **12-column grid**, 24px gutter, 24px vertical `section gap`.
  | Breakpoint | Columns | Notes |
  | :--- | :--- | :--- |
  | ≥ 1280px | 12 | Full layout; KPI cards span 4 each |
  | 1024–1279px | 12 | Nav stays fixed; KPI 4/4/4, tables scroll internally |
  | 768–1023px | 8 | Nav drawer; KPI 2+1 |
  | < 768px | 4 | Single column; page padding 16px; tables become stacked rows or scroll horizontally with sticky first column |
- Spacing rhythm: 4/8px inside components, 16px between a card's header and body, 24px between sections, 32px page padding, 48px only between major page regions. Don't use the same margin everywhere.

### 3.4 Surfaces
- Card: bg `#FFFFFF`, border `1px solid #E2E8F0`, radius 8px (12px for modals), `--shadow-card`. **No nested cards** — inside a card use dividers (`#E2E8F0`) and spacing.
- Card header: H2 (22px/600 `#1E3A8A`) or 16px/600 for dense admin cards; padding 20px 24px.

---

## 4. Core VMS Components

Shared: all interactive elements have a visible focus state `outline: 3px solid #3B82F6; outline-offset: 2px`; min target 44×44px on the voter flow (36px min in dense admin tables); transitions `var(--dur-fast) var(--ease-out)`; no bounce/elastic easing; honour `prefers-reduced-motion`.

**Buttons**
| Variant | Style |
| :--- | :--- |
| Primary | bg `#2563EB`, text `#FFFFFF` 14px/600, radius 8px, height 40px (44px voter flow); hover `#1E3A8A`; active `#1E3A8A` + `translateY(1px)`; disabled bg `#E2E8F0`, text `#64748B`, `cursor: not-allowed` |
| Secondary | bg `#FFFFFF`, border `1px solid #94A3B8`, text `#0F172A`; hover bg `#F8FAFC` |
| Tertiary / Link | text `#2563EB`, underline on hover |
| Destructive | bg `#DC2626`, text `#FFFFFF`; hover `#991B1B`. Always behind a confirm dialog |
| Loading | label replaced by spinner + `aria-busy="true"`; width stays fixed (no layout jump) |

**Inputs:** height 40px, border `1px solid #94A3B8`, radius 8px, bg `#FFFFFF`; placeholder `#64748B`; focus border `#2563EB` + 3px ring `#3B82F6` at 40% alpha; error border `#DC2626` + message below (12px, `#DC2626`, icon) with `aria-describedby`. Labels are H3-style 14px/500 `#334155`, always visible (no placeholder-only labels).

### 4.1 Ballot Candidate Card
Selectable card in a voter ballot, grouped by position (`<fieldset><legend>President</legend>`; one radio per position).

- **Layout:** card `#FFFFFF`, border `1px solid #E2E8F0`, radius 8px, padding 16px. Top row: photo 48px circle (`object-fit: cover`, fallback initials on `#EFF6FF`/`#1E3A8A`), then name (16px/600 `#0F172A`) + party/position line (14px `#475569`, e.g. "Democratic Alliance"), selection check indicator at right. Below: manifesto excerpt (14px `#475569`, clamped to 3 lines, "Read full manifesto" link opens a drawer/modal), then the **Confirm Choice** button, full width (secondary style).
- On desktop: grid of 3 cards per row (4 columns each); tablet 2; mobile 1 (full-width).
- **States:**
  - Default: border `#E2E8F0`.
  - Hover: border `#94A3B8`.
  - Focus-visible: 3px `#3B82F6` ring.
  - **Selected (pending confirm):** border `2px solid #059669`, check badge (`#059669` circle, white check) at top-right, bg `#FFFFFF`. (Per image: green outlined card with check — full-perimeter border, not a one-sided stripe.) Button label becomes `Selected ✓`.
  - Disabled / ineligible: opacity .6, `aria-disabled`, reason text ("Not eligible for this ballot").
  - Abstain: a plain "Abstain" card per position, same behavior, no photo.
- **Confirm Choice flow** (State: clear confirmation before submission):
  1. Voter selects one candidate per position (card goes selected; others deselect).
  2. When all required positions are selected a sticky bottom bar appears (`#FFFFFF`, top border `#E2E8F0`): "3 of 3 positions selected · **Review Ballot**" (primary).
  3. **Review step** (modal, `role="alertdialog"`, focus trapped): list of Position → chosen candidate (name + photo), 16px; text "You cannot change your vote after submission." Buttons: `Back to ballot` (secondary), **`Confirm & Cast Ballot`** (primary, `#2563EB`).
  4. Submitting: button loading state; on success route to the **Audit Trail Token receipt** (4.6). On error: inline `#DC2626` alert with retry, selections preserved (State Preservation). Offline: show "Saved locally — will submit when connection returns" (`#92400E` on `#FEF3C7`).
  5. The ballot is never revealed after being cast (no "view my choices" on receipt — only the token).

### 4.2 Election Status Badges
Pill rectangle, height 24px, padding `0 10px`, radius 4px (never fully round), 12px/600 uppercase, letter-spacing .04em, leading 8px dot (or icon) + label. Static dots (no pulse).

| Status | Background | Text | Dot / icon | Meaning |
| :--- | :--- | :--- | :--- | :--- |
| `ACTIVE` | `#D1FAE5` | `#065F46` | `#059669` dot | Polls open |
| `PENDING AUDIT` | `#FEF3C7` | `#92400E` | `#D97706` dot | Voting ended; counting/audit in progress |
| `CLOSED` | `#FEE2E2` | `#991B1B` | `#DC2626` dot | Election finished / results certified |
| `SCHEDULED` | `#EFF6FF` | `#1E3A8A` | `#2563EB` dot | Opens in future |

`<span role="status">` or plain text with the status in text — never color alone. The same component is used in tables, the election header and cards. (Image: ACTIVE = green bg, PENDING AUDIT = amber/yellow bg, CLOSED = red bg, SCHEDULED = light blue bg.)

### 4.3 Voter Verification Box
Shows eligibility check before a voter may see a ballot.
- Container: bg `#D1FAE5`, border `1px solid #059669`, radius 8px, padding 16px; left: 40px circle `#059669` with white check; right: title **"ID Verified"** (16px/600 `#065F46`) and 3 detail lines (13px `#065F46`): "National Registry Match", "Passport & Biometrics Verified".  For a university: swap to "Student ID Match", "University Registry Verified" — copy configurable.
- States: **Verifying** (bg `#EFF6FF`, border `#3B82F6`, spinner, `aria-live="polite"`); **Verified** (above); **Not verified / Not eligible** (bg `#FEE2E2`, border `#DC2626`, text `#991B1B`, reason + "Contact election office" link); **Already voted** (bg `#FEF3C7`, border `#D97706`, text `#92400E`, "You have already cast your ballot" + link to receipt).
- Use `role="status"`; icon is decorative (`aria-hidden`); status stated in text.

### 4.4 Vote Count & Tally Widget
- **Summary stat:** bar-chart glyph at left, **Turnout: 74.2%** (32px/700 mono, tabular), "(1,482,901 Votes Cast)" (14px mono `#475569`), "Last Updated: 2 mins ago" (12px `#64748B`, absolute time in `title`).
- **KPI row** (admin dashboard): 3 stat cards — Total Voters, Ballots Cast, Turnout Rate; label 13px/500 `#475569`, value 32px/700 mono, Turnout shows a 8px-high progress bar (track `#E2E8F0`, fill `#2563EB`, `role="progressbar"` with `aria-valuenow`).
- **Per-position breakdown** (visible only when results are unsealed): one block per position (H3 title), list of candidates sorted by votes desc: rank, name, party, horizontal bar (track `#E2E8F0`, fill `#2563EB`; winner `#059669`), right-aligned `votes` (mono, `1,204`) and `%` (mono, `48.3%`). Total line and "abstentions" row below a `#E2E8F0` divider. Ties are labelled "Tie" with an amber badge. Bars carry text values — never color-only. Bars animate width 200ms ease-out once, no looping.
- Optional bar chart with accessible data-table fallback (`<table>` visually hidden or "View as table" toggle).

### 4.5 Masked / Sealed Results State
While an election is `ACTIVE` or `PENDING AUDIT` (results not published), **no candidate-level numbers or ordering may be rendered** — the frontend must not receive them; the API returns turnout only. The UI shows a sealed card instead of the tally widget:

- Container: flat card, bg `#FFFFFF`, border `1px solid #E2E8F0`, radius 8px, padding 32px, centered content. No hatch patterns, dashed regions or blur effects.
- Top: 56px shield icon with lock (`#1E3A8A` stroke, fill `#EFF6FF`).
- Title (H2 22px/600 `#1E3A8A`): **"Results are sealed"**.
- Body (14px `#475569`, max 48ch): "Candidate tallies are hidden until the election closes and the audit is complete. Only turnout is shown."
- **Turnout only:** `Turnout 74.2%` (32px mono) + progress bar (`#2563EB`) + `(1,482,901 of 2,000,000 eligible voters)`. This is the ONLY numeric figure shown.
- Status badge: current election status badge (`ACTIVE` / `PENDING AUDIT`) and, if known, "Results expected after audit · {date}".
- Candidate rows are replaced by **masked placeholders**: skeleton-free static bars rendered as `••••` text (`aria-hidden`) plus a visually hidden "Hidden until results are published". Never render blurred real data (it can be read from the DOM).
- Admin view: same card + a disabled **Publish Results** button (enabled only when status is `CLOSED` after audit; requires confirm dialog and writes an audit-log entry). Tooltip on disabled: "Available after audit completes".
- `role="status"` on the card; shield icon `aria-hidden`.

### 4.6 Audit Trail Token (receipt card)
Shown after casting a ballot, and in the Audit Log. Flat card, bg `#F8FAFC`, border `1px solid #E2E8F0`, radius 8px, padding 16px 20px.

- Header: green check + "Ballot recorded" (16px/600 `#065F46`).
- Row label (12px/500 `#64748B`): **Audit Trail Token (SHA-256)**; value in `--font-mono` 13px `#0F172A`, `word-break: break-all`, e.g. `VOTE-7789-X92B-4410` or the full 64-hex SHA-256 digest (display truncated `a3f1…9c2e` collapsed, expand to full). Buttons: **Copy** (secondary, announces "Token copied" via `aria-live`) and **Download receipt**.
- Row: **Verified Timestamp** `2026-11-04 14:22 UTC` (mono, tabular). Row: Election name.
- Footnote (12px `#475569`): "Keep this token to verify your ballot was counted. It does not reveal who you voted for."
- The token never includes voter identity or ballot content.
- Admin audit-log view renders the same token in the table's mono column.

### 4.7 Notification Center
- Bell icon button in the header (44×44), badge with unread count (min 18px, `#DC2626` bg, white 11px/700 text — 4.8:1; cap at `9+`), `aria-label="Notifications, 3 unread"`.
- Click opens a popover (360px wide, max-height 480px, radius 8px, border `#E2E8F0`, shadow `0 8px 24px rgba(15,23,42,.12)`), `role="dialog"`, `Esc` closes. Header "Notifications" + "Mark all as read" link.
- Item: leading 8px status dot (info `#2563EB`, success `#059669`, warning `#D97706`, error `#DC2626`) + icon, title 14px/600 `#0F172A`, body 13px `#475569`, relative time 12px `#64748B`. Unread: bg `#EFF6FF`; read: white. Row dividers `#E2E8F0`.
- Examples: "Presidential 2026 is now ACTIVE", "Your ballot has been recorded", "Audit complete — results ready to publish".
- Empty: "You're all caught up" + muted bell icon. Error: "Couldn't load notifications · Retry". Loading: 3 skeleton rows.
- **Toasts** (transient): top-right, 4s, `role="status"` (error: `role="alert"`, persistent until dismissed), no motion beyond a 200ms fade/slide.

### 4.8 Admin Data Tables
Mode `Operate`: dense, scannable. Used for Voter Roll & Ballot Status, Elections, Candidates, Audit Log.

- Wrapper: card (white, border `#E2E8F0`, radius 8px) with title (16px/600) + toolbar (search, filters, export) in the header.
- Header row: sticky, bg `#F8FAFC`, 12px/600 uppercase `#475569`, letter-spacing .04em, height 40px, bottom border `#E2E8F0`; sortable columns are `<button>` with `aria-sort`.
- Body rows: height 48px (compact option 40px), 14px `#0F172A`/`#475569`, bottom border `1px solid #E2E8F0`; hover bg `#F8FAFC`; **selected** bg `#EFF6FF`; focus-visible row ring `#3B82F6`.
- Columns: text left; numeric (`Ballots Cast`, `Turnout Rate`) right-aligned, mono, tabular-nums; status uses badges (4.2); row actions = overflow `⋯` button (44×44 hit area) with menu.
- Turnout cell may render a small 4px inline bar (`#059669` fill on `#E2E8F0`) with the % text beside it.
- Footer: pagination ("1–25 of 1,482"), page size select, prev/next buttons (`aria-label`). Server-side pagination/sort/filter for large lists.
- **States (required for every table):**
  - Loading: 5–8 skeleton rows with fixed height (`#E2E8F0` shimmer ≤ 1.2s, disabled under reduced motion), `aria-busy="true"`.
  - Empty: centered icon + "No voters found" + hint + primary action ("Import voters") — different copy for "no results for filter" (with "Clear filters").
  - Error: inline alert (`#FEE2E2` bg, `#991B1B` text, `#DC2626` icon) "Couldn't load voters" + Retry button + request id.
- Mobile: horizontally scroll inside wrapper with sticky first column, or stacked card rows with label/value pairs. No horizontal page scroll.
- Semantic `<table>`, `<caption>` (visually hidden), `scope="col"`.

### 4.9 Remaining shared patterns
- **Modal / confirm dialog:** radius 12px, max-width 480px, scrim `rgba(15,23,42,.5)`, focus trap, return focus on close, destructive actions need typed confirmation for irreversible admin steps (e.g. closing an election).
- **Alerts / inline banners:** info (`#EFF6FF` / `#1E3A8A`), success (`#D1FAE5`/`#065F46`), warning (`#FEF3C7`/`#92400E`), error (`#FEE2E2`/`#991B1B`); 1px border in the saturated tone; icon + text.
- **Breadcrumb, tabs** (underline `#2563EB` 2px under active; text `#1E3A8A`), **tooltip** (bg `#0F172A`, text `#FFFFFF` 12px).
- **Login screen:** centered 420px card on `#F8FAFC`, logo, ID + password fields, TLS badge in footer, clear error text ("ID or password is incorrect") without revealing which.

---

## 5. States, Accessibility & Anti-Slop Checklist

### 5.1 Accessibility (WCAG 2.1 AA minimum; AAA where cheap)
- [ ] All text ≥ 4.5:1 (≥ 3:1 for ≥ 24px / 18.66px bold and UI boundaries). Use the "text-on-tint" derived colors from §1; never `#94A3B8` or `#3B82F6` for text.
- [ ] Color never the only cue (status = label + dot/icon; selected card = check + border + text).
- [ ] Full keyboard navigation: logical tab order, skip link ("Skip to main content") as first focusable element, visible 3px focus ring on everything, arrow keys within radio groups (candidates), `Esc` closes dialogs/popovers/drawer, focus trap + restore.
- [ ] Semantic HTML first: `<nav aria-label="Main">`, `<header>`, `<main id="main">`, `<fieldset>/<legend>` per ballot position, `<table>` for tables, `<button>` vs `<a>` used correctly. ARIA only to fill gaps; `aria-current`, `aria-live` for async results, `aria-sort`, `aria-busy`.
- [ ] Touch targets ≥ 44×44px on the voter flow and on mobile (≥ 36px in dense desktop tables).
- [ ] `font-variant-numeric: tabular-nums` on every count, percentage, timestamp and table numeric column; mono for hashes/tokens.
- [ ] Forms: persistent labels, errors tied with `aria-describedby`, error summary on submit, `autocomplete` attributes, 16px inputs on mobile.
- [ ] Respect `prefers-reduced-motion` (no animation other than opacity), `prefers-contrast`; support 200% zoom and 320px reflow (no two-dimensional scroll except tables).
- [ ] Page `<title>` and a single `<h1>` per route; headings in order. `lang="en"`.
- [ ] Images: candidate photos `alt="Photo of {name}"`; decorative icons `aria-hidden`.

### 5.2 Required states (every data-driven component)
| State | Requirement |
| :--- | :--- |
| Loading | Skeleton with the same dimensions as final content (no layout shift); spinner only for buttons; `aria-busy` |
| Empty | Icon + one-line explanation + next action |
| Error | Plain-language message, cause if known, Retry, never raw stack/JSON; request id for support |
| Offline | Banner "You're offline — your selections are saved on this device" (`#FEF3C7`/`#92400E`); queued submit; never silently drop a ballot |
| Forbidden / Unauthorized | 403 page with role explanation; 401 redirects to login preserving return path |
| Success | Confirmation with next step; token receipt for ballots |

### 5.3 Anti-Slop (must all be true at release; target craft score ≥ 8/10)
- [ ] **No side-tab accent borders** (no thick colored left border on cards/alerts/nav items). Selected state uses full-perimeter border or tint.
- [ ] **No nested cards.** Use dividers and spacing.
- [ ] **No gradient text or gradient backgrounds**; no purple/neon palette; no glows, haloes or blurred color blobs. Only tokens from §1.
- [ ] **No cookie-cutter icon-tile feature cards** (rounded square icon above heading ×3). Stat cards lead with the label and number.
- [ ] **No generic Bootstrap-card clutter**: no default drop-shadow stacks, no pill-everything (radius ≤ 12px; badges 4px), no rainbow variants, no emoji icons. One icon set only (Lucide, 1.5px stroke, 20px).
- [ ] **No bounce/elastic easing**; use `--ease-out` only, ≤ 200ms for UI feedback.
- [ ] **No fake live indicators**: no pulsing dots, blinking carets or "LIVE" shimmers unless wired to real polling data. Status dots are static.
- [ ] Varied spacing rhythm (4/8 within, 24 between sections, 32 page, 48 regions) — not one margin everywhere.
- [ ] Type hierarchy is limited to the scale in §2 (no ad-hoc sizes); headings use solid colors; H1:body ratio ≥ 2.2×.
- [ ] No lorem ipsum or placeholder content in shipped screens; no fabricated stats — every number comes from the API.
- [ ] Spacing, colors, radii and shadows come from CSS custom properties (no hardcoded hex in components). Components reference the semantic aliases.
- [ ] Sealed results: DOM contains no candidate tallies while sealed (verify in DevTools / tests).
- [ ] Responsive checks at 375, 768, 1024, 1440px.

### 5.4 Suggested file structure (for the frontend engineer)
```
frontend/src/styles/tokens.css      /* §1 + §3 custom properties */
frontend/src/styles/base.css        /* reset, typography, focus ring */
frontend/src/components/ui/         /* Button, Input, Badge, Card, Table, Modal, Toast */
frontend/src/components/vms/        /* CandidateCard, StatusBadge, VoterVerificationBox,
                                       TallyWidget, SealedResultsCard, AuditTokenCard,
                                       NotificationCenter, AdminTable */
frontend/src/layouts/AppShell.tsx   /* SideNav (260) + TopHeader (64) + main (32px padding) */
```
