# Noteify Setup Guide (Web & Mobile App)

This guide walks through setting up, running, building, and deploying both the **Noteify Website (`apps/web`)** and the **Noteify Mobile App (`apps/mobile`)** on Windows, macOS, or Linux.

> **Offline-First by Design:** Both the Website and Mobile App work **immediately in Offline Guest Mode** without needing Supabase keys or cloud accounts. You can set up cloud sync whenever you are ready.

---

## Table of Contents
1. [Prerequisites](#1-prerequisites)
2. [Clone & Install the Monorepo](#2-clone--install-the-monorepo)
3. [Website & Web Desk Setup (`apps/web`)](#3-website--web-desk-setup-appsweb)
   - [Run Locally](#31-run-the-website-locally)
   - [Run a Production Build](#32-run-a-production-build)
4. [Mobile App Setup (`apps/mobile` — Android & iOS)](#4-mobile-app-setup-appsmobile--android--ios)
   - [Option A: Instant Live Preview on Your Phone (Expo Go)](#41-option-a-instant-live-preview-on-your-phone-expo-go)
   - [Option B: Build an Installable Android `.apk` in 1 Click (GitHub Actions)](#42-option-b-build-an-android-apk-in-the-cloud-github-actions--recommended)
   - [Option C: Build an Android `.apk` via Expo EAS](#43-option-c-build-an-android-apk-via-expo-eas)
   - [Option D: Build an Android `.apk` Locally via Command Line](#44-option-d-build-an-android-apk-locally-via-command-line)
5. [Connect Supabase Cloud Sync & Auth (Optional — Phase 2)](#5-connect-supabase-cloud-sync--auth-optional)
6. [Command Cheat Sheet & Troubleshooting](#6-command-cheat-sheet--troubleshooting)

---

## 1. Prerequisites

Install these tools on your computer first:

1. **Git** — https://git-scm.com
2. **Node.js 20 or 22 LTS** — https://nodejs.org
   ```bash
   node -v   # Should print v20.x or v22.x
   ```
3. **pnpm** (fast workspace package manager):
   ```bash
   npm install -g pnpm
   pnpm -v
   ```

---

## 2. Clone & Install the Monorepo

Open a terminal (PowerShell, Command Prompt, macOS Terminal, or Linux shell) and run:

```bash
git clone https://github.com/Zary-bot/Noteify.git
cd Noteify
pnpm install
```

*(If you already cloned the repository earlier, pull the latest `main` branch instead:)*
```bash
git checkout main
git pull origin main
pnpm install
```

Verify that all three workspace packages (`@noteify/shared`, `@noteify/web`, and `@noteify/mobile`) pass TypeScript checks:

```bash
pnpm typecheck
```

---

## 3. Website & Web Desk Setup (`apps/web`)

The `apps/web` Next.js application serves:
- **`/`** — Marketing landing page with interactive local desk preview
- **`/download`** — Dedicated Android APK, PWA, and Expo installation hub
- **`/app`** — Full offline-first **Web Desk** (IndexedDB storage, Markdown notes, subtasks, categories/tags, calendar & timeline view, light/dark themes)
- **`/login` & `/signup`** — Email/Password & Google OAuth sign-in with automatic guest-data merge

### 3.1 Run the Website Locally

From the `Noteify` root folder:

```bash
pnpm dev:web
```

Open your browser to `http://localhost:3000`:
- Visit `http://localhost:3000` for the landing page
- Visit `http://localhost:3000/download` for the download hub
- Visit `http://localhost:3000/app` for the Web Desk

### 3.2 Run a Production Build

To compile and serve an optimized production build of the website on any Node.js machine or server:

```bash
pnpm build
pnpm --filter @noteify/web start
```

By default, the production server listens on `http://localhost:3000` (pass `--port <PORT>` to run on another port).

---

## 4. Mobile App Setup (`apps/mobile` — Android & iOS)

You have four ways to run or build the mobile app depending on whether you are developing or distributing an installable `.apk`.

### 4.1 Option A: Instant Live Preview on Your Phone (Expo Go)

Best for rapid day-to-day testing without compiling an APK:

1. Install **Expo Go** on your phone from the **Google Play Store** (Android) or **Apple App Store** (iOS).
2. Connect your phone and computer to the **same Wi-Fi network**.
3. From the `Noteify` root folder, run:
   ```bash
   pnpm dev:mobile
   ```
   *(If your Wi-Fi blocks local LAN connections, run tunnel mode instead:)*
   ```bash
   cd apps/mobile
   npx expo start --tunnel
   ```
4. Scan the terminal QR code using **Expo Go** (Android) or the **Camera** app (iOS).

---

### 4.2 Option B: Build an Android `.apk` in the Cloud (GitHub Actions — Recommended)

You do **not** need Android Studio or Java installed locally! This repository includes `.github/workflows/android-release.yml`, which compiles a signed release `.apk` on GitHub's servers and publishes it directly to **GitHub Releases**:

1. Open your repo on GitHub: `https://github.com/Zary-bot/Noteify/actions`
2. In the left sidebar, click **Build & Release Android APK**.
3. Click **Run workflow** → keep `v2.0.0` and `Publish APK to GitHub Releases` checked → click **Run workflow**.
4. Once finished (~5–8 minutes), `noteify-android.apk` is published at:
   `https://github.com/Zary-bot/Noteify/releases/latest/download/noteify-android.apk`
   *(You can also trigger automatic APK releases anytime from git by pushing a version tag: `git tag v2.0.1 && git push origin v2.0.1`.)*

Once published, clicking **Download for Android** on your website automatically downloads that `.apk`!

---

### 4.3 Option C: Build an Android `.apk` via Expo EAS

If you prefer Expo's cloud build service (`apps/mobile/eas.json` is preconfigured with an `apk` preview profile):

```bash
cd apps/mobile
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

Expo EAS will print a download link + QR code to install the `.apk` directly onto your Android phone.

---

### 4.4 Option D: Build an Android `.apk` Locally via Command Line

If you want to compile the `.apk` offline/locally on your own machine:

1. Install **JDK 17** (or JDK 21) and **Android SDK** (`platform-tools`, `platforms;android-35`, `build-tools;35.0.0`).
2. Make sure `ANDROID_HOME` points to your Android SDK folder:
   - **Windows (PowerShell):** `$env:ANDROID_HOME = "C:\Android"`
   - **macOS / Linux:** `export ANDROID_HOME="$HOME/Android/Sdk"`
3. From the `Noteify` root folder, run:
   ```bash
   pnpm build:apk
   ```
   *(On Windows, if running Gradle manually after `pnpm --filter @noteify/mobile prebuild:android`, run `cd apps\mobile\android && .\gradlew.bat :app:assembleRelease`.)*
4. Find the generated APK at:
   `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`
5. Install directly over USB with `adb`:
   ```bash
   adb install -r apps/mobile/android/app/build/outputs/apk/release/app-release.apk
   ```
   *(Tip: If you copy `app-release.apk` to `apps/web/public/downloads/noteify-android.apk`, the local Next.js website will detect it automatically and serve it from the **Download for Android** button!)*

---

## 5. Connect Supabase Cloud Sync & Auth (Optional)

When you are ready to enable cross-device sync and accounts:

1. Create a free project at https://supabase.com.
2. Open **SQL Editor** in Supabase, paste the entire contents of [`supabase/migrations/0001_initial_schema.sql`](./supabase/migrations/0001_initial_schema.sql), and click **Run**.
3. Go to **Authentication → URL Configuration** in Supabase:
   - Set **Site URL** to `http://localhost:3000` (or your hosted website URL later).
   - Add **Redirect URLs**:
     - `http://localhost:3000/auth/callback`
     - `noteify://auth/callback`
4. *(Optional)* For **"Continue with Google"**, create an OAuth 2.0 Client ID & Secret in Google Cloud Console and paste them into Supabase under **Authentication → Providers → Google**.
5. Grab your **Project URL** and **anon public key** from **Project Settings → API** in Supabase, and create two env files:

   **`apps/web/.env.local`:**
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   NEXT_PUBLIC_ANDROID_APK_URL=https://github.com/Zary-bot/Noteify/releases/latest/download/noteify-android.apk
   ```

   **`apps/mobile/.env`:**
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```

6. Restart `pnpm dev:web` and `pnpm dev:mobile`. Any activities created while offline in Guest Mode will automatically merge into the user's Supabase account on first sign-in.

---

## 6. Command Cheat Sheet & Troubleshooting

| Command | What It Does |
| :--- | :--- |
| `pnpm install` | Install all dependencies across the monorepo |
| `pnpm dev:web` | Start Next.js website & Web Desk at `http://localhost:3000` |
| `pnpm dev:mobile` | Start Expo development server for Android & iOS |
| `pnpm lint` | Run ESLint & TypeScript checks across all packages |
| `pnpm typecheck` | Run strict TypeScript validation across shared, web, and mobile |
| `pnpm build` | Build `@noteify/shared` and production Next.js web app |
| `pnpm build:apk` | Generate Android native project and compile release `.apk` |

### Common Fixes
- **Expo Go can't connect to `pnpm dev:mobile`:** Run `cd apps/mobile && npx expo start --tunnel` so Expo routes over HTTPS even on restricted Wi-Fi networks.
- **Android phones warn about "Unknown apps" when opening `.apk`:** Tap **Settings → Allow from this source** in Chrome/Files on Android (standard for direct `.apk` downloads outside the Play Store).
- **Reset Next.js or Metro cache:** Run `rm -rf apps/web/.next` (web) or `cd apps/mobile && npx expo start --clear` (mobile).
