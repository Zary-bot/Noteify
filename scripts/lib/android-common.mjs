// Shared helpers for Noteify's Android build / USB install / versioning scripts.
// Pure Node.js (no extra dependencies) so the same scripts run on Windows
// PowerShell, macOS, Linux, and GitHub Actions.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const IS_WINDOWS = platform() === 'win32';
export const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MOBILE_DIR = join(ROOT_DIR, 'apps', 'mobile');
export const ANDROID_DIR = join(MOBILE_DIR, 'android');
export const APP_JSON_PATH = join(MOBILE_DIR, 'app.json');
export const DIST_DIR = join(ROOT_DIR, 'dist');
export const LOCAL_APK_PATH = join(DIST_DIR, 'noteify-android.apk');
export const SIGNING_KEYSTORE = join(MOBILE_DIR, 'signing', 'noteify-release.keystore');

export const GITHUB_REPO = 'Zary-bot/Noteify';
export const APK_ASSET_NAME = 'noteify-android.apk';
export const ANDROID_PACKAGE = 'com.noteify.app';

/** Files whose "version" field must always match apps/mobile/app.json. */
export const VERSIONED_PACKAGE_JSONS = [
  join(ROOT_DIR, 'package.json'),
  join(MOBILE_DIR, 'package.json'),
  join(ROOT_DIR, 'apps', 'web', 'package.json'),
  join(ROOT_DIR, 'packages', 'shared', 'package.json'),
];

export function log(msg) {
  console.log(`\x1b[36m[noteify]\x1b[0m ${msg}`);
}

export function fail(msg) {
  console.error(`\n\x1b[31m[noteify] ✖ ${msg}\x1b[0m\n`);
  process.exit(1);
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function writeJson(path, data) {
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

export function parseSemver(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version).trim().replace(/^v/, ''));
  if (!m) return null;
  const [major, minor, patch] = m.slice(1).map(Number);
  if (minor > 99 || patch > 99) return null;
  return { major, minor, patch };
}

/** 2.3.1 -> 20301. Always increases with the version, so Android accepts updates. */
export function versionCodeFor(version) {
  const v = parseSemver(version);
  if (!v) fail(`Invalid version "${version}". Use MAJOR.MINOR.PATCH (minor/patch ≤ 99), e.g. 2.3.0`);
  return v.major * 10000 + v.minor * 100 + v.patch;
}

/** Reads the single source of truth for the mobile app version. */
export function readAppVersion() {
  const appJson = readJson(APP_JSON_PATH);
  const version = appJson.expo?.version;
  const versionCode = appJson.expo?.android?.versionCode;
  if (!parseSemver(version)) fail(`apps/mobile/app.json has an invalid expo.version: "${version}"`);
  return { version, versionCode, tag: `v${version}` };
}

/**
 * Runs a command, streaming output. On Windows, `.cmd`/`.bat` shims (npx, pnpm,
 * gradlew.bat) need a shell; everything else (git, adb, node) runs directly so
 * paths with spaces such as `C:\Users\Jan Marius\...` are passed safely.
 */
const WINDOWS_SHELL_COMMANDS = new Set(['npx', 'pnpm', 'gradlew.bat']);

function quoteForCmd(arg) {
  return /[\s"&|<>^()%!]/.test(arg) ? `"${arg.replace(/"/g, '""')}"` : arg;
}

export function run(cmd, args, { cwd = ROOT_DIR, env, allowFail = false, capture = false } = {}) {
  const useShell = IS_WINDOWS && WINDOWS_SHELL_COMMANDS.has(cmd);
  const result = spawnSync(cmd, useShell ? args.map(quoteForCmd) : args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    shell: useShell,
    encoding: 'utf8',
  });
  if (result.error && !allowFail) fail(`Could not run "${cmd}": ${result.error.message}`);
  if (result.status !== 0 && !allowFail) {
    if (capture) process.stderr.write(`${result.stdout ?? ''}${result.stderr ?? ''}`);
    fail(`Command failed (${result.status}): ${cmd} ${args.join(' ')}`);
  }
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
}

export function sha256File(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

// ---------------------------------------------------------------------------
// adb discovery (auto-downloads Google's official platform-tools if missing)
// ---------------------------------------------------------------------------

const ADB_BIN = IS_WINDOWS ? 'adb.exe' : 'adb';
const LOCAL_TOOLS_DIR = join(ROOT_DIR, '.android-tools');

function adbCandidates() {
  const sdkRoots = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    IS_WINDOWS && process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Android', 'Sdk') : null,
    platform() === 'darwin' ? join(homedir(), 'Library', 'Android', 'sdk') : null,
    join(homedir(), 'Android', 'Sdk'),
    '/opt/android-sdk',
  ].filter(Boolean);
  return [
    join(LOCAL_TOOLS_DIR, 'platform-tools', ADB_BIN),
    ...sdkRoots.map((root) => join(root, 'platform-tools', ADB_BIN)),
  ];
}

function adbOnPath() {
  const probe = spawnSync(IS_WINDOWS ? 'where' : 'which', ['adb'], { encoding: 'utf8' });
  if (probe.status === 0) {
    const first = probe.stdout.split(/\r?\n/).find(Boolean);
    if (first) return first.trim();
  }
  return null;
}

async function downloadPlatformTools() {
  const os = IS_WINDOWS ? 'windows' : platform() === 'darwin' ? 'darwin' : 'linux';
  const url = `https://dl.google.com/android/repository/platform-tools-latest-${os}.zip`;
  log(`adb was not found. Downloading Google's official Android platform-tools (~7 MB)...`);
  log(url);
  const res = await fetch(url);
  if (!res.ok) fail(`Could not download platform-tools (HTTP ${res.status}). Install "Android SDK Platform-Tools" manually.`);
  mkdirSync(LOCAL_TOOLS_DIR, { recursive: true });
  const zipPath = join(LOCAL_TOOLS_DIR, 'platform-tools.zip');
  writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));
  rmSync(join(LOCAL_TOOLS_DIR, 'platform-tools'), { recursive: true, force: true });

  // Windows 10+ ships bsdtar (tar.exe) which extracts zip files; macOS/Linux usually have unzip.
  const extractors = IS_WINDOWS
    ? [['tar', ['-xf', zipPath, '-C', LOCAL_TOOLS_DIR]]]
    : [['unzip', ['-q', '-o', zipPath, '-d', LOCAL_TOOLS_DIR]], ['tar', ['-xf', zipPath, '-C', LOCAL_TOOLS_DIR]]];
  const ok = extractors.some(([cmd, args]) => spawnSync(cmd, args, { stdio: 'inherit' }).status === 0);
  rmSync(zipPath, { force: true });
  if (!ok) fail('Could not extract platform-tools.zip. Install "Android SDK Platform-Tools" manually.');
  const adb = join(LOCAL_TOOLS_DIR, 'platform-tools', ADB_BIN);
  if (!existsSync(adb)) fail('platform-tools downloaded but adb was not found inside it.');
  log(`adb installed locally at ${adb}`);
  return adb;
}

export async function ensureAdb() {
  const found = adbCandidates().find((p) => existsSync(p)) ?? adbOnPath();
  return found ?? (await downloadPlatformTools());
}
