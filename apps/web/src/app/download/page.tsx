import type { Metadata } from 'next';
import { DownloadPageClient } from '@/components/DownloadPageClient';

export const metadata: Metadata = {
  title: 'Download App',
  description:
    'Download the Noteify Android APK, install the offline-first PWA, or preview on iOS and Android with Expo Go.',
};

export default function DownloadPage() {
  return <DownloadPageClient />;
}
