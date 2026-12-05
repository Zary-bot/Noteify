'use client';

import React from 'react';
import type { ThemeMode } from '@noteify/shared';
import { RefreshCw, X } from 'lucide-react';
import Link from 'next/link';
import { useNoteify } from '@/context/NoteifyProvider';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const {
    state,
    user,
    supabaseReady,
    notificationPermission,
    setThemeMode,
    requestNotifications,
    updatePreferences,
    syncNow,
    signOut,
  } = useNoteify();

  if (!open) return null;

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        version: '2.0.0',
        activities: state.activities.filter((a) => !a.deletedAt),
        categories: state.categories.filter((c) => !c.deletedAt),
        tags: state.tags.filter((t) => !t.deletedAt),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `noteify-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <p className="eyebrow">Preferences & Cloud Sync</p>
            <h2 id="settings-modal-title" className="serif-heading" style={{ margin: 0, fontSize: '1.6rem' }}>
              Desk settings
            </h2>
          </div>
          <button
            type="button"
            id="settings-modal-close"
            className="btn-icon"
            aria-label="Close settings"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="form-stack">
          {/* Appearance */}
          <section>
            <span className="field-label">Appearance</span>
            <div className="pill-row">
              {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  id={`theme-option-${mode}`}
                  className={`filter-pill ${state.preferences.theme === mode ? 'is-active' : ''}`}
                  onClick={() => void setThemeMode(mode)}
                >
                  {mode === 'light'
                    ? 'Warm Paper (Light)'
                    : mode === 'dark'
                    ? 'Warm Espresso (Dark)'
                    : 'Match System'}
                </button>
              ))}
            </div>
          </section>

          {/* Notifications & Reminder Defaults */}
          <section
            style={{
              padding: '1rem',
              borderRadius: '14px',
              background: 'var(--bg-subtle)',
              display: 'grid',
              gap: '0.65rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Browser & Web Push alerts</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Permission: <span className="mono-text">{notificationPermission}</span>
                </div>
              </div>
              {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
                <button
                  type="button"
                  id="settings-enable-notifications"
                  className="btn btn-primary btn-sm"
                  onClick={() => void requestNotifications()}
                >
                  Enable alerts
                </button>
              )}
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.87rem' }}>
              <input
                type="checkbox"
                checked={state.preferences.defaultDayReminder}
                onChange={(e) =>
                  void updatePreferences({ defaultDayReminder: e.target.checked })
                }
              />
              Default to 1-day-before reminder on new activities
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.87rem' }}>
              <input
                type="checkbox"
                checked={state.preferences.defaultHourReminder}
                onChange={(e) =>
                  void updatePreferences({ defaultHourReminder: e.target.checked })
                }
              />
              Default to 1-hour-before reminder on new activities
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.87rem' }}>
              <input
                type="checkbox"
                checked={state.preferences.pushRemindersEnabled}
                onChange={(e) =>
                  void updatePreferences({ pushRemindersEnabled: e.target.checked })
                }
              />
              Deliver Cloud Push reminders (Mobile FCM/APNs & Web Push)
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.87rem' }}>
              <input
                type="checkbox"
                checked={state.preferences.emailRemindersEnabled}
                onChange={(e) =>
                  void updatePreferences({ emailRemindersEnabled: e.target.checked })
                }
              />
              Send email reminders for upcoming deadlines when signed in
            </label>
          </section>

          {/* Account & Cloud Sync */}
          <section
            style={{
              padding: '1rem',
              borderRadius: '14px',
              border: '1px solid var(--border-subtle)',
              display: 'grid',
              gap: '0.7rem',
            }}
          >
            <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Account & Supabase Sync</div>
            {user ? (
              <>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Signed in as <strong>{user.email}</strong> · Status:{' '}
                  <span className="mono-text">{state.syncStatus}</span>
                  {state.outbox.length > 0 ? ` (${state.outbox.length} queued)` : ''}
                </p>
                <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    id="settings-sync-now"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void syncNow()}
                  >
                    <RefreshCw size={14} /> Sync now
                  </button>
                  <button
                    type="button"
                    id="settings-sign-out"
                    className="btn btn-danger btn-sm"
                    onClick={() => void signOut()}
                  >
                    Sign out
                  </button>
                </div>
              </>
            ) : (
              <>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Currently working in <strong>Offline Guest Mode</strong>. Your notes and deadlines
                  are stored safely in local IndexedDB on this browser.
                  {!supabaseReady &&
                    ' (Connect NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY to activate live cloud sync.)'}
                </p>
                <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
                  <Link href="/login" className="btn btn-primary btn-sm" onClick={onClose}>
                    Sign in & merge guest data
                  </Link>
                  <Link href="/signup" className="btn btn-secondary btn-sm" onClick={onClose}>
                    Create account
                  </Link>
                </div>
              </>
            )}
          </section>

          {/* Local Backup */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Portable JSON snapshot of your desk
            </span>
            <button
              type="button"
              id="export-backup-button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportJson}
            >
              Export JSON backup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
