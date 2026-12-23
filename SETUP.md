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
   - [Install on Your Phone via USB Debugging (Same App as GitHub Releases)](#45-install-on-your-phone-via-usb-debugging-same-app-as-github-releases)
   - [Releasing an Update (Keeps GitHub Releases & USB Installs in Sync)](#46-releasing-an-update-keeps-github-releases--usb-installs-in-sync)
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
3. Click **Run workflow** → enter the tag matching the version in `apps/mobile/app.json` (e.g. `v2.2.1`) → keep `Publish APK to GitHub Releases` checked → click **Run workflow**.
4. Once finished (~5–8 minutes), `noteify-android.apk` is published at:
   `https://github.com/Zary-bot/Noteify/releases/latest/download/noteify-android.apk`
   *(The normal way to publish is `pnpm release <version>` + pushing the tag — see [4.6](#46-releasing-an-update-keeps-github-releases--usb-installs-in-sync).)*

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
   - **Windows (PowerShell):** `$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"`
   - **macOS / Linux:** `export ANDROID_HOME="$HOME/Android/Sdk"`
3. From the `Noteify` root folder, run (works the same in PowerShell, macOS, and Linux):
   ```bash
   pnpm build:apk
   ```
4. The APK is written to `dist/noteify-android.apk`.

`pnpm build:apk` runs [`scripts/android-build.mjs`](scripts/android-build.mjs) — **the exact same script GitHub Actions uses** for releases. It regenerates the native Android project from scratch (`expo prebuild --clean`), signs with your private release keystore (from `ANDROID_KEYSTORE_*` secrets or gitignored `apps/mobile/signing/signing.env`), and refuses to build if versions are out of sync or no private signing key is configured.

---

### 4.5 Install on Your Phone via USB Debugging (Same App as GitHub Releases)

1. On your phone: **Settings → About phone → tap "Build number" 7 times**, then **Settings → Developer options → USB debugging: ON**.
2. Plug the phone into your computer with a data-capable USB cable, unlock it, set USB mode to **File transfer** (if prompted), and tap **Allow** on the **"Allow USB debugging?"** pop-up.
3. Open **PowerShell** (or Terminal) in your `Noteify` root folder and run:
   ```powershell
   # One-time on Windows if PowerShell blocks pnpm.ps1:
   Set-ExecutionPolicy -Scope CurrentUser RemoteSigned

   # Pull the latest code, install dependencies, and install the exact GitHub Release APK over USB:
   git checkout main
   git pull origin main
   pnpm install
   pnpm android:usb
   ```

That downloads the **exact** `noteify-android.apk` from the GitHub Release matching the version in `apps/mobile/app.json`, verifies its SHA-256 digest automatically, and installs it with `adb`. You don't need to install `adb` yourself: if it's missing, the script downloads Google's official platform-tools into `.android-tools/`.

| Command | What gets installed |
| :--- | :--- |
| `pnpm android:usb` | The GitHub Release APK for the current version (SHA-256 verified, byte-for-byte identical) |
| `pnpm android:usb --tag v2.3.1` | A specific GitHub Release |
| `pnpm android:usb:local` | An APK built on your computer with the same script as CI (needs JDK + Android SDK) |
| `pnpm android:usb --replace` | Uninstalls the existing Noteify first (needed once when switching signing keys) |

> [!WARNING]
> **"Signatures do not match" / `INSTALL_FAILED_UPDATE_INCOMPATIBLE`:** your phone has an older Noteify that was signed with a different key (the original **v1.0** app, or a development build from Android Studio / `expo run:android`). Android can't update it in place, so run `pnpm android:usb --replace` once. **This deletes the notes saved inside that old app on the phone.** After that, USB installs and GitHub Release installs update each other normally.

> [!NOTE]
> Don't use Android Studio's **Run ▶** button, the old root `app/` Kotlin project, or `expo run:android` to install Noteify for everyday use. Those make **debug/dev builds** that are different from the release app. (`pnpm --filter @noteify/mobile android:dev` is still there for live development with Metro.)

---

### 4.6 Releasing an Update (Keeps GitHub Releases & USB Installs in Sync)

The app version lives in **one place**: `apps/mobile/app.json` (`expo.version` + `android.versionCode`). Never edit it by hand. Use:

```bash
# 1. Commit your code changes first, then bump the version, commit, and tag:
pnpm release 2.3.0

# 2. Publish (GitHub Actions builds the APK and attaches it to the "v2.3.0" release):
git push origin main
git push origin v2.3.0

# 3. After the workflow finishes (~6–8 min), install that same APK over USB:
pnpm android:usb
```

What keeps the two install methods identical:
- **Same version everywhere:** `pnpm release` / `pnpm version:set` updates `app.json`, `versionCode` (`2.3.0` → `20300`, which always goes up so Android accepts the update), and every `package.json`. CI fails if anything drifts (`pnpm version:check`), and the release workflow fails if the git tag doesn't match `app.json`.
- **Same build:** CI and `pnpm android:usb:local` both run `scripts/android-build.mjs`.
- **Same private signing key:** Run `pnpm android:keystore:init` once on your computer to generate a private 4096-bit keystore in gitignored `apps/mobile/signing/` and copy its 4 values into **GitHub Repo → Settings → Secrets and variables → Actions** (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). Neither the keystore nor its passwords are ever committed to git.

> [!IMPORTANT]
> The first time you switch from the old public debug-signed APK (`v2.0.0`–`v2.3.1`) to your new privately signed APK, run `pnpm android:usb --replace` once (Android requires uninstalling the old signature before installing the privately signed app). After that, every USB install and GitHub Release download will update smoothly in place.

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
| `pnpm build:apk` | Build the signed release APK into `dist/noteify-android.apk` (same script as CI) |
| `pnpm android:usb` | Install the GitHub Release APK for the current version on a USB-connected phone |
| `pnpm android:usb:local` | Build locally (same as CI) and install over USB |
| `pnpm release <x.y.z>` | Bump the version everywhere, commit, and create the `v<x.y.z>` tag |
| `pnpm version:check` | Verify `app.json`, `versionCode`, and all `package.json` versions match |

### Common Fixes
- **Expo Go can't connect to `pnpm dev:mobile`:** Run `cd apps/mobile && npx expo start --tunnel` so Expo routes over HTTPS even on restricted Wi-Fi networks.
- **Android phones warn about "Unknown apps" when opening `.apk`:** Tap **Settings → Allow from this source** in Chrome/Files on Android (standard for direct `.apk` downloads outside the Play Store).
- **Reset Next.js or Metro cache:** Run `rm -rf apps/web/.next` (web) or `cd apps/mobile && npx expo start --clear` (mobile).
