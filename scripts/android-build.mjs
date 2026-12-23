#!/usr/bin/env node
// Builds the signed release APK identically on your laptop and on GitHub Actions.
//
// Signing (H-2 security fix — no keystore is committed to git):
// - Reads private release signing credentials from environment variables
//   (GitHub Actions Secrets: ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD,
//   ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD) OR local gitignored
//   `apps/mobile/signing/signing.env` (created via `pnpm android:keystore:init`).
// - Fails closed if no private signing key is configured, refusing to publish
//   an APK signed with the public debug keystore.
// - Pass `--allow-debug-key` only for throwaway local testing without a keystore.
//
// Output: dist/noteify-android.apk

import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  ANDROID_DIR,
  DIST_DIR,
  IS_WINDOWS,
  LOCAL_APK_PATH,
  MOBILE_DIR,
  SIGNING_KEYSTORE,
  fail,
  log,
  readAppVersion,
  run,
  sha256File,
} from './lib/android-common.mjs';

const SIGNING_ENV_PATH = join(MOBILE_DIR, 'signing', 'signing.env');
const allowDebugKey =
  process.argv.includes('--allow-debug-key') ||
  process.env.ALLOW_INSECURE_DEBUG_SIGNING === 'true';

/** Loads key=value pairs from gitignored apps/mobile/signing/signing.env if present. */
function loadLocalSigningEnv() {
  if (!existsSync(SIGNING_ENV_PATH)) return {};
  const parsed = {};
  for (const rawLine of readFileSync(SIGNING_ENV_PATH, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    if (key) parsed[key] = value;
  }
  return parsed;
}

/**
 * Resolves private release signing credentials from process.env (GitHub Secrets)
 * or local gitignored signing.env. Returns { env, cleanup } or null if unset.
 */
function resolvePrivateSigning() {
  const localEnv = loadLocalSigningEnv();
  const get = (k) => (process.env[k]?.trim() || localEnv[k]?.trim() || '');

  const keystoreBase64 = get('ANDROID_KEYSTORE_BASE64');
  const keystorePath = get('ANDROID_KEYSTORE_PATH') || (existsSync(SIGNING_KEYSTORE) ? SIGNING_KEYSTORE : '');
  const storePassword = get('ANDROID_KEYSTORE_PASSWORD');
  const keyAlias = get('ANDROID_KEY_ALIAS');
  const keyPassword = get('ANDROID_KEY_PASSWORD');

  const hasAny = Boolean(keystoreBase64 || keystorePath || storePassword || keyAlias || keyPassword);
  if (!hasAny) return null;

  const missing = [];
  if (!keystoreBase64 && !keystorePath) missing.push('ANDROID_KEYSTORE_BASE64 (or ANDROID_KEYSTORE_PATH)');
  if (!storePassword) missing.push('ANDROID_KEYSTORE_PASSWORD');
  if (!keyAlias) missing.push('ANDROID_KEY_ALIAS');
  if (!keyPassword) missing.push('ANDROID_KEY_PASSWORD');
  if (missing.length > 0) {
    fail(
      `Incomplete Android release signing configuration. Missing:\n  - ${missing.join('\n  - ')}\n` +
        `Run \`pnpm android:keystore:init\` locally or configure all 4 GitHub Actions Secrets.`
    );
  }

  let tempDir = null;
  let resolvedKeystoreFile = '';
  if (keystoreBase64) {
    tempDir = mkdtempSync(join(tmpdir(), 'noteify-signing-'));
    resolvedKeystoreFile = join(tempDir, 'release.keystore');
    writeFileSync(resolvedKeystoreFile, Buffer.from(keystoreBase64, 'base64'));
    if (!IS_WINDOWS) {
      try {
        chmodSync(resolvedKeystoreFile, 0o600);
      } catch {
        // Ignore on filesystems without POSIX permissions
      }
    }
  } else {
    resolvedKeystoreFile = resolve(keystorePath);
    if (!existsSync(resolvedKeystoreFile)) {
      fail(`ANDROID_KEYSTORE_PATH does not exist: ${resolvedKeystoreFile}`);
    }
  }

  return {
    gradleEnv: {
      NOTEIFY_RELEASE_STORE_FILE: resolvedKeystoreFile,
      NOTEIFY_RELEASE_STORE_PASSWORD: storePassword,
      NOTEIFY_RELEASE_KEY_ALIAS: keyAlias,
      NOTEIFY_RELEASE_KEY_PASSWORD: keyPassword,
    },
    cleanup: () => {
      if (tempDir) rmSync(tempDir, { recursive: true, force: true });
    },
  };
}

/**
 * Patches generated android/app/build.gradle so `buildTypes.release` uses a
 * dedicated `signingConfigs.release` reading credentials strictly from env vars.
 */
function configureReleaseSigningInGradle(gradlePath) {
  let content = readFileSync(gradlePath, 'utf8');
  if (!content.includes('signingConfigs {') || !content.includes('signingConfig signingConfigs.debug')) {
    fail('Unexpected android/app/build.gradle structure: could not locate signingConfigs block.');
  }

  const releaseSigningBlock = `    signingConfigs {
        release {
            storeFile file(System.getenv("NOTEIFY_RELEASE_STORE_FILE"))
            storePassword System.getenv("NOTEIFY_RELEASE_STORE_PASSWORD")
            keyAlias System.getenv("NOTEIFY_RELEASE_KEY_ALIAS")
            keyPassword System.getenv("NOTEIFY_RELEASE_KEY_PASSWORD")
        }`;

  content = content.replace('    signingConfigs {', releaseSigningBlock);

  // Replace only the release buildType's signingConfig (the second occurrence after debug)
  const releaseBlockIdx = content.indexOf('        release {');
  if (releaseBlockIdx === -1) {
    fail('Unexpected android/app/build.gradle structure: could not locate buildTypes.release block.');
  }
  const before = content.slice(0, releaseBlockIdx);
  const after = content
    .slice(releaseBlockIdx)
    .replace('signingConfig signingConfigs.debug', 'signingConfig signingConfigs.release');

  if (after === content.slice(releaseBlockIdx)) {
    fail('Could not switch buildTypes.release to signingConfigs.release in android/app/build.gradle.');
  }

  writeFileSync(gradlePath, `${before}${after}`, 'utf8');
}

const { version, versionCode } = readAppVersion();

// 1. Make sure every package.json / app.json agrees on the version.
run(process.execPath, [join('scripts', 'check-version.mjs')]);

// 2. Resolve private signing credentials BEFORE running a long Gradle build.
const signing = resolvePrivateSigning();
if (!signing && !allowDebugKey) {
  fail(
    `Refusing to build a release APK without a private signing keystore.\n` +
      `  • Why: Signing with the public debug keystore allows anyone to forge updates.\n` +
      `  • Local setup: run \`pnpm android:keystore:init\` once to create a private gitignored keystore.\n` +
      `  • GitHub Actions: add ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS,\n` +
      `    and ANDROID_KEY_PASSWORD under Repo → Settings → Secrets and variables → Actions.\n` +
      `  • For throwaway local testing only, pass \`--allow-debug-key\`.`
  );
}

log(
  `Building Noteify ${version} (versionCode ${versionCode}) release APK ` +
    `(${signing ? 'private release keystore' : 'INSECURE debug key — local test only'})...`
);

try {
  // 3. Build the shared package consumed by the mobile app.
  run('pnpm', ['--filter', '@noteify/shared', 'build']);

  // 4. Regenerate the native Android project from app.json from scratch (--clean),
  //    so stale native folders from older versions can never leak into the build.
  run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], {
    cwd: MOBILE_DIR,
    env: { CI: '1', EXPO_NO_GIT_STATUS: '1' },
  });

  // 5. Sanity-check that the generated native project picked up the right version.
  const gradlePath = join(ANDROID_DIR, 'app', 'build.gradle');
  const gradleFile = readFileSync(gradlePath, 'utf8');
  if (!gradleFile.includes(`versionName "${version}"`) || !gradleFile.includes(`versionCode ${versionCode}`)) {
    fail(`Generated android/app/build.gradle does not contain versionName "${version}" / versionCode ${versionCode}.`);
  }

  // 6. Wire private release signing into Gradle (passwords passed via env, never CLI args).
  if (signing) {
    configureReleaseSigningInGradle(gradlePath);
  }

  // 7. Compile the release APK (identical flags to CI).
  run(
    IS_WINDOWS ? 'gradlew.bat' : './gradlew',
    [
      ':app:assembleRelease',
      '-PreactNativeArchitectures=arm64-v8a,armeabi-v7a',
      '-Pandroid.enableMinifyInReleaseBuilds=false',
      '-Dorg.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m',
      '--max-workers=2',
      '--no-daemon',
    ],
    {
      cwd: ANDROID_DIR,
      env: signing ? signing.gradleEnv : undefined,
    }
  );

  const builtApk = join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (!existsSync(builtApk)) fail(`Gradle finished but ${builtApk} was not produced.`);
  mkdirSync(DIST_DIR, { recursive: true });
  copyFileSync(builtApk, LOCAL_APK_PATH);

  log(`✔ Built ${LOCAL_APK_PATH}`);
  log(`  version ${version} · versionCode ${versionCode} · sha256 ${sha256File(LOCAL_APK_PATH)}`);
} finally {
  signing?.cleanup();
}
