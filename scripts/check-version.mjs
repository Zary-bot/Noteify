#!/usr/bin/env node
// Verifies that the app version is consistent everywhere.
//
//   node scripts/check-version.mjs            -> checks app.json, versionCode & package.json files
//   node scripts/check-version.mjs v2.3.0     -> additionally checks that the git tag matches
//
// GitHub Actions runs this before publishing a release so a tag can never
// publish an APK whose in-app version differs from the release name.

import {
  VERSIONED_PACKAGE_JSONS,
  ROOT_DIR,
  fail,
  log,
  readAppVersion,
  readJson,
  versionCodeFor,
} from './lib/android-common.mjs';
import { relative } from 'node:path';

const { version, versionCode, tag } = readAppVersion();
const problems = [];

const expectedCode = versionCodeFor(version);
if (versionCode !== expectedCode) {
  problems.push(`apps/mobile/app.json android.versionCode is ${versionCode}, expected ${expectedCode} for ${version}`);
}

for (const file of VERSIONED_PACKAGE_JSONS) {
  const pkgVersion = readJson(file).version;
  if (pkgVersion !== version) {
    problems.push(`${relative(ROOT_DIR, file)} version is ${pkgVersion}, expected ${version}`);
  }
}

const tagArg = process.argv[2];
if (tagArg && tagArg.startsWith('v') && tagArg !== tag) {
  problems.push(`git tag ${tagArg} does not match apps/mobile/app.json version (${tag})`);
}

if (problems.length) {
  fail(`Version mismatch:\n  - ${problems.join('\n  - ')}\n\nFix it with: pnpm version:set <x.y.z>`);
}
log(`✔ Version ${version} (versionCode ${versionCode}) is consistent${tagArg ? ` with tag ${tagArg}` : ''}.`);
