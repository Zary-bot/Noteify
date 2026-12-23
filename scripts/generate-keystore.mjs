#!/usr/bin/env node
// Generates a private 4096-bit RSA PKCS12 release keystore for Noteify inside
// gitignored `apps/mobile/signing/`, writes `signing.env` (for local `pnpm build:apk`),
// and writes `keystore.base64.txt` so you can paste the 4 values into GitHub Actions Secrets.
//
// Usage:
//   pnpm android:keystore:init
//   pnpm android:keystore:init --force   (overwrite existing local keystore)

import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  IS_WINDOWS,
  MOBILE_DIR,
  SIGNING_KEYSTORE,
  fail,
  log,
  run,
} from './lib/android-common.mjs';

const SIGNING_DIR = join(MOBILE_DIR, 'signing');
const SIGNING_ENV = join(SIGNING_DIR, 'signing.env');
const BASE64_OUT = join(SIGNING_DIR, 'keystore.base64.txt');
const KEY_ALIAS = 'noteify-release';
const force = process.argv.includes('--force');

if (existsSync(SIGNING_KEYSTORE) && !force) {
  fail(
    `A private keystore already exists at ${SIGNING_KEYSTORE}.\n` +
      `  • Keeping it safe so you don't accidentally lose your signing key.\n` +
      `  • Pass --force only if you intentionally want to replace it.`
  );
}

mkdirSync(SIGNING_DIR, { recursive: true });

const storePassword = randomBytes(24).toString('base64url');
// PKCS12 keystores require store and key passwords to match (keytool ignores a separate -keypass).
const keyPassword = storePassword;

log('Generating private 4096-bit RSA Android release keystore (valid 25 years)...');
run('keytool', [
  '-genkeypair',
  '-v',
  '-storetype',
  'PKCS12',
  '-keystore',
  SIGNING_KEYSTORE,
  '-alias',
  KEY_ALIAS,
  '-keyalg',
  'RSA',
  '-keysize',
  '4096',
  '-validity',
  '9125',
  '-storepass',
  storePassword,
  '-keypass',
  keyPassword,
  '-dname',
  'CN=Noteify Release, OU=Mobile, O=Noteify, L=Manila, C=PH',
]);

const base64 = readFileSync(SIGNING_KEYSTORE).toString('base64');

const envContent = [
  '# Gitignored local Android release signing config (NEVER commit this file!)',
  `ANDROID_KEYSTORE_PATH=${SIGNING_KEYSTORE}`,
  `ANDROID_KEYSTORE_PASSWORD=${storePassword}`,
  `ANDROID_KEY_ALIAS=${KEY_ALIAS}`,
  `ANDROID_KEY_PASSWORD=${keyPassword}`,
  '',
].join('\n');

writeFileSync(SIGNING_ENV, envContent, 'utf8');
writeFileSync(BASE64_OUT, `${base64}\n`, 'utf8');

if (!IS_WINDOWS) {
  try {
    chmodSync(SIGNING_KEYSTORE, 0o600);
    chmodSync(SIGNING_ENV, 0o600);
    chmodSync(BASE64_OUT, 0o600);
  } catch {
    // Ignore permission errors on filesystems without POSIX modes
  }
}

log('✔ Private release keystore created (gitignored):');
log(`  Keystore:   ${SIGNING_KEYSTORE}`);
log(`  Local env:  ${SIGNING_ENV}`);
log(`  Base64:     ${BASE64_OUT}`);
console.log(`
Next step — add these 4 secrets in GitHub:
  Repo → Settings → Secrets and variables → Actions → New repository secret

  1. ANDROID_KEYSTORE_BASE64    → paste the contents of apps/mobile/signing/keystore.base64.txt
  2. ANDROID_KEYSTORE_PASSWORD  → copy from apps/mobile/signing/signing.env
  3. ANDROID_KEY_ALIAS          → ${KEY_ALIAS}
  4. ANDROID_KEY_PASSWORD       → copy from apps/mobile/signing/signing.env

Keep a backup of apps/mobile/signing/noteify-release.keystore and signing.env in a password manager!
`);
