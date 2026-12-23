#!/usr/bin/env node
// Installs Noteify on an Android phone connected over USB debugging.
//
//   pnpm android:usb              Download the EXACT noteify-android.apk from the GitHub
//                                 Release matching apps/mobile/app.json (e.g. v2.3.0) and
//                                 install it -> byte-for-byte the same app as GitHub Releases.
//   pnpm android:usb:local        Build the APK on this computer with the same script CI uses
//                                 (scripts/android-build.mjs), then install it.
//
// Options (append after the command, e.g. `pnpm android:usb --replace`):
//   --tag v2.2.0     Install a specific GitHub Release instead of the app.json version
//   --apk <path>     Install a specific .apk file
//   --replace        Uninstall the existing Noteify first (needed once when the phone has
//                    the old v1.0 app or a dev build signed with a different key).
//                    ⚠ This deletes the notes stored inside the app on the phone.
//   --serial <id>    Pick a device when several phones/emulators are connected

import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ANDROID_PACKAGE,
  APK_ASSET_NAME,
  DIST_DIR,
  GITHUB_REPO,
  LOCAL_APK_PATH,
  ensureAdb,
  fail,
  log,
  readAppVersion,
  run,
  sha256File,
} from './lib/android-common.mjs';

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

const { tag: appTag } = readAppVersion();
const useLocalBuild = flag('--local');
const replace = flag('--replace');
const tag = option('--tag') ?? appTag;
let apkPath = option('--apk');

// ---------------------------------------------------------------------------
// 1. Get the APK
// ---------------------------------------------------------------------------
if (!apkPath && useLocalBuild) {
  run(process.execPath, [join('scripts', 'android-build.mjs')]);
  apkPath = LOCAL_APK_PATH;
}

let expectedReleaseSha256 = null;

async function fetchReleaseApkSha256(releaseTag) {
  try {
    const apiUrl = `https://api.github.com/repos/${GITHUB_REPO}/releases/tags/${encodeURIComponent(releaseTag)}`;
    const res = await fetch(apiUrl, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'noteify-android-installer' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const asset = Array.isArray(data.assets)
      ? data.assets.find((a) => a?.name === APK_ASSET_NAME)
      : null;
    if (typeof asset?.digest === 'string' && asset.digest.startsWith('sha256:')) {
      return asset.digest.slice('sha256:'.length).trim().toLowerCase();
    }
    const bodyMatch = /SHA-256:\s*`?([a-f0-9]{64})`?/i.exec(String(data.body ?? ''));
    return bodyMatch ? bodyMatch[1].toLowerCase() : null;
  } catch {
    return null;
  }
}

if (!apkPath) {
  const url = `https://github.com/${GITHUB_REPO}/releases/download/${tag}/${APK_ASSET_NAME}`;
  const dir = join(DIST_DIR, 'releases', tag);
  apkPath = join(dir, APK_ASSET_NAME);
  expectedReleaseSha256 = await fetchReleaseApkSha256(tag);

  const cachedValid =
    existsSync(apkPath) &&
    statSync(apkPath).size > 1_000_000 &&
    (!expectedReleaseSha256 || sha256File(apkPath).toLowerCase() === expectedReleaseSha256);

  if (cachedValid) {
    log(`Using cached GitHub Release APK for ${tag}: ${apkPath}`);
  } else {
    log(`Downloading ${tag} from GitHub Releases...`);
    log(url);
    const res = await fetch(url);
    if (res.status === 404) {
      fail(
        `GitHub Release ${tag} has no ${APK_ASSET_NAME} yet.\n` +
          `  • If you just pushed the tag, wait for the "Build & Release Android APK" workflow to finish (~6–8 min).\n` +
          `  • To publish it: git push origin ${tag}\n` +
          `  • Or build it on this computer instead: pnpm android:usb:local`
      );
    }
    if (!res.ok) fail(`Download failed (HTTP ${res.status}).`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(apkPath, Buffer.from(await res.arrayBuffer()));
  }
}

if (!existsSync(apkPath)) fail(`APK not found: ${apkPath}`);
const actualSha256 = sha256File(apkPath).toLowerCase();
log(`APK: ${apkPath}`);
log(`sha256 ${actualSha256}`);

if (expectedReleaseSha256) {
  if (actualSha256 !== expectedReleaseSha256) {
    fail(
      `APK integrity check failed!\n` +
        `  Expected SHA-256: ${expectedReleaseSha256}\n` +
        `  Actual SHA-256:   ${actualSha256}\n` +
        `  Delete ${apkPath} and re-run \`pnpm android:usb\`.`
    );
  }
  log('✔ Verified SHA-256 matches GitHub Release digest.');
}

// ---------------------------------------------------------------------------
// 2. Find the phone
// ---------------------------------------------------------------------------
const adb = await ensureAdb();
const serialArg = option('--serial') ?? process.env.ANDROID_SERIAL;
const adbRun = (args, opts = {}) =>
  run(adb, serialArg ? ['-s', serialArg, ...args] : args, { capture: true, allowFail: true, ...opts });

run(adb, ['start-server'], { capture: true, allowFail: true });
const devices = run(adb, ['devices'], { capture: true, allowFail: true })
  .stdout.split(/\r?\n/)
  .slice(1)
  .map((line) => line.trim().split(/\s+/))
  .filter(([id, state]) => id && state);

const ready = devices.filter(([, state]) => state === 'device');
if (devices.some(([, state]) => state === 'unauthorized')) {
  fail('Your phone is connected but not authorized. Unlock it and tap "Allow" on the USB debugging prompt, then run this again.');
}
if (ready.length === 0) {
  fail(
    'No Android phone detected over USB.\n' +
      '  • Use a data-capable USB cable and unlock the phone\n' +
      '  • Enable Developer options → USB debugging\n' +
      '  • Set the USB mode to "File transfer" if no prompt appears\n' +
      '  • Windows: some phones (Samsung, Xiaomi, ...) need the manufacturer USB driver'
  );
}
if (ready.length > 1 && !serialArg) {
  fail(`Several devices connected (${ready.map(([id]) => id).join(', ')}). Re-run with --serial <id>.`);
}
log(`Phone: ${serialArg ?? ready[0][0]}`);

// ---------------------------------------------------------------------------
// 3. Install
// ---------------------------------------------------------------------------
function installedVersion() {
  const dump = adbRun(['shell', 'dumpsys', 'package', ANDROID_PACKAGE]).stdout;
  const name = /versionName=(\S+)/.exec(dump)?.[1];
  const code = /versionCode=(\d+)/.exec(dump)?.[1];
  return name ? `${name} (versionCode ${code})` : null;
}

const before = installedVersion();
log(before ? `Currently installed: Noteify ${before}` : 'Noteify is not installed yet.');

if (replace && before) {
  log('--replace: uninstalling the existing Noteify (its on-phone data will be removed)...');
  adbRun(['uninstall', ANDROID_PACKAGE]);
}

log('Installing...');
const result = adbRun(['install', '-r', apkPath]);
if (result.status !== 0 || !/Success/.test(result.output)) {
  if (/INSTALL_FAILED_UPDATE_INCOMPATIBLE|signatures do not match/i.test(result.output)) {
    fail(
      `The Noteify on your phone (${before ?? 'unknown version'}) was signed with a different key —\n` +
        `  usually the old v1.0 app or a development build. Android cannot update it in place.\n` +
        `  Re-run with --replace to uninstall it first (this deletes notes stored in that app):\n\n` +
        `      pnpm android:usb --replace`
    );
  }
  if (/INSTALL_FAILED_VERSION_DOWNGRADE/i.test(result.output)) {
    fail(
      `Your phone has a NEWER Noteify (${before}) than this APK. Install a newer release, or re-run with --replace.`
    );
  }
  fail(`adb install failed:\n${result.output.trim()}`);
}

const after = installedVersion();
log(`✔ Installed Noteify ${after ?? ''}`);
adbRun(['shell', 'monkey', '-p', ANDROID_PACKAGE, '-c', 'android.intent.category.LAUNCHER', '1']);
log('Launched Noteify on your phone.');
