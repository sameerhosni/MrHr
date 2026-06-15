# Availo — WorkForce Attendance App (Journey Tracker)

Gamified workforce attendance platform: cross-platform mobile app, manager web dashboard, and Node.js backend.

> **Picking up the project? Read [`HANDOVER.md`](./HANDOVER.md) first.** It has the full sprint inventory, demo accounts, gotchas, and what to build next.

## Monorepo layout

```
apps/
  mobile/    Expo (managed) + Expo Router
  web/       React + Vite + Tailwind (manager dashboard)
  api/       Express + Mongoose + Socket.io
packages/
  shared/    Zod schemas + shared TS types
  ui-tokens/ Colors, typography (shared mobile+web)
```

## Prerequisites

- Node.js >= 20
- pnpm >= 10
- MongoDB Atlas account (free tier) — get a connection string

## First-time setup

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # edit MONGODB_URI + JWT secrets
cp apps/web/.env.example apps/web/.env
cp apps/mobile/.env.example apps/mobile/.env
```

## Run (three terminals)

```bash
pnpm dev:api      # http://localhost:4000
pnpm dev:web      # http://localhost:5173
pnpm dev:mobile   # Expo Dev Tools
```

## Checks

```bash
pnpm typecheck
pnpm build
```
