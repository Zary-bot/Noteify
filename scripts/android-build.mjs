#!/usr/bin/env node
// Builds the signed release APK exactly the way GitHub Actions does.
// Used by BOTH `.github/workflows/android-release.yml` and `pnpm android:usb:local`,
// so a USB-installed local build and the GitHub Release APK come from the same
// code, the same build steps, the same version number, and the same signing key.
//
// Output: dist/noteify-android.apk

import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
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

const { version, versionCode } = readAppVersion();

// 1. Make sure every package.json / app.json agrees on the version.
run(process.execPath, [join('scripts', 'check-version.mjs')]);

log(`Building Noteify ${version} (versionCode ${versionCode}) release APK...`);

// 2. Build the shared package consumed by the mobile app.
run('pnpm', ['--filter', '@noteify/shared', 'build']);

// 3. Regenerate the native Android project from app.json from scratch (--clean),
//    so stale native folders from older versions can never leak into the build.
run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install'], {
  cwd: MOBILE_DIR,
  env: { CI: '1', EXPO_NO_GIT_STATUS: '1' },
});

// 4. Pin the signing key. The generated build.gradle signs release builds with
//    android/app/debug.keystore; we overwrite it with the committed keystore so
//    every machine (your laptop and GitHub Actions) signs with the same key and
//    Android accepts updates between USB installs and GitHub Release installs.
if (!existsSync(SIGNING_KEYSTORE)) fail(`Missing signing keystore: ${SIGNING_KEYSTORE}`);
copyFileSync(SIGNING_KEYSTORE, join(ANDROID_DIR, 'app', 'debug.keystore'));

// 5. Sanity-check that the generated native project picked up the right version.
const gradleFile = readFileSync(join(ANDROID_DIR, 'app', 'build.gradle'), 'utf8');
if (!gradleFile.includes(`versionName "${version}"`) || !gradleFile.includes(`versionCode ${versionCode}`)) {
  fail(`Generated android/app/build.gradle does not contain versionName "${version}" / versionCode ${versionCode}.`);
}

// 6. Compile the release APK (identical flags to CI).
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
  { cwd: ANDROID_DIR }
);

const builtApk = join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!existsSync(builtApk)) fail(`Gradle finished but ${builtApk} was not produced.`);
mkdirSync(DIST_DIR, { recursive: true });
copyFileSync(builtApk, LOCAL_APK_PATH);

log(`✔ Built ${LOCAL_APK_PATH}`);
log(`  version ${version} · versionCode ${versionCode} · sha256 ${sha256File(LOCAL_APK_PATH)}`);
