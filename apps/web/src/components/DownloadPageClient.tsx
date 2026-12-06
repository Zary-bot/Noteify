'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Moon,
  Smartphone,
  Sun,
  Terminal,
} from 'lucide-react';
import { useNoteify } from '@/context/NoteifyProvider';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ApkStatusResponse {
  localApkAvailable: boolean;
  fileSizeMb: string | null;
  directApkUrl: string | null;
  githubReleaseApkUrl: string;
  githubReleasesPageUrl: string;
}

export function DownloadPageClient() {
  const { resolvedTheme, toggleQuickTheme } = useNoteify();

  const [apkInfo, setApkInfo] = useState<ApkStatusResponse>({
    localApkAvailable: false,
    fileSizeMb: null,
    directApkUrl: null,
    githubReleaseApkUrl:
      'https://github.com/Zary-bot/Noteify/releases/latest/download/noteify-android.apk',
    githubReleasesPageUrl: 'https://github.com/Zary-bot/Noteify/releases',
  });
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [pwaInstalled, setPwaInstalled] = useState(false);

  useEffect(() => {
    fetch('/api/apk-status')
      .then((res) => res.json())
      .then((data: ApkStatusResponse) => setApkInfo(data))
      .catch(() => {});

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setPwaInstalled(true);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) {
      window.alert(
        'In Chrome/Edge, click the Install icon in the address bar. On iOS Safari, tap Share → "Add to Home Screen".'
      );
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setPwaInstalled(true);
    }
    setInstallPrompt(null);
  };

  const primaryApkHref = apkInfo.directApkUrl ?? apkInfo.githubReleaseApkUrl;

  return (
    <div>
      <header className="site-header">
        <div className="landing-container site-header-inner">
          <Link href="/" className="brand-link" id="download-brand-home">
            <span className="brand-mark">N</span>
            <span>Noteify</span>
          </Link>

          <div className="header-actions">
            <button
              type="button"
              id="download-theme-toggle"
              className="btn-icon"
              aria-label="Toggle color theme"
              onClick={() => void toggleQuickTheme()}
            >
              {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <Link href="/" className="btn btn-ghost btn-sm" id="download-back-home">
              <ArrowLeft size={15} /> Home
            </Link>
            <Link href="/app" className="btn btn-primary btn-sm" id="download-open-desk">
              Open Web Desk <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      <main className="landing-container" style={{ padding: '3.5rem 0 5rem' }}>
        <div style={{ maxWidth: '660px', marginBottom: '2.75rem' }}>
          <p className="eyebrow">Downloads & Installation</p>
          <h1 className="hero-title" style={{ fontSize: 'clamp(2.2rem, 4.5vw, 3.5rem)' }}>
            Install Noteify on Android, iOS, or your desktop.
          </h1>
          <p className="hero-lede">
            Choose the standalone Android APK for offline native device alarms, install
            the progressive web app on any screen, or test live via Expo Go.
          </p>
        </div>

        <div className="feature-columns">
          {/* 1. Android APK Card */}
          <section
            className="feature-article"
            style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.25rem' }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <span className="badge badge-coral">
                  <Smartphone size={13} /> Android 10+
                </span>
                <span className="mono-text" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  v2.0.0 {apkInfo.fileSizeMb ? `· ${apkInfo.fileSizeMb}` : ''}
                </span>
              </div>

              <h3>Android Standalone APK</h3>
              <p style={{ marginBottom: '1rem' }}>
                Full React Native build with offline SQLite storage, high-priority local
                notification channels, and optional Supabase cloud sync.
              </p>

              {apkInfo.localApkAvailable ? (
                <div
                  style={{
                    padding: '0.6rem 0.75rem',
                    borderRadius: '9px',
                    background: 'var(--accent-sage-soft)',
                    color: 'var(--accent-sage)',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <CheckCircle2 size={15} />
                  <span>Compiled APK ready for direct download ({apkInfo.fileSizeMb})</span>
                </div>
              ) : (
                <div
                  style={{
                    padding: '0.6rem 0.75rem',
                    borderRadius: '9px',
                    background: 'var(--bg-subtle)',
                    color: 'var(--text-secondary)',
                    fontSize: '0.79rem',
                  }}
                >
                  Downloads from <strong>GitHub Releases</strong> (or run{' '}
                  <code className="md-inline-code">pnpm build:apk</code> locally).
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gap: '0.55rem' }}>
              <a
                href={primaryApkHref}
                download={apkInfo.localApkAvailable ? 'noteify-android.apk' : undefined}
                id="direct-apk-download-btn"
                className="btn btn-primary"
                style={{ width: '100%' }}
              >
                <Download size={16} /> Download noteify-android.apk
              </a>
              <a
                href={apkInfo.githubReleasesPageUrl}
                target="_blank"
                rel="noopener noreferrer"
                id="github-releases-link"
                className="btn btn-secondary btn-sm"
                style={{ width: '100%' }}
              >
                View all GitHub Releases <ExternalLink size={13} />
              </a>
            </div>
          </section>

          {/* 2. Installable Web App (PWA) & iOS Home Screen */}
          <section
            className="feature-article"
            style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.25rem' }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <span className="badge badge-sage">
                  <Globe size={13} /> Desktop, iOS & Android
                </span>
                <span className="mono-text" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  PWA
                </span>
              </div>

              <h3>Install Web Desk</h3>
              <p style={{ marginBottom: '0.85rem' }}>
                Runs offline in IndexedDB with Service Worker caching and VAPID Web Push
                reminders—no app store required.
              </p>
              <ul style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.84rem', color: 'var(--text-secondary)', display: 'grid', gap: '0.35rem' }}>
                <li>
                  <strong>Chrome / Edge:</strong> Click Install below or in the address bar.
                </li>
                <li>
                  <strong>iPhone / iPad (Safari):</strong> Open <code>/app</code>, tap{' '}
                  <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
                </li>
              </ul>
            </div>

            <div style={{ display: 'grid', gap: '0.55rem' }}>
              <button
                type="button"
                id="install-pwa-btn"
                className="btn btn-secondary"
                style={{ width: '100%' }}
                onClick={() => void handleInstallPwa()}
              >
                {pwaInstalled ? 'Installed on Device' : 'Install Web App'}
              </button>
              <Link
                href="/app"
                id="open-web-desk-from-download"
                className="btn btn-ghost btn-sm"
                style={{ width: '100%' }}
              >
                Launch Web Desk in Browser →
              </Link>
            </div>
          </section>

          {/* 3. Expo Go & Local Developer Build */}
          <section
            className="feature-article"
            style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.25rem' }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
                <span className="badge badge-amber">
                  <Terminal size={13} /> Developer & iOS Preview
                </span>
                <span className="mono-text" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Expo SDK 58
                </span>
              </div>

              <h3>Run via Expo Go or Build CLI</h3>
              <p style={{ marginBottom: '0.85rem' }}>
                Preview instantly on physical iOS and Android phones during development,
                or compile your own signed APK from source:
              </p>

              <div
                className="mono-text"
                style={{
                  padding: '0.75rem',
                  borderRadius: '10px',
                  background: 'var(--bg-subtle)',
                  fontSize: '0.76rem',
                  lineHeight: 1.65,
                  color: 'var(--text-primary)',
                }}
              >
                <div># Live preview in Expo Go</div>
                <div>pnpm dev:mobile</div>
                <div style={{ marginTop: '0.4rem' }}># Build standalone APK</div>
                <div>pnpm build:apk</div>
              </div>
            </div>

            <a
              href="https://github.com/Zary-bot/Noteify/blob/main/SETUP.md"
              target="_blank"
              rel="noopener noreferrer"
              id="read-setup-guide-link"
              className="btn btn-secondary btn-sm"
              style={{ width: '100%' }}
            >
              Read full SETUP.md guide <ExternalLink size={13} />
            </a>
          </section>
        </div>
      </main>
    </div>
  );
}
