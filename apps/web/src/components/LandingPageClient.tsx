'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  Cloud,
  Download,
  Moon,
  Plus,
  Smartphone,
  Sun,
} from 'lucide-react';
import { formatDeadlineDisplay, formatRelativeDeadline } from '@noteify/shared';
import { useNoteify } from '@/context/NoteifyProvider';

export function LandingPageClient() {
  const {
    state,
    resolvedTheme,
    user,
    toggleQuickTheme,
    saveActivity,
    toggleComplete,
  } = useNoteify();

  const [quickTitle, setQuickTitle] = useState('');

  const activeItems = state.activities
    .filter((a) => !a.deletedAt && !a.archived)
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
    .slice(0, 3);

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    const tomorrow = new Date(Date.now() + 24 * 3_600_000).toISOString();
    await saveActivity({
      title: quickTitle.trim(),
      deadline: tomorrow,
      priority: 'high',
      categoryId: state.categories[0]?.id ?? null,
      dayReminder: true,
      hourReminder: true,
    });
    setQuickTitle('');
  };

  const configuredApkUrl = process.env.NEXT_PUBLIC_ANDROID_APK_URL?.trim();
  const [apkHref, setApkHref] = useState<string>(
    configuredApkUrl && !configuredApkUrl.startsWith('/downloads/')
      ? configuredApkUrl
      : '/download'
  );
  const [isDirectLocalApk, setIsDirectLocalApk] = useState(false);

  React.useEffect(() => {
    fetch('/api/apk-status')
      .then((res) => res.json())
      .then((data: { localApkAvailable?: boolean; directApkUrl?: string | null }) => {
        if (data.localApkAvailable && data.directApkUrl) {
          setApkHref(data.directApkUrl);
          setIsDirectLocalApk(true);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div>
      <header className="site-header">
        <div className="landing-container site-header-inner">
          <Link href="/" className="brand-link" id="nav-brand-link">
            <span className="brand-mark">N</span>
            <span>Noteify</span>
          </Link>

          <nav className="site-nav" aria-label="Primary">
            <a href="#features" id="nav-features-link">Features</a>
            <a href="#workflow" id="nav-workflow-link">Sync & Offline</a>
            <a href="#download" id="nav-download-link">Mobile App</a>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              id="landing-theme-toggle"
              className="btn-icon"
              aria-label="Toggle color theme"
              title="Switch light and dark theme"
              onClick={() => void toggleQuickTheme()}
            >
              {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            {user ? (
              <Link href="/app" id="header-open-desk-authed" className="btn btn-primary btn-sm">
                Open Desk <ArrowRight size={15} />
              </Link>
            ) : (
              <>
                <Link href="/login" id="header-signin-link" className="btn btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link href="/app" id="header-open-desk-link" className="btn btn-primary btn-sm">
                  Open Web App
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Editorial Hero */}
        <section className="landing-container hero-section">
          <div>
            <p className="eyebrow">Personal deadline desk · Web, Android & iOS</p>
            <h1 className="hero-title">
              Keep the important dates close, across every screen.
            </h1>
            <p className="hero-lede">
              Plan an activity once with rich Markdown notes, subtasks, priorities, and
              recurring schedules. Noteify works 100% offline from the first second—and
              syncs across your phone and browser whenever you sign in.
            </p>

            <div className="hero-cta-row">
              <Link href="/app" id="hero-open-webapp-cta" className="btn btn-primary">
                Open Web Desk — No Login Needed <ArrowRight size={16} />
              </Link>
              <a href="#download" id="hero-download-app-cta" className="btn btn-secondary">
                <Smartphone size={16} /> Get Mobile App
              </a>
            </div>

            <div className="hero-footnotes">
              <span>
                <Bell size={14} /> 1-day, 1-hour & custom alerts
              </span>
              <span>
                <Cloud size={14} /> Instant guest-to-cloud merge
              </span>
              <span>
                <Calendar size={14} /> Month calendar & timeline
              </span>
            </div>
          </div>

          {/* Live Interactive Desk Preview */}
          <aside className="desk-preview-card" aria-label="Interactive desk preview">
            <div className="desk-preview-header">
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>
                  Live local desk
                </p>
                <strong style={{ fontSize: '1.02rem' }}>Try adding a deadline right here</strong>
              </div>
              <Link href="/app" className="badge badge-coral">
                Full view →
              </Link>
            </div>

            <form id="landing-quick-add-form" className="desk-quick-form" onSubmit={handleQuickCreate}>
              <input
                id="landing-quick-input"
                className="input"
                placeholder="e.g. Send design handoff tomorrow..."
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
              />
              <button type="submit" id="landing-quick-submit" className="btn btn-primary">
                <Plus size={16} /> Add
              </button>
            </form>

            <div className="desk-preview-list">
              {activeItems.length > 0 ? (
                activeItems.map((act) => {
                  const rel = formatRelativeDeadline(act.deadline);
                  return (
                    <div key={act.id} className="desk-sample-item">
                      <button
                        type="button"
                        className={`check-circle ${act.completed ? 'is-checked' : ''}`}
                        onClick={() => void toggleComplete(act.id)}
                        aria-label="Mark complete"
                      >
                        {act.completed && <Check size={13} />}
                      </button>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: '0.92rem',
                            textDecoration: act.completed ? 'line-through' : 'none',
                          }}
                        >
                          {act.title}
                        </div>
                        <div className="mono-text" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                          {formatDeadlineDisplay(act.deadline)} · {rel.text}
                        </div>
                      </div>
                      <span className="badge badge-sage">{act.priority}</span>
                    </div>
                  );
                })
              ) : (
                <>
                  <div className="desk-sample-item">
                    <span className="check-circle" aria-hidden="true" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                        Finalize Q4 product architecture brief
                      </div>
                      <div className="mono-text" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                        Tomorrow, 5:00 PM · Reminders: 1d & 1h before
                      </div>
                    </div>
                    <span className="badge badge-coral">urgent</span>
                  </div>
                  <div className="desk-sample-item">
                    <span className="check-circle is-checked" aria-hidden="true">
                      <Check size={13} />
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem', textDecoration: 'line-through', opacity: 0.7 }}>
                        Weekly studio sprint review
                      </div>
                      <div className="mono-text" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                        Repeats weekly · 3/3 subtasks done
                      </div>
                    </div>
                    <span className="badge badge-sage">weekly</span>
                  </div>
                </>
              )}
            </div>
          </aside>
        </section>

        {/* Core Capabilities */}
        <section id="features" className="landing-container editorial-section">
          <div className="section-heading-block">
            <p className="eyebrow">Built for calm reliability</p>
            <h2 className="section-title">
              Everything a deadline needs, without workspace bloat.
            </h2>
            <p className="section-subtitle">
              Noteify pairs the speed of an offline notebook with the reach of cloud push
              notifications, structured subtasks, and a clear horizon calendar.
            </p>
          </div>

          <div className="feature-columns">
            <article className="feature-article">
              <span className="feature-index">01 / RICH CONTEXT</span>
              <h3>Markdown notes, subtasks & tags</h3>
              <p>
                Attach Markdown notes, checklists, priority levels, color-coded categories,
                and <code>#tags</code> directly to every deadline—then find anything with
                instant full-text filtering.
              </p>
            </article>

            <article className="feature-article" id="workflow">
              <span className="feature-index">02 / OFFLINE-FIRST SYNC</span>
              <h3>Start offline. Sync when ready.</h3>
              <p>
                Every action saves immediately to IndexedDB on the web and SQLite on mobile.
                Sign in with Email or Google anytime to merge your guest desk and sync
                live via Supabase Realtime.
              </p>
            </article>

            <article className="feature-article">
              <span className="feature-index">03 / MULTI-CHANNEL ALERTS</span>
              <h3>Reminders that actually reach you</h3>
              <p>
                Combine 1-day, 1-hour, and custom offsets with recurring schedules. Receive
                offline native phone alarms alongside Cloud Push (FCM/APNs), Web Push, and
                Email alerts.
              </p>
            </article>
          </div>
        </section>

        {/* Mobile App Download Section */}
        <section id="download" className="landing-container editorial-section">
          <div className="download-panel">
            <div>
              <p className="eyebrow">Mobile + Web Ecosystem</p>
              <h2 className="section-title">
                Carry Noteify in your pocket on Android & iOS.
              </h2>
              <p className="section-subtitle" style={{ maxWidth: '500px' }}>
                Built with Expo & React Native on the exact same TypeScript sync engine as
                the web desk. Native local alarms fire reliably even when your phone is
                completely offline or in airplane mode.
              </p>
              <div style={{ marginTop: '1.6rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <a
                  href={apkHref}
                  download={isDirectLocalApk ? 'noteify-android.apk' : undefined}
                  id="download-android-apk-btn"
                  className="btn btn-primary"
                >
                  <Download size={16} /> Download for Android
                </a>
                <Link href="/download" id="all-install-options-btn" className="btn btn-secondary">
                  All Download Options
                </Link>
              </div>
            </div>

            <div className="platform-cards">
              <div className="platform-card">
                <div>
                  <strong style={{ display: 'block', fontSize: '0.96rem' }}>
                    Noteify for Android & iOS
                  </strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Expo React Native · Offline SQLite + Native Alarms
                  </span>
                </div>
                <Link href="/download" className="badge badge-coral">
                  v2.0 · APK
                </Link>
              </div>

              <div className="platform-card">
                <div>
                  <strong style={{ display: 'block', fontSize: '0.96rem' }}>
                    Noteify Web & Installable PWA
                  </strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Next.js · IndexedDB + VAPID Web Push
                  </span>
                </div>
                <Link href="/app" className="btn btn-secondary btn-sm">
                  Open
                </Link>
              </div>

              <div className="platform-card">
                <div>
                  <strong style={{ display: 'block', fontSize: '0.96rem' }}>
                    Cloud Sync & Email Reminders
                  </strong>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Supabase Auth (Email + Google) · PostgreSQL RLS
                  </span>
                </div>
                <Link href="/signup" className="btn btn-ghost btn-sm">
                  Sign up →
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-container site-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <span className="brand-mark" style={{ width: 24, height: 24, fontSize: '0.85rem', borderRadius: 7 }}>
            N
          </span>
          <span>Noteify · Personal Deadline Desk</span>
        </div>
        <div style={{ display: 'flex', gap: '1.25rem' }}>
          <Link href="/app">Web App</Link>
          <Link href="/login">Sign in</Link>
          <Link href="/signup">Create Account</Link>
        </div>
      </footer>
    </div>
  );
}
