# Noteify Monorepo Workspace Instructions

## Architecture & Stack
- **Monorepo**: `pnpm` workspaces + Turborepo (`apps/*`, `packages/*`).
- **`apps/web` (`@noteify/web`)**: Next.js (App Router, TypeScript, Vanilla CSS Editorial Design System). Hosts both the marketing/mobile-download site (`/`) and the offline-first synced Web Desk (`/app`).
- **`apps/mobile` (`@noteify/mobile`)**: Expo (React Native, TypeScript) targeting Android and iOS, using `expo-sqlite` for offline local persistence and `expo-notifications` for local device alarms + Expo Push / FCM.
- **`packages/shared` (`@noteify/shared`)**: Shared Warm Editorial Light/Dark design tokens, Zod schemas, recurrence & reminder calculators, instant search/filter utilities, and the offline-first `NoteifyStoreEngine` (outbox queue, Last-Write-Wins reconciliation, and guest-to-account data merge).
- **`supabase/`**: PostgreSQL schema (`supabase/migrations/0001_initial_schema.sql`), Row Level Security (RLS) policies, full-text search index, Realtime publication, and `dispatch-reminders` Edge Function.

## Engineering Guidelines
- Preserve **Offline-First Guest Mode**: Both web and mobile apps must work immediately without cloud credentials or sign-in. When a user signs in via Supabase Auth (Email or Google OAuth), guest records (`userId === null`) merge into their account automatically.
- Keep styling in `apps/web` in clean semantic Vanilla CSS (`src/app/globals.css`) using the Warm Editorial Light (`#F7F4EF` / `#272522` / `#D97757` / `#6E8B74`) and Warm Espresso Dark (`#171513` / `#221F1C` / `#F5F1EB` / `#E48667`) palettes.
- Validate changes across the workspace with `pnpm typecheck` and `pnpm build`.
