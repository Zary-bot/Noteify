#!/usr/bin/env node
// Sets the app version in ONE step everywhere it lives:
//   apps/mobile/app.json (expo.version + android.versionCode) and every package.json.
//
//   pnpm version:set 2.3.0
//   pnpm release 2.3.0      -> same, then commits and creates the v2.3.0 git tag

import {
  APP_JSON_PATH,
  VERSIONED_PACKAGE_JSONS,
  fail,
  log,
  parseSemver,
  readJson,
  run,
  versionCodeFor,
  writeJson,
} from './lib/android-common.mjs';

const args = process.argv.slice(2);
const doRelease = args.includes('--release');
const version = args.find((a) => !a.startsWith('--'))?.replace(/^v/, '');

if (!version || !parseSemver(version)) {
  fail('Usage: pnpm version:set <x.y.z>   or   pnpm release <x.y.z>   (example: pnpm release 2.3.0)');
}

const versionCode = versionCodeFor(version);
const tag = `v${version}`;

if (doRelease) {
  const dirty = run('git', ['status', '--porcelain'], { capture: true }).stdout.trim();
  if (dirty) fail('You have uncommitted changes. Commit them first, then run `pnpm release` again.');
  const tagExists = run('git', ['tag', '--list', tag], { capture: true }).stdout.trim();
  if (tagExists) fail(`Tag ${tag} already exists. Choose a higher version.`);
}

const appJson = readJson(APP_JSON_PATH);
appJson.expo.version = version;
appJson.expo.android = { ...appJson.expo.android, versionCode };
writeJson(APP_JSON_PATH, appJson);

for (const file of VERSIONED_PACKAGE_JSONS) {
  const pkg = readJson(file);
  pkg.version = version;
  writeJson(file, pkg);
}
log(`✔ Version set to ${version} (Android versionCode ${versionCode}).`);

if (doRelease) {
  run('git', ['add', APP_JSON_PATH, ...VERSIONED_PACKAGE_JSONS]);
  run('git', ['commit', '-m', `chore(release): ${tag}`]);
  run('git', ['tag', '-a', tag, '-m', `Noteify ${tag}`]);
  log(`✔ Committed and tagged ${tag}. Publish it to GitHub Releases with:`);
  console.log(`\n    git push origin main\n    git push origin ${tag}\n`);
  log('GitHub Actions then builds noteify-android.apk and attaches it to the release.');
  log(`After it finishes, install the identical APK over USB with: pnpm android:usb`);
}
