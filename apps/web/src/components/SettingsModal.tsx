'use client';

import React, { useRef, useState } from 'react';
import type { NotificationSoundMode, ThemeMode } from '@noteify/shared';
import { RefreshCw, Upload, Volume2, X } from 'lucide-react';
import Link from 'next/link';
import { useNoteify } from '@/context/NoteifyProvider';
import { playWebReminderSound } from '@/lib/notifications';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const MAX_AUDIO_BYTES = 3 * 1024 * 1024; // 3 MB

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

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [soundNotice, setSoundNotice] = useState<string | null>(null);

  if (!open) return null;

  const handleUploadCustomSound = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSoundNotice(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_AUDIO_BYTES) {
      setSoundNotice('Please choose an audio clip under 3 MB (e.g. a short .mp3 or .wav chime).');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUri = typeof reader.result === 'string' ? reader.result : null;
      if (dataUri) {
        void updatePreferences({
          notificationSound: 'custom',
          customSoundName: file.name,
          customSoundUri: dataUri,
        });
        setSoundNotice(`Saved custom sound: ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTestSound = () => {
    void playWebReminderSound(state.preferences);
  };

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

          {/* Notification Sound */}
          <section
            style={{
              padding: '1rem',
              borderRadius: '14px',
              border: '1px solid var(--border-subtle)',
              display: 'grid',
              gap: '0.7rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Notification sound</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Uses system default out of the box, or upload your own custom audio tone
                </div>
              </div>
              <button
                type="button"
                id="settings-test-sound-btn"
                className="btn btn-secondary btn-sm"
                onClick={handleTestSound}
              >
                <Volume2 size={14} /> Test sound
              </button>
            </div>

            <div className="pill-row">
              {(
                [
                  { id: 'system', label: 'System Default' },
                  { id: 'signature', label: 'Signature Chime (2.6s)' },
                  {
                    id: 'custom',
                    label: state.preferences.customSoundName
                      ? `Custom (${state.preferences.customSoundName.slice(0, 18)})`
                      : 'Custom Sound',
                  },
                ] as Array<{ id: NotificationSoundMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`sound-option-${opt.id}`}
                  className={`filter-pill ${
                    state.preferences.notificationSound === opt.id ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    if (opt.id === 'custom' && !state.preferences.customSoundUri) {
                      fileInputRef.current?.click();
                      return;
                    }
                    void updatePreferences({ notificationSound: opt.id });
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
              <input
                ref={fileInputRef}
                id="custom-sound-file-input"
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a"
                style={{ display: 'none' }}
                onChange={handleUploadCustomSound}
              />
              <button
                type="button"
                id="upload-custom-sound-btn"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />{' '}
                {state.preferences.customSoundName
                  ? 'Replace custom sound'
                  : 'Add custom sound (.mp3, .wav, .ogg)'}
              </button>

              {state.preferences.customSoundName && (
                <button
                  type="button"
                  id="clear-custom-sound-btn"
                  className="btn btn-ghost btn-sm"
                  onClick={() =>
                    void updatePreferences({
                      notificationSound: 'system',
                      customSoundName: null,
                      customSoundUri: null,
                    })
                  }
                >
                  Reset to default
                </button>
              )}
            </div>

            {soundNotice && (
              <div style={{ fontSize: '0.78rem', color: 'var(--accent-sage)', fontWeight: 600 }}>
                {soundNotice}
              </div>
            )}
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
