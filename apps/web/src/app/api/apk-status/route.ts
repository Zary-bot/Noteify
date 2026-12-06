import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_GITHUB_RELEASE_APK =
  'https://github.com/Zary-bot/Noteify/releases/latest/download/noteify-android.apk';
const GITHUB_RELEASES_PAGE = 'https://github.com/Zary-bot/Noteify/releases';

export async function GET() {
  const configuredUrl = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim() ?? '';
  const localApkFsPath = path.join(
    process.cwd(),
    'public',
    'downloads',
    'noteify-android.apk'
  );

  let localApkAvailable = false;
  let fileSizeMb: string | null = null;

  try {
    const stat = fs.statSync(localApkFsPath);
    if (stat.isFile() && stat.size > 0) {
      localApkAvailable = true;
      fileSizeMb = `${(stat.size / (1024 * 1024)).toFixed(1)} MB`;
    }
  } catch {
    localApkAvailable = false;
  }

  const directApkUrl = localApkAvailable
    ? '/downloads/noteify-android.apk'
    : configuredUrl && !configuredUrl.startsWith('/downloads/')
    ? configuredUrl
    : null;

  return NextResponse.json({
    localApkAvailable,
    fileSizeMb,
    directApkUrl,
    githubReleaseApkUrl: DEFAULT_GITHUB_RELEASE_APK,
    githubReleasesPageUrl: GITHUB_RELEASES_PAGE,
  });
}
