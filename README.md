# Noteify

Noteify is an **offline-first, cloud-synced personal deadline desk** for **Android, iOS, and the Web**. Plan an activity once with rich Markdown notes, subtasks, priority levels, categories, `#tags`, and recurring schedules—and receive reliable device-local alarms alongside Cloud Push, Web Push, and Email reminders.

> **Full Setup & Deployment Guide:** Read **[SETUP.md](./SETUP.md)** for step-by-step instructions on running the Website, testing the Mobile App with Expo Go, building standalone Android `.apk` releases (via GitHub Actions, EAS, or local CLI), and connecting Supabase.

---

## Monorepo Architecture

```text
Noteify/
├── apps/
│   ├── web/            # Next.js Website (Landing, /download Hub + Synced Web Desk & PWA)
│   └── mobile/         # Expo (React Native) Android & iOS App (SQLite + Local & Push Alarms)
├── packages/
│   └── shared/         # @noteify/shared — Zod Schemas, Design Tokens, Recurrence & Sync Engine
├── supabase/
│   ├── config.toml     # Local Supabase CLI Configuration
│   ├── migrations/     # PostgreSQL Schema, RLS Policies, Full-Text Search & Realtime
│   └── functions/      # Edge Functions (dispatch-reminders for Push & Email)
├── .github/workflows/  # Monorepo CI (ci.yml) & Automated Android APK Releases (android-release.yml)
└── SETUP.md            # Complete Web & Mobile Setup Guide
```

---

## Quick Start

### 1. Install Dependencies

Requires **Node.js 20+** and **pnpm**:

```bash
pnpm install
```

### 2. Run the Website & Web Desk (`apps/web`)

Both the marketing site (`/`) and the full Web Desk (`/app`) work **immediately offline in Guest Mode** using IndexedDB—even before configuring Supabase credentials:

```bash
pnpm dev:web
```

Open `http://localhost:3000` for the landing & download page, or `http://localhost:3000/app` to jump straight into the Web Desk.

### 3. Run the Mobile App (`apps/mobile`)

```bash
pnpm dev:mobile
```

Scan the QR code with **Expo Go** on Android/iOS, or press `a` for an Android emulator / connected USB device, or `i` for iOS Simulator.

---

## Connecting Supabase Cloud Sync & Auth (Optional for Local Dev)

1. Create a project on [Supabase](https://supabase.com) and run the SQL migration in `supabase/migrations/0001_initial_schema.sql` inside the Supabase SQL Editor (or via `supabase db push`).
2. Enable **Email/Password** and **Google** providers under **Authentication → Providers**, adding `http://localhost:3000/auth/callback` and `noteify://auth/callback` to Redirect URLs.
3. Copy `.env.example` values into:
   - `apps/web/.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `apps/mobile/.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`)

When a user signs in on either Web or Mobile, any activities, categories, or tags created in **Offline Guest Mode** automatically merge into their cloud account.

---

## Workspace Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev:web` | Start the Next.js website & web app dev server |
| `pnpm dev:mobile` | Start the Expo Metro bundler for Android & iOS |
| `pnpm typecheck` | Run TypeScript checks across `@noteify/shared`, `@noteify/web`, and `@noteify/mobile` |
| `pnpm build` | Build `@noteify/shared` and production Next.js bundle (`@noteify/web`) |
| `pnpm lint` | Run workspace linters |
