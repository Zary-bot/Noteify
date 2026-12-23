'use client';

import React, { useRef, useState } from 'react';
import {
  COLOR_THEME_OPTIONS,
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_OPTIONS,
  FONT_SIZE_SCALES,
  isValidHexColor,
  normalizeHexColor,
  type ColorThemeId,
  type FontFamilyId,
  type FontSizeId,
  type NotificationSoundMode,
  type ThemeMode,
  type TimeFormat,
} from '@noteify/shared';
import {
  ChevronDown,
  ChevronUp,
  Palette,
  RefreshCw,
  RotateCcw,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useNoteify } from '@/context/NoteifyProvider';
import { playWebReminderSound } from '@/lib/notifications';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

const MAX_AUDIO_BYTES = 3 * 1024 * 1024; // 3 MB

function getPreviewFontStack(fontFamily: FontFamilyId): string {
  switch (fontFamily) {
    case 'sans':
      return 'var(--font-sans), "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
    case 'serif':
      return 'var(--font-serif), Georgia, Cambria, serif';
    case 'mono':
      return 'var(--font-mono), "JetBrains Mono", ui-monospace, monospace';
    default: {
      const opt = FONT_FAMILY_OPTIONS.find((item) => item.id === fontFamily);
      return opt?.webStack ?? 'system-ui, sans-serif';
    }
  }
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const {
    state,
    resolvedTheme,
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
  const [accentHexDraft, setAccentHexDraft] = useState<string | null>(null);
  const [bgHexDraft, setBgHexDraft] = useState<string | null>(null);
  const [showCustomColors, setShowCustomColors] = useState(false);

  if (!open) return null;

  const prefs = state.preferences;
  const activeAccentHex =
    prefs.customAccentColor ?? (resolvedTheme === 'dark' ? '#DDA73C' : '#C48F28');
  const activeBgHex =
    prefs.customBackgroundColor ?? (resolvedTheme === 'dark' ? '#101A14' : '#E4EBD2');
  const accentInputValue = accentHexDraft ?? activeAccentHex;
  const bgInputValue = bgHexDraft ?? activeBgHex;

  const handleSelectColorTheme = (themeId: ColorThemeId) => {
    setAccentHexDraft(null);
    setBgHexDraft(null);
    if (themeId === 'custom') {
      void updatePreferences({
        colorTheme: 'custom',
        customAccentColor: prefs.customAccentColor ?? activeAccentHex,
        customBackgroundColor: prefs.customBackgroundColor ?? activeBgHex,
      });
      return;
    }
    void updatePreferences({ colorTheme: themeId });
  };

  const handleAccentColorPick = (raw: string) => {
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      setAccentHexDraft(null);
      void updatePreferences({
        colorTheme: 'custom',
        customAccentColor: normalized,
      });
    }
  };

  const handleBgColorPick = (raw: string) => {
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      setBgHexDraft(null);
      void updatePreferences({
        colorTheme: 'custom',
        customBackgroundColor: normalized,
      });
    }
  };

  const handleResetIvoryGold = () => {
    setAccentHexDraft(null);
    setBgHexDraft(null);
    void updatePreferences({
      colorTheme: 'ivory-gold',
      customAccentColor: null,
      customBackgroundColor: null,
    });
  };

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
    void playWebReminderSound(prefs);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        version: '2.3.0',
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

  const previewScale = FONT_SIZE_SCALES[prefs.fontSize] ?? 1;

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
            <h2
              id="settings-modal-title"
              className="serif-heading"
              style={{ margin: 0, fontSize: '1.6rem' }}
            >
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
          {/* Appearance & Colors — Compact */}
          <section
            style={{
              padding: '0.85rem 0.95rem',
              borderRadius: '14px',
              border: '1px solid var(--border-subtle)',
              display: 'grid',
              gap: '0.65rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <Palette size={15} style={{ color: 'var(--accent-coral)' }} />
                <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                  Appearance & Colors
                </span>
              </div>
              <button
                type="button"
                id="settings-reset-ivory-gold"
                className="btn btn-ghost btn-sm"
                onClick={handleResetIvoryGold}
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>

            {/* Light / Dark / System */}
            <div className="pill-row">
              {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  id={`theme-option-${mode}`}
                  className={`filter-pill ${prefs.theme === mode ? 'is-active' : ''}`}
                  onClick={() => void setThemeMode(mode)}
                >
                  {mode === 'light' ? 'Light' : mode === 'dark' ? 'Dark' : 'System'}
                </button>
              ))}
            </div>

            {/* Compact Preset Color Pills */}
            <div className="pill-row">
              {COLOR_THEME_OPTIONS.filter((opt) => opt.id !== 'custom').map((opt) => {
                const isActive = prefs.colorTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    id={`color-theme-${opt.id}`}
                    className={`filter-pill ${isActive ? 'is-active' : ''}`}
                    onClick={() => handleSelectColorTheme(opt.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                    >
                      <span
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: '50%',
                          background: opt.previewCanvas,
                          border: '1px solid var(--border-strong)',
                          display: 'inline-block',
                        }}
                      />
                      <span
                        style={{
                          width: 11,
                          height: 11,
                          borderRadius: '50%',
                          background: opt.previewAccent,
                          marginLeft: -4,
                          display: 'inline-block',
                        }}
                      />
                    </span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Collapsible Custom Colors */}
            <button
              type="button"
              id="settings-toggle-custom-colors"
              className="btn btn-ghost btn-sm"
              aria-expanded={showCustomColors}
              onClick={() => setShowCustomColors((v) => !v)}
              style={{
                justifyContent: 'space-between',
                width: '100%',
                border: `1px solid ${
                  showCustomColors || prefs.colorTheme === 'custom'
                    ? 'var(--accent-coral)'
                    : 'var(--border-subtle)'
                }`,
                borderRadius: '10px',
                padding: '0.42rem 0.65rem',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center' }} aria-hidden="true">
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: '50%',
                      background: activeBgHex,
                      border: '1px solid var(--border-strong)',
                      display: 'inline-block',
                    }}
                  />
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: '50%',
                      background: activeAccentHex,
                      marginLeft: -4,
                      display: 'inline-block',
                    }}
                  />
                </span>
                <span>Custom colors</span>
              </span>
              {showCustomColors ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {showCustomColors && (
              <div className="form-row-2" style={{ paddingTop: '0.15rem' }}>
                <div>
                  <label className="field-label" htmlFor="custom-accent-hex">
                    Accent
                  </label>
                  <div className="color-picker-row">
                    <input
                      id="custom-accent-picker"
                      type="color"
                      className="color-swatch-input"
                      aria-label="Pick custom accent color"
                      value={activeAccentHex}
                      onChange={(e) => handleAccentColorPick(e.target.value)}
                    />
                    <input
                      id="custom-accent-hex"
                      className="input mono-text"
                      style={{ fontSize: '0.82rem', padding: '0.4rem 0.55rem' }}
                      value={accentInputValue}
                      placeholder="#C48F28"
                      onChange={(e) => {
                        const val = e.target.value;
                        setAccentHexDraft(val);
                        if (isValidHexColor(val)) {
                          const norm = normalizeHexColor(val);
                          if (norm) {
                            void updatePreferences({
                              colorTheme: 'custom',
                              customAccentColor: norm,
                            });
                          }
                        }
                      }}
                      onBlur={() => setAccentHexDraft(null)}
                    />
                  </div>
                </div>

                <div>
                  <label className="field-label" htmlFor="custom-bg-hex">
                    Background
                  </label>
                  <div className="color-picker-row">
                    <input
                      id="custom-bg-picker"
                      type="color"
                      className="color-swatch-input"
                      aria-label="Pick custom background color"
                      value={activeBgHex}
                      onChange={(e) => handleBgColorPick(e.target.value)}
                    />
                    <input
                      id="custom-bg-hex"
                      className="input mono-text"
                      style={{ fontSize: '0.82rem', padding: '0.4rem 0.55rem' }}
                      value={bgInputValue}
                      placeholder="#E4EBD2"
                      onChange={(e) => {
                        const val = e.target.value;
                        setBgHexDraft(val);
                        if (isValidHexColor(val)) {
                          const norm = normalizeHexColor(val);
                          if (norm) {
                            void updatePreferences({
                              colorTheme: 'custom',
                              customBackgroundColor: norm,
                            });
                          }
                        }
                      }}
                      onBlur={() => setBgHexDraft(null)}
                    />
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Typography: Font Family & Font Size */}
          <section
            style={{
              padding: '1rem',
              borderRadius: '14px',
              border: '1px solid var(--border-subtle)',
              display: 'grid',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <Type size={16} style={{ color: 'var(--accent-coral)' }} />
              <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                Fonts & Text Size
              </span>
            </div>

            <div>
              <span className="field-label">Font family</span>
              <div className="pill-row">
                {FONT_FAMILY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    id={`font-family-${opt.id}`}
                    className={`filter-pill ${prefs.fontFamily === opt.id ? 'is-active' : ''}`}
                    style={{ fontFamily: getPreviewFontStack(opt.id) }}
                    onClick={() => void updatePreferences({ fontFamily: opt.id as FontFamilyId })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="field-label">Font size</span>
              <div className="pill-row">
                {FONT_SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    id={`font-size-${opt.id}`}
                    className={`filter-pill ${prefs.fontSize === opt.id ? 'is-active' : ''}`}
                    onClick={() => void updatePreferences({ fontSize: opt.id as FontSizeId })}
                  >
                    {opt.label} ({Math.round(opt.scale * 100)}%)
                  </button>
                ))}
              </div>
            </div>

            <div
              className="font-preview-box"
              style={{ fontFamily: getPreviewFontStack(prefs.fontFamily) }}
            >
              <div
                style={{
                  fontWeight: 700,
                  fontSize: `${(1.02 * previewScale).toFixed(2)}rem`,
                  marginBottom: '0.2rem',
                }}
              >
                Live typography preview
              </div>
              <div
                style={{
                  fontSize: `${(0.86 * previewScale).toFixed(2)}rem`,
                  color: 'var(--text-secondary)',
                }}
              >
                Submit quarterly roadmap brief · Due tomorrow at{' '}
                {prefs.timeFormat === '24h' ? '14:30' : '2:30 PM'}
              </div>
            </div>
          </section>

          {/* Time Format */}
          <section>
            <span className="field-label">Time format</span>
            <div className="pill-row">
              {(
                [
                  { id: '12h', label: '12-Hour (2:30 PM)' },
                  { id: '24h', label: '24-Hour (14:30)' },
                ] as Array<{ id: TimeFormat; label: string }>
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  id={`time-format-${fmt.id}`}
                  className={`filter-pill ${prefs.timeFormat === fmt.id ? 'is-active' : ''}`}
                  onClick={() => void updatePreferences({ timeFormat: fmt.id })}
                >
                  {fmt.label}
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
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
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
                    label: prefs.customSoundName
                      ? `Custom (${prefs.customSoundName.slice(0, 18)})`
                      : 'Custom Sound',
                  },
                ] as Array<{ id: NotificationSoundMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  id={`sound-option-${opt.id}`}
                  className={`filter-pill ${
                    prefs.notificationSound === opt.id ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    if (opt.id === 'custom' && !prefs.customSoundUri) {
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
                {prefs.customSoundName
                  ? 'Replace custom sound'
                  : 'Add custom sound (.mp3, .wav, .ogg)'}
              </button>

              {prefs.customSoundName && (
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
                id="settings-bypass-mute-checkbox"
                type="checkbox"
                checked={prefs.bypassMute}
                onChange={(e) =>
                  void updatePreferences({ bypassMute: e.target.checked })
                }
              />
              Play sound even when muted (mobile alarm channel)
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.87rem' }}>
              <input
                type="checkbox"
                checked={prefs.defaultDayReminder}
                onChange={(e) =>
                  void updatePreferences({ defaultDayReminder: e.target.checked })
                }
              />
              Default to 1-day-before reminder on new activities
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.87rem' }}>
              <input
                type="checkbox"
                checked={prefs.defaultHourReminder}
                onChange={(e) =>
                  void updatePreferences({ defaultHourReminder: e.target.checked })
                }
              />
              Default to 1-hour-before reminder on new activities
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.87rem' }}>
              <input
                type="checkbox"
                checked={prefs.pushRemindersEnabled}
                onChange={(e) =>
                  void updatePreferences({ pushRemindersEnabled: e.target.checked })
                }
              />
              Deliver Cloud Push reminders (Mobile FCM/APNs & Web Push)
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.87rem' }}>
              <input
                type="checkbox"
                checked={prefs.emailRemindersEnabled}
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
