# Availo — Handover

This document is the single source of truth for picking up the codebase on `develop`. Read it end-to-end before you run anything.

> **Repo:** [AA-Solutions-tech/availo-app](https://github.com/AA-Solutions-tech/availo-app)
> **Active branch:** `develop`  · **Tip:** `eb5e60b`
> **Stable branch:** `main` (initial scaffold only)

---

## 1. What this is

A monorepo for the **avaiLo T2 — WorkForce (SME Edition)** product — a biometric-first, gamified attendance app for Saudi SMEs. Phase 1 MVP scope per `BRD v3.0`.

- **Mobile app** (employees + admins) — React Native (Expo) · Arabic-first
- **Web dashboard** (managers + admins) — React + Vite + Tailwind
- **API** — Node.js / Express / Mongoose · MongoDB Atlas · Socket.io · JWT
- **Shared** — Zod schemas, design tokens, gamification rules

---

## 2. Repo layout

```
Availo/
├── apps/
│   ├── api/          # Express + Mongoose + Socket.io
│   ├── web/          # React + Vite + Tailwind manager dashboard
│   └── mobile/       # Expo + Expo Router mobile app
├── packages/
│   ├── shared/       # Zod schemas + shared TS types
│   └── ui-tokens/    # Colors, typography, radius, spacing
├── HANDOVER.md       # ← you are here
├── README.md
├── package.json      # workspace root
└── pnpm-workspace.yaml
```

---

## 3. Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | **20.x or newer** | We test on 20.20.1 |
| pnpm | **10.x** | `npm install -g pnpm` |
| MongoDB Atlas account | free M0 cluster | needed for `MONGODB_URI` |
| Expo Go app | latest | for testing mobile on a real device (App Store / Play Store) |
| iOS Simulator / Android Studio | optional | for emulator testing |
| Git | any recent | to pull the repo |

> **Don't** install MongoDB locally — we run against Atlas only. If your team prefers self-hosted Mongo later, swap the `MONGODB_URI`.

---

## 4. First-time setup (10 minutes)

### 4.1 Clone & install

```bash
git clone git@github.com:AA-Solutions-tech/availo-app.git availo
cd availo
git checkout develop
pnpm install              # ~50s, downloads ~1,200 packages
```

### 4.2 Get the MongoDB Atlas connection string

Either:
- **Use the existing dev cluster** — get the `MONGODB_URI` from Anudeep (he has the password). Format:
  ```
  mongodb+srv://<user>:<password>@cluster0.xpoduhf.mongodb.net/availo?retryWrites=true&w=majority&appName=Cluster0
  ```
  ⚠️ If your Mongo password contains `@`, URL-encode it: `@` → `%40`.

- **Or create your own free M0 cluster** — `cloud.mongodb.com` → New Project → Build Cluster (Free) → Database Access (create a user) → Network Access (add `0.0.0.0/0` for dev).

> ⚠️ **Atlas IP whitelist is the #1 gotcha.** When you change networks (coffee shop → home), Mongo connections start failing with `MongooseServerSelectionError`. Re-add your current IP in Atlas → Network Access. Use `0.0.0.0/0` for dev simplicity.

### 4.3 Generate JWT secrets

```bash
node -e "console.log('JWT_ACCESS_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('JWT_REFRESH_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
```

### 4.4 Create the `.env` files

```bash
cp apps/api/.env.example    apps/api/.env
cp apps/web/.env.example    apps/web/.env
cp apps/mobile/.env.example apps/mobile/.env
```

Edit `apps/api/.env`:

```env
PORT=4000
NODE_ENV=development

MONGODB_URI=mongodb+srv://<user>:<password>@cluster0.xpoduhf.mongodb.net/availo?retryWrites=true&w=majority&appName=Cluster0

JWT_ACCESS_SECRET=<paste 64-char hex from step 4.3>
JWT_REFRESH_SECRET=<paste 64-char hex from step 4.3>
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL=30d

WEB_ORIGIN=http://localhost:5173
MOBILE_ORIGIN=*
NOTIFICATIONS_MODE=mock
```

`apps/web/.env` and `apps/mobile/.env` already have sensible defaults pointing to `http://localhost:4000`.

### 4.5 Seed demo data

```bash
pnpm seed
```

This **wipes** the `availo` database on Atlas and re-creates:
- 1 company `Availo Demo Co` (Riyadh, Sun-Thu work week, 6-char join code)
- 1 admin (`admin@availo.demo`)
- 1 manager (`noura@availo.demo`)
- 4 employees (`ahmed`, `faisal`, `diana`, `sara` @availo.demo)
- 3 default shifts (Morning / Evening / Night with grace periods)
- 4 attendance records (2 active today, 2 completed yesterday)
- 3 pending requests (leave, swap, absence) for the approvals queue

All demo passwords: **`Demo1234!`**

> ⚠️ `pnpm seed` is destructive on the configured database. Don't run it against production.

---

## 5. Run it

Open three terminals from the repo root:

```bash
# Terminal 1 — API
pnpm dev:api
# → http://localhost:4000  (health: GET /health)

# Terminal 2 — Web manager dashboard
pnpm dev:web
# → http://localhost:5173

# Terminal 3 — Mobile (Expo)
pnpm dev:mobile
# → scan the QR with Expo Go on your phone, OR press 'i' for iOS sim, 'a' for Android
```

### Smoke test — verify everything works

1. **Web:** open http://localhost:5173 → sign in as `admin@availo.demo` / `Demo1234!` → you should see Overview, Approvals (3 pending requests), Live Status, Bulk Invite, Reports, WhatsApp.
2. **Mobile:** scan QR → Welcome screen renders in Arabic by default → tap Get Started → Login with the same credentials → Home shows Khalid's gamification (Bronze badge, 425 pts, 5d streak) → tap the gamification header → Journey screen with 12-milestone admin track.
3. **Reports:** in web, go to Reports → Download CSV / PDF — both should download successfully.

### Useful one-liners

```bash
pnpm typecheck            # TS across all 5 workspaces (~10s)
pnpm build                # production builds
pnpm seed                 # re-seed Atlas with demo data
pnpm --filter @availo/api dev      # just the API
pnpm --filter @availo/web build    # just web prod build
```

---

## 6. What's done (Sprint inventory)

Branch graph:

```
main         54903b6  initial scaffold
              │
develop       38fb118  + seed script
              44df31f  + Sprint A
              5d77481  + Sprint B
              417c905  + Sprint C subset (Journey / Shifts / Bulk invite)
              eb5e60b  + Sprint C reports (Mudad CSV + Personal PDF)  ← tip
```

### Initial scaffold (`54903b6`)
- pnpm monorepo + TS + tooling
- Express + Mongoose + Socket.io API skeleton
- Models: User · Company · Shift · Attendance · Request · Notification · Invite
- React + Vite + Tailwind dashboard skeleton
- Expo + Expo Router mobile skeleton
- Auth (register / login / refresh / RBAC)
- Onboarding mobile screens (Welcome / Login / Register / Biometric setup / Location / Account complete)
- Check-in / Active shift / Check-out flow
- Self-service: Leave / Swap / Absence / Early Release / Contact
- Mock notification queue
- Manager dashboard: Overview / Approvals / Live Status (WebSocket) / WhatsApp sender (mock)

### Sprint A — KSA localization, dual journey, Balance/Total points (`44df31f`)
**BRD §11.6, §FR-E.01, §FR-E.02, Appendix E.3, §FR-B.04**
- Replaced `points` with `balancePoints` + `totalPoints`
- 5 badge tiers: Starter / Bronze / Silver / Gold / Platinum
- **Dual journey tracks**: Admin (12 milestones) vs Employee (8)
- Anti-gaming daily caps (`DAILY_TOTAL_POINTS_CAP = 300`)
- `Company.workWeek` (default Sun..Thu) + `timezone` (Asia/Riyadh) + `defaultLocale: ar` + `earlyCheckoutThresholdMinutes: 30`
- 6-char company joining code auto-generated
- `/api/journey/me` endpoint
- **i18next + react-i18next** with full AR + EN locale files (Saudi-dialect)
- `I18nManager.forceRTL` when `lang=ar`
- Language switcher screen (Menu → Language)
- Mobile gamification header: Balance / Total / Streak / Badge

### Sprint B — Audit, early checkout, joining code, leaderboard, Aha (`5d77481`)
**BRD §FR-J.03, §FR-D.04, §FR-B.04, §FR-E.04, §FR-E.05**
- **Audit log with hash chain** (BRD §19.4) — `AuditEvent` model, `recordAudit()` service, `verifyAuditChain()`. Hooks on register / check-in / check-out / request created+decided / biometric enroll / invite created / company code regenerated. Endpoints: `GET /api/audit`, `GET /api/audit/verify`.
- **Early check-out detection** — under threshold = flagged + 0 points + separate audit action; mobile shows live amber warning banner.
- **Company joining code register flow** — `RegisterSchema` accepts `companyCode`; `GET /api/company/code` + `POST /api/company/code/regenerate` (admin); mobile Register screen has Create / Join tabs.
- **Leaderboard** — `PointsLedger` model + ledger row on every award; `GET /api/leaderboard?period=week|month|all&view=individual|team`; **dignity rule** (initials only, full name only on requesting user's own row); mobile Leaderboard screen with podium + chips.
- **Aha Moments framework** — `AhaMomentModal` (full-screen, 3-sec auto-dismiss, share button, 1-per-session lock). Wired triggers: Full Security Unlocked + First Check-in.

### Sprint C subset — Journey screen, shift templates, bulk CSV invite (`417c905`)
**BRD §FR-E.01, §FR-D.06, §FR-F.01**
- **Mobile Journey screen** — vertical milestone map per track, hero progress, completed/current/locked states, connecting line; reachable via Menu *and* by tapping the home gamification header.
- **Shift templates** — `type` enum (morning/evening/night/half_day/custom), `gracePeriodMinutes`, `crossesMidnight`. **3 default templates auto-seeded** on company creation. `POST /api/shifts/seed-defaults` for retroactive fill-in.
- **Bulk CSV invite** — `POST /api/invites/bulk` (max 200, per-row result), `GET /api/invites/template.csv`, web `/invites` page with CSV paste, live preview, per-row status. Awards `first_employee_invited` milestone.

### Sprint C reports — Mudad CSV + Personal PDF (`eb5e60b`)
**BRD §FR-G.01, §FR-G.04, §11.6**
- **Mudad-ready CSV export** — 12 columns matching Mudad/WPS payroll input format, ISO 8601 timestamps, **Arabic headers when `locale=ar`**, UTF-8 BOM for Excel rendering.
- **Personal Attendance PDF** — `pdfkit`-generated A4 report with summary cards + per-shift table. Mobile uses `expo-file-system` + `expo-sharing` to download + open native share sheet.
- Both audit-logged.

---

## 7. Demo accounts (after `pnpm seed`)

All passwords are `Demo1234!`.

| Email | Role | Notes |
|---|---|---|
| `admin@availo.demo` | admin | Khalid Al-Harbi · Bronze badge · 425 pts · 5d streak |
| `noura@availo.demo` | manager | Noura Al-Otaibi |
| `ahmed@availo.demo` | employee | currently checked in |
| `faisal@availo.demo` | employee | currently checked in |
| `diana@availo.demo` | employee | yesterday's full shift completed |
| `sara@availo.demo` | employee | yesterday's full shift |

---

## 8. Useful endpoints (cheat sheet)

```
POST  /api/auth/register             { name, email, password, companyName | inviteToken | companyCode }
POST  /api/auth/login                { email, password }
GET   /api/auth/me                   bearer
GET   /api/journey/me                bearer (returns admin or employee track)
GET   /api/leaderboard               ?period=week|month|all&view=individual|team
GET   /api/company/code              manager + admin
POST  /api/company/code/regenerate   admin

GET   /api/shifts                    bearer
POST  /api/shifts                    manager + admin
POST  /api/shifts/seed-defaults      admin

POST  /api/attendance/check-in       { shiftId, biometricVerified, lat?, lng? }
POST  /api/attendance/check-out      { attendanceId, lat?, lng? } → flags early checkout

GET   /api/requests/pending          manager + admin
POST  /api/requests/:id/decide       { action: approve | reject, note? }

POST  /api/invites/bulk              manager + admin · max 200 rows
GET   /api/invites/template.csv      downloadable template

GET   /api/audit                     admin · ?limit=N
GET   /api/audit/verify              admin · returns { valid, brokenAtSeq, total }

GET   /api/reports/mudad             manager + admin · ?from&to&locale=en|ar  (CSV)
GET   /api/reports/personal/pdf      bearer · own-data only · ?from&to        (PDF)
```

---

## 9. What's NOT done yet (next sprints)

| Priority | BRD Ref | Item |
|---|---|---|
| 🔥 | §FR-H.01 | **Real WhatsApp Business API integration** (BSP — Unifonic / Infobip). Currently mocked queue only. Daily / weekly digest with Saudi-dialect templates is the BRD's flagship feature. |
| 🔥 | §FR-C.03 | **Real face capture + anti-spoofing / liveness detection**. Currently the enrollment is stubbed (server flag flip only). |
| 🔥 | §FR-C.04 | **Real voice capture + voiceprint matching**. Same — UI is there, audio recording is not. |
| ★ | §FR-D.08 | **Offline check-in queue** (BRD: 50 deep, encrypted, idempotent sync). |
| ★ | §FR-F.03 | **GPS Mismatch approval flow** with selfie + reason + manager WhatsApp quick-reply approval. |
| ★ | §FR-I.* | **Beacon Device** pairing + scan + admin dashboard for beacon health (BLE 5.0 hardware). |
| ★ | §AI-1 | **Smart digest generation** (Arabic LLM — Jais / ALLaM / GPT-4 with prompt examples). |
| ★ | §FR-E.07 | **Confetti / particle burst** on Aha moments (currently scale + spring only). |
| ✓ | §FR-G.04 | **More report templates** (Late Arrivals, Absenteeism, Leave Utilization, GOSI summary). |
| ✓ | §FR-A.01 | **Public landing page** (web) — Arabic-first hero with WhatsApp CTA. |
| ✓ | §FR-D.06 | **Ramadan-aware shift adjustments** (Phase 1.5 fast-follow). |
| ✓ | §FR-J.05 | **M7 Renewal experience** (final Journey milestone, framed as celebration). |
| ✓ | §11.7 | **CI pipeline** (GitHub Actions: typecheck + build on PRs). |
| ✓ | §11.7 | **Tests** — zero unit / integration / E2E tests written so far. |

🔥 = blocking for production launch · ★ = high value / large effort · ✓ = polish / fast-follow

**Important strategic decision pending production:** BRD specifies **GCP me-central2 (Dammam)** for KSA PDPL compliance. Current Atlas cluster is wherever you set it up. Before going live, host Mongo in a KSA region.

---

## 10. Architecture decisions log

These deviated from the BRD v3.0 stack but were locked-in for Phase 1 MVP velocity:

| Decision | BRD says | We chose | Reason |
|---|---|---|---|
| Database | PostgreSQL + Cloud SQL | **MongoDB Atlas** | Faster Phase 1; tenant isolation enforced via mandatory `companyId` column on every model |
| Backend lang | Python FastAPI | **Node.js Express** | Single TS codebase across all three apps; AI services can run separately in Python later |
| Hosting region | GCP me-central2 (Dammam) | currently free-tier Atlas (any region) | Deferred to production setup — flagged as PDPL blocker for go-live |
| SSO | Authentica enterprise SSO | **email/password + JWT** | Authentica integration deferred until SDK access secured |

---

## 11. Common gotchas

| Symptom | Cause | Fix |
|---|---|---|
| `MongooseServerSelectionError: ... not whitelisted` | Atlas IP allowlist | Add current IP at cloud.mongodb.com → Network Access |
| `bad auth: authentication failed` (Mongo) | Password contains `@` not URL-encoded | `@` → `%40` in `MONGODB_URI` |
| `Cannot find name 'process'` in mobile typecheck | TS doesn't know about Expo's `process.env` | Already handled with `// @ts-expect-error` in `apps/mobile/lib/api.ts` |
| `cannot create a new collection -- already using 504/500` | M0 free tier collection cap | Drop unused databases on the cluster, or upgrade tier, or use a fresh project |
| Arabic shows as `???` in CSV opened by Excel | Missing UTF-8 BOM | Already handled in `routes/reports.ts` (`'﻿' +` prefix) |
| Mobile app stuck on splash | i18n bootstrap pending | Check Metro bundler is connected; first launch can be slow |

---

## 12. Reference docs

- **BRD v3.0** — `Downloads/Chrome/avaiLo_T2_WorkForce_SME_BRD_v3.0 (1).docx` (Anudeep has the original Word doc)
- **Replit screenshots** — `Replit/screenshots/01..18.jpg` (visual reference for screens we've built and not built)
- **Atlas cluster** — `cluster0.xpoduhf.mongodb.net` (project: free-tier; user: `syberviz_db_user`)
- **GitHub** — `https://github.com/AA-Solutions-tech/availo-app`

---

## 13. Workflow for new features

1. `git checkout develop && git pull`
2. `git checkout -b feat/<ticket-name>`
3. Run `pnpm typecheck` before committing — must pass.
4. Run `pnpm seed` only if your changes touch schema; warn the team in Slack.
5. Commit with a clear scope-prefixed message: `feat(api): ...`, `feat(mobile): ...`.
6. Push + open PR to `develop`. Don't push directly to `main` — `main` is reserved for stable releases.

---

**Last updated:** 2026-04-27 by Anudeep
