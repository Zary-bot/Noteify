import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  COLOR_THEME_OPTIONS,
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_OPTIONS,
  formatTimeDisplay,
  normalizeHexColor,
  type NotificationSoundMode,
  type ThemeMode,
  type TimeFormat,
} from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';
import { SpringPressable } from '../components/IosMotion';
import {
  openAndroidSystemSoundPicker,
  triggerImmediateTestNotification,
} from '../lib/notifications';
import { useKeyboardInset } from '../hooks/useKeyboardInset';

interface SettingsScreenProps {
  onOpenAuth: () => void;
}

const ACCENT_SWATCHES = [
  '#C48F28', // Gold
  '#1B5E32', // Deep Forest
  '#D97757', // Coral
  '#2563EB', // Cobalt
  '#C44569', // Berry Rose
  '#0F766E', // Jade Teal
  '#7C3AED', // Royal Violet
  '#EA580C', // Warm Amber
] as const;

const BACKGROUND_SWATCHES = [
  '#E4EBD2', // Ivory Green
  '#F7F4EF', // Warm Cream
  '#E8EFF5', // Ocean Mist
  '#F6ECEE', // Rose Linen
  '#E2EFEA', // Mint Jade
  '#101A14', // Forest Obsidian
  '#171513', // Warm Espresso
  '#0E1722', // Deep Slate
] as const;

export function SettingsScreen({ onOpenAuth }: SettingsScreenProps) {
  const {
    state,
    palette,
    fontFamily,
    scaled,
    user,
    supabaseReady,
    alarmsGranted,
    requestAlarmsPermission,
    setThemeMode,
    updatePreferences,
    syncNow,
    signOut,
  } = useMobileNoteify();

  const keyboardHeight = useKeyboardInset();
  const [soundStatus, setSoundStatus] = useState<string | null>(null);
  const [accentHexInput, setAccentHexInput] = useState(
    state.preferences.customAccentColor ?? ''
  );
  const [bgHexInput, setBgHexInput] = useState(
    state.preferences.customBackgroundColor ?? ''
  );
  const [hexError, setHexError] = useState<string | null>(null);

  useEffect(() => {
    setAccentHexInput(state.preferences.customAccentColor ?? '');
  }, [state.preferences.customAccentColor]);

  useEffect(() => {
    setBgHexInput(state.preferences.customBackgroundColor ?? '');
  }, [state.preferences.customBackgroundColor]);

  const guestItemsCount = state.activities.filter(
    (a) => !a.deletedAt && !a.userId
  ).length;

  const presetThemes = COLOR_THEME_OPTIONS.filter((opt) => opt.id !== 'custom');
  const timeFormat: TimeFormat = state.preferences.timeFormat ?? '12h';
  const bypassMute = state.preferences.bypassMute ?? true;
  const sampleNowIso = new Date().toISOString();

  const handlePickCustomSoundFile = async () => {
    setSoundStatus(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) return;
      const picked = result.assets[0];

      await updatePreferences({
        notificationSound: 'custom',
        customSoundName: picked.name,
        customSoundUri: picked.uri,
      });
      setSoundStatus(`Selected custom sound: ${picked.name}`);
    } catch {
      setSoundStatus('Could not load the selected audio file.');
    }
  };

  const handleApplyAccentHex = (raw: string) => {
    setAccentHexInput(raw);
    if (!raw.trim()) {
      setHexError(null);
      void updatePreferences({ customAccentColor: null });
      return;
    }
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      setHexError(null);
      void updatePreferences({
        colorTheme: 'custom',
        customAccentColor: normalized,
      });
    } else if (raw.trim().length >= 4) {
      setHexError('Enter a valid hex color like #C48F28');
    }
  };

  const handleApplyBgHex = (raw: string) => {
    setBgHexInput(raw);
    if (!raw.trim()) {
      setHexError(null);
      void updatePreferences({ customBackgroundColor: null });
      return;
    }
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      setHexError(null);
      void updatePreferences({
        colorTheme: 'custom',
        customBackgroundColor: normalized,
      });
    } else if (raw.trim().length >= 4) {
      setHexError('Enter a valid hex color like #E4EBD2');
    }
  };

  const handleResetToIvoryGold = () => {
    setHexError(null);
    setAccentHexInput('');
    setBgHexInput('');
    void updatePreferences({
      colorTheme: 'ivory-gold',
      customAccentColor: null,
      customBackgroundColor: null,
    });
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        style={{ flex: 1, backgroundColor: palette.bgCanvas }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.container,
          { paddingBottom: 100 + keyboardHeight },
        ]}
      >
        <Text
          style={[
            styles.eyebrow,
            { color: palette.accentCoral, fontSize: scaled(11), fontFamily },
          ]}
        >
          PREFERENCES
        </Text>
        <Text
          style={[
            styles.heading,
            { color: palette.textPrimary, fontSize: scaled(28), fontFamily },
          ]}
        >
          Settings
        </Text>

        {/* Account & Cloud Sync */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.cardTitle,
              { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
            ]}
          >
            Account & Cloud Sync
          </Text>
          {user ? (
            <>
              <Text
                style={{
                  fontSize: scaled(13.5),
                  fontFamily,
                  color: palette.textSecondary,
                  marginBottom: 10,
                }}
              >
                Signed in as {user.email} · Status: {state.syncStatus}
              </Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <SpringPressable
                  haptic="light"
                  onPress={() => void syncNow()}
                  style={[styles.btn, { backgroundColor: palette.accentSage }]}
                >
                  <Text
                    style={[
                      styles.btnWhiteText,
                      { fontSize: scaled(13), fontFamily },
                    ]}
                  >
                    Sync now
                  </Text>
                </SpringPressable>
                <SpringPressable
                  haptic="medium"
                  onPress={() => void signOut()}
                  style={[styles.btn, { backgroundColor: palette.dangerSoft }]}
                >
                  <Text
                    style={{
                      color: palette.danger,
                      fontWeight: '700',
                      fontSize: scaled(13),
                      fontFamily,
                    }}
                  >
                    Sign out
                  </Text>
                </SpringPressable>
              </View>
            </>
          ) : (
            <>
              <Text
                style={{
                  fontSize: scaled(13.5),
                  fontFamily,
                  color: palette.textSecondary,
                  lineHeight: 19,
                  marginBottom: 12,
                }}
              >
                Offline Guest Mode active. {guestItemsCount} local{' '}
                {guestItemsCount === 1 ? 'activity is' : 'activities are'} saved in on-device
                SQLite and will merge into your account when you sign in.
                {!supabaseReady
                  ? ' (Set EXPO_PUBLIC_SUPABASE_URL in .env to enable live cloud sync.)'
                  : ''}
              </Text>
              <SpringPressable
                haptic="light"
                onPress={onOpenAuth}
                style={[
                  styles.btn,
                  { backgroundColor: palette.accentCoral, alignSelf: 'flex-start' },
                ]}
              >
                <Text
                  style={[
                    styles.btnWhiteText,
                    { fontSize: scaled(13), fontFamily },
                  ]}
                >
                  Sign in or Create Account
                </Text>
              </SpringPressable>
            </>
          )}
        </View>

        {/* UI Appearance & Colors */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text
              style={[
                styles.cardTitle,
                { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
              ]}
            >
              UI Appearance & Colors
            </Text>
            <SpringPressable
              haptic="light"
              onPress={handleResetToIvoryGold}
              style={[
                styles.resetPill,
                {
                  backgroundColor: palette.accentCoralSoft,
                  borderColor: palette.accentCoral,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: scaled(11.5),
                  fontFamily,
                  fontWeight: '700',
                  color: palette.accentCoral,
                }}
              >
                Reset to Ivory & Gold
              </Text>
            </SpringPressable>
          </View>

          {/* Light / Dark / System */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => {
              const active = state.preferences.theme === mode;
              return (
                <View key={mode} style={{ flex: 1 }}>
                  <SpringPressable
                    haptic="selection"
                    scaleTo={0.94}
                    onPress={() => void setThemeMode(mode)}
                    style={[
                      styles.themePill,
                      {
                        backgroundColor: active
                          ? palette.textPrimary
                          : palette.bgElevated,
                        borderColor: active
                          ? palette.textPrimary
                          : palette.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: scaled(12.5),
                        fontFamily,
                        fontWeight: '600',
                        color: active ? palette.bgCanvas : palette.textSecondary,
                      }}
                    >
                      {mode === 'light' ? 'Light' : mode === 'dark' ? 'Dark' : 'System'}
                    </Text>
                  </SpringPressable>
                </View>
              );
            })}
          </View>

          {/* Preset Color Themes */}
          <Text
            style={{
              fontSize: scaled(12.5),
              fontFamily,
              fontWeight: '700',
              color: palette.textSecondary,
              marginTop: 4,
            }}
          >
            Color Themes
          </Text>
          <View style={styles.themeGrid}>
            {presetThemes.map((opt) => {
              const active =
                state.preferences.colorTheme === opt.id &&
                !state.preferences.customAccentColor &&
                !state.preferences.customBackgroundColor;
              return (
                <SpringPressable
                  key={opt.id}
                  haptic="selection"
                  scaleTo={0.96}
                  onPress={() => {
                    setHexError(null);
                    setAccentHexInput('');
                    setBgHexInput('');
                    void updatePreferences({
                      colorTheme: opt.id,
                      customAccentColor: null,
                      customBackgroundColor: null,
                    });
                  }}
                  style={[
                    styles.themeCard,
                    {
                      backgroundColor: active
                        ? palette.accentCoralSoft
                        : palette.bgElevated,
                      borderColor: active ? palette.accentCoral : palette.borderSubtle,
                    },
                  ]}
                >
                  <View style={styles.swatchPairRow}>
                    <View
                      style={[
                        styles.themeDot,
                        {
                          backgroundColor: opt.previewCanvas,
                          borderColor: palette.borderStrong,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.themeDot,
                        {
                          backgroundColor: opt.previewAccent,
                          borderColor: 'transparent',
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.themeDot,
                        {
                          backgroundColor: opt.previewSecondary,
                          borderColor: 'transparent',
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={{
                      fontSize: scaled(13),
                      fontFamily,
                      fontWeight: '700',
                      color: active ? palette.accentCoral : palette.textPrimary,
                    }}
                  >
                    {opt.label}
                    {opt.id === 'ivory-gold' ? ' (Default)' : ''}
                  </Text>
                  <Text
                    style={{
                      fontSize: scaled(11),
                      fontFamily,
                      color: palette.textMuted,
                    }}
                    numberOfLines={2}
                  >
                    {opt.description}
                  </Text>
                </SpringPressable>
              );
            })}
          </View>

          {/* Custom Accent Color */}
          <Text
            style={{
              fontSize: scaled(12.5),
              fontFamily,
              fontWeight: '700',
              color: palette.textSecondary,
              marginTop: 4,
            }}
          >
            Custom Accent Color
          </Text>
          <View style={styles.swatchRow}>
            {ACCENT_SWATCHES.map((hex) => {
              const active =
                state.preferences.customAccentColor?.toUpperCase() === hex.toUpperCase();
              return (
                <SpringPressable
                  key={hex}
                  haptic="selection"
                  scaleTo={0.88}
                  onPress={() => handleApplyAccentHex(hex)}
                  style={[
                    styles.colorSwatch,
                    {
                      backgroundColor: hex,
                      borderColor: active ? palette.textPrimary : 'transparent',
                    },
                  ]}
                >
                  <View />
                </SpringPressable>
              );
            })}
          </View>
          <TextInput
            placeholder="#C48F28 (Accent hex)"
            placeholderTextColor={palette.textMuted}
            value={accentHexInput}
            onChangeText={handleApplyAccentHex}
            autoCapitalize="characters"
            style={[
              styles.hexInput,
              {
                backgroundColor: palette.bgElevated,
                borderColor: palette.borderSubtle,
                color: palette.textPrimary,
                fontSize: scaled(13.5),
                fontFamily,
              },
            ]}
          />

          {/* Custom Background Color */}
          <Text
            style={{
              fontSize: scaled(12.5),
              fontFamily,
              fontWeight: '700',
              color: palette.textSecondary,
              marginTop: 4,
            }}
          >
            Custom Background Color
          </Text>
          <View style={styles.swatchRow}>
            {BACKGROUND_SWATCHES.map((hex) => {
              const active =
                state.preferences.customBackgroundColor?.toUpperCase() ===
                hex.toUpperCase();
              return (
                <SpringPressable
                  key={hex}
                  haptic="selection"
                  scaleTo={0.88}
                  onPress={() => handleApplyBgHex(hex)}
                  style={[
                    styles.colorSwatch,
                    {
                      backgroundColor: hex,
                      borderColor: active
                        ? palette.accentCoral
                        : palette.borderStrong,
                    },
                  ]}
                >
                  <View />
                </SpringPressable>
              );
            })}
          </View>
          <TextInput
            placeholder="#E4EBD2 (Background hex)"
            placeholderTextColor={palette.textMuted}
            value={bgHexInput}
            onChangeText={handleApplyBgHex}
            autoCapitalize="characters"
            style={[
              styles.hexInput,
              {
                backgroundColor: palette.bgElevated,
                borderColor: palette.borderSubtle,
                color: palette.textPrimary,
                fontSize: scaled(13.5),
                fontFamily,
              },
            ]}
          />

          {hexError && (
            <Text
              style={{
                fontSize: scaled(12),
                fontFamily,
                color: palette.danger,
                fontWeight: '600',
              }}
            >
              {hexError}
            </Text>
          )}
        </View>

        {/* Typography: Font Family & Font Size */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.cardTitle,
              { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
            ]}
          >
            Typography & Font Size
          </Text>

          <Text
            style={{
              fontSize: scaled(12.5),
              fontFamily,
              fontWeight: '700',
              color: palette.textSecondary,
            }}
          >
            Font Family
          </Text>
          <View style={styles.chipWrap}>
            {FONT_FAMILY_OPTIONS.map((opt) => {
              const active = (state.preferences.fontFamily ?? 'system') === opt.id;
              const previewFamily =
                opt.id === 'system'
                  ? undefined
                  : Platform.select({
                      ios: opt.iosFamily,
                      android: opt.androidFamily,
                      default: undefined,
                    });
              return (
                <SpringPressable
                  key={opt.id}
                  haptic="selection"
                  scaleTo={0.95}
                  onPress={() => void updatePreferences({ fontFamily: opt.id })}
                  style={[
                    styles.optionChip,
                    {
                      backgroundColor: active
                        ? palette.accentCoralSoft
                        : palette.bgElevated,
                      borderColor: active ? palette.accentCoral : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: scaled(13),
                      fontFamily: previewFamily,
                      fontWeight: '700',
                      color: active ? palette.accentCoral : palette.textPrimary,
                    }}
                  >
                    {opt.label}
                  </Text>
                </SpringPressable>
              );
            })}
          </View>

          <Text
            style={{
              fontSize: scaled(12.5),
              fontFamily,
              fontWeight: '700',
              color: palette.textSecondary,
              marginTop: 4,
            }}
          >
            Font Size
          </Text>
          <View style={{ flexDirection: 'row', gap: 7 }}>
            {FONT_SIZE_OPTIONS.map((opt) => {
              const active = (state.preferences.fontSize ?? 'medium') === opt.id;
              return (
                <View key={opt.id} style={{ flex: 1 }}>
                  <SpringPressable
                    haptic="selection"
                    scaleTo={0.94}
                    onPress={() => void updatePreferences({ fontSize: opt.id })}
                    style={[
                      styles.themePill,
                      {
                        backgroundColor: active
                          ? palette.textPrimary
                          : palette.bgElevated,
                        borderColor: active
                          ? palette.textPrimary
                          : palette.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: scaled(11.5),
                        fontFamily,
                        fontWeight: '700',
                        color: active ? palette.bgCanvas : palette.textSecondary,
                      }}
                      numberOfLines={1}
                    >
                      {opt.label}
                    </Text>
                  </SpringPressable>
                </View>
              );
            })}
          </View>

          {/* Live Typography Sample Preview */}
          <View
            style={[
              styles.previewBox,
              {
                backgroundColor: palette.bgElevated,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <Text
              style={{
                fontSize: scaled(11),
                fontFamily,
                fontWeight: '700',
                color: palette.accentCoral,
                letterSpacing: 1,
              }}
            >
              LIVE PREVIEW
            </Text>
            <Text
              style={{
                fontSize: scaled(16),
                fontFamily,
                fontWeight: '700',
                color: palette.textPrimary,
                marginTop: 2,
              }}
            >
              Submit Quarterly Design Review
            </Text>
            <Text
              style={{
                fontSize: scaled(13),
                fontFamily,
                color: palette.textSecondary,
                marginTop: 2,
              }}
            >
              Due today at {formatTimeDisplay(sampleNowIso, timeFormat)} · Reminder 1 hour
              before
            </Text>
          </View>
        </View>

        {/* Time Format (12h / 24h) */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text
              style={[
                styles.cardTitle,
                { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
              ]}
            >
              Time Format
            </Text>
            <Text
              style={{
                fontSize: scaled(13),
                fontFamily,
                fontWeight: '700',
                color: palette.accentCoral,
              }}
            >
              {formatTimeDisplay(sampleNowIso, timeFormat)}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(
              [
                { id: '12h', label: '12-Hour (AM / PM)' },
                { id: '24h', label: '24-Hour (00:00–23:59)' },
              ] as Array<{ id: TimeFormat; label: string }>
            ).map((item) => {
              const active = timeFormat === item.id;
              return (
                <View key={item.id} style={{ flex: 1 }}>
                  <SpringPressable
                    haptic="selection"
                    scaleTo={0.94}
                    onPress={() => void updatePreferences({ timeFormat: item.id })}
                    style={[
                      styles.themePill,
                      {
                        backgroundColor: active
                          ? palette.accentCoral
                          : palette.bgElevated,
                        borderColor: active
                          ? palette.accentCoral
                          : palette.borderSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: scaled(12.5),
                        fontFamily,
                        fontWeight: '700',
                        color: active ? '#FFFFFF' : palette.textSecondary,
                      }}
                    >
                      {item.label}
                    </Text>
                  </SpringPressable>
                </View>
              );
            })}
          </View>
        </View>

        {/* Notification Sound */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <View style={styles.soundHeader}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.cardTitle,
                  { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
                ]}
              >
                Notification Sound
              </Text>
              <Text
                style={{
                  fontSize: scaled(12),
                  fontFamily,
                  color: palette.textMuted,
                  marginTop: 2,
                }}
              >
                System Default by default, Noteify 2.6s Signature Chime, or your own custom
                audio file
              </Text>
            </View>
            <SpringPressable
              haptic="light"
              onPress={() => void triggerImmediateTestNotification(state.preferences)}
              style={[styles.btn, { backgroundColor: palette.accentSage }]}
            >
              <Text
                style={[
                  styles.btnWhiteText,
                  { fontSize: scaled(13), fontFamily },
                ]}
              >
                Test Sound
              </Text>
            </SpringPressable>
          </View>

          {/* Bypass Mute / Alarm Audio Toggle */}
          <View
            style={[
              styles.bypassBox,
              {
                backgroundColor: palette.bgElevated,
                borderColor: bypassMute ? palette.accentCoral : palette.borderSubtle,
              },
            ]}
          >
            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text
                  style={{
                    fontWeight: '700',
                    fontSize: scaled(13.5),
                    fontFamily,
                    color: palette.textPrimary,
                  }}
                >
                  Play sound even when muted (Alarm audio)
                </Text>
                <Text
                  style={{
                    fontSize: scaled(12),
                    fontFamily,
                    color: palette.textMuted,
                    marginTop: 2,
                  }}
                >
                  Uses Android Alarm audio channel & silent-mode audio playback so
                  critical deadlines ring audibly even when your phone is muted.
                </Text>
              </View>
              <Switch
                value={bypassMute}
                onValueChange={(v) => void updatePreferences({ bypassMute: v })}
              />
            </View>
          </View>

          <View style={styles.soundModeStack}>
            {(
              [
                {
                  id: 'system',
                  title: 'System Default',
                  subtitle: 'Uses your phone default notification ringtone',
                },
                {
                  id: 'signature',
                  title: 'Noteify Signature Chime (2.6s)',
                  subtitle: 'Medium 3-repeat warm chime bundled for offline alarms',
                },
                {
                  id: 'custom',
                  title: state.preferences.customSoundName
                    ? `Custom: ${state.preferences.customSoundName}`
                    : 'Custom Audio File',
                  subtitle: 'Pick an .mp3, .wav, or .ogg file from your phone',
                },
              ] as Array<{ id: NotificationSoundMode; title: string; subtitle: string }>
            ).map((item) => {
              const active = state.preferences.notificationSound === item.id;
              return (
                <SpringPressable
                  key={item.id}
                  haptic="selection"
                  scaleTo={0.97}
                  onPress={() => {
                    if (item.id === 'custom' && !state.preferences.customSoundUri) {
                      void handlePickCustomSoundFile();
                      return;
                    }
                    void updatePreferences({ notificationSound: item.id });
                  }}
                  style={[
                    styles.soundOptionRow,
                    {
                      backgroundColor: active
                        ? palette.accentCoralSoft
                        : palette.bgElevated,
                      borderColor: active ? palette.accentCoral : palette.borderSubtle,
                    },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontWeight: '700',
                        fontSize: scaled(13.5),
                        fontFamily,
                        color: active ? palette.accentCoral : palette.textPrimary,
                      }}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: scaled(12),
                        fontFamily,
                        color: palette.textMuted,
                        marginTop: 2,
                      }}
                    >
                      {item.subtitle}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontWeight: '800',
                      color: active ? palette.accentCoral : palette.textMuted,
                    }}
                  >
                    {active ? '●' : '○'}
                  </Text>
                </SpringPressable>
              );
            })}
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            <SpringPressable
              haptic="light"
              onPress={() => void handlePickCustomSoundFile()}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: palette.bgElevated,
                  borderColor: palette.borderStrong,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: scaled(12.5),
                  fontFamily,
                  fontWeight: '700',
                  color: palette.textPrimary,
                }}
              >
                + Pick Custom Sound (.mp3 / .wav)
              </Text>
            </SpringPressable>

            <SpringPressable
              haptic="light"
              onPress={() =>
                void openAndroidSystemSoundPicker(
                  state.preferences.notificationSound,
                  bypassMute
                )
              }
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: palette.bgElevated,
                  borderColor: palette.borderSubtle,
                },
              ]}
            >
              <Text
                style={{
                  fontSize: scaled(12.5),
                  fontFamily,
                  fontWeight: '600',
                  color: palette.textSecondary,
                }}
              >
                {Platform.OS === 'android'
                  ? 'Android Notification Settings'
                  : 'Notification Settings'}
              </Text>
            </SpringPressable>
          </View>

          {soundStatus && (
            <Text
              style={{
                fontSize: scaled(12),
                fontFamily,
                fontWeight: '600',
                color: palette.accentSage,
              }}
            >
              {soundStatus}
            </Text>
          )}
        </View>

        {/* Alarms & Notification Channels */}
        <View
          style={[
            styles.card,
            { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
          ]}
        >
          <Text
            style={[
              styles.cardTitle,
              { color: palette.textPrimary, fontSize: scaled(16), fontFamily },
            ]}
          >
            Reminders & Notification Channels
          </Text>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontWeight: '600',
                  fontSize: scaled(14),
                  fontFamily,
                  color: palette.textPrimary,
                }}
              >
                On-device offline alarms
              </Text>
              <Text
                style={{
                  fontSize: scaled(12),
                  fontFamily,
                  color: palette.textMuted,
                }}
              >
                {alarmsGranted ? 'Permission granted' : 'Tap Enable to allow local alarms'}
              </Text>
            </View>
            {!alarmsGranted && (
              <SpringPressable
                haptic="light"
                onPress={() => void requestAlarmsPermission()}
                style={[styles.btn, { backgroundColor: palette.accentCoral }]}
              >
                <Text
                  style={[
                    styles.btnWhiteText,
                    { fontSize: scaled(13), fontFamily },
                  ]}
                >
                  Enable
                </Text>
              </SpringPressable>
            )}
          </View>

          <View style={styles.switchRow}>
            <Text
              style={{
                flex: 1,
                color: palette.textSecondary,
                fontSize: scaled(13.5),
                fontFamily,
              }}
            >
              Default 1-day-before reminder
            </Text>
            <Switch
              value={state.preferences.defaultDayReminder}
              onValueChange={(v) => void updatePreferences({ defaultDayReminder: v })}
            />
          </View>

          <View style={styles.switchRow}>
            <Text
              style={{
                flex: 1,
                color: palette.textSecondary,
                fontSize: scaled(13.5),
                fontFamily,
              }}
            >
              Default 1-hour-before reminder
            </Text>
            <Switch
              value={state.preferences.defaultHourReminder}
              onValueChange={(v) => void updatePreferences({ defaultHourReminder: v })}
            />
          </View>

          <View style={styles.switchRow}>
            <Text
              style={{
                flex: 1,
                color: palette.textSecondary,
                fontSize: scaled(13.5),
                fontFamily,
              }}
            >
              Cloud Push notifications (FCM / APNs)
            </Text>
            <Switch
              value={state.preferences.pushRemindersEnabled}
              onValueChange={(v) => void updatePreferences({ pushRemindersEnabled: v })}
            />
          </View>

          <View style={styles.switchRow}>
            <Text
              style={{
                flex: 1,
                color: palette.textSecondary,
                fontSize: scaled(13.5),
                fontFamily,
              }}
            >
              Email deadline reminders
            </Text>
            <Switch
              value={state.preferences.emailRemindersEnabled}
              onValueChange={(v) => void updatePreferences({ emailRemindersEnabled: v })}
            />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, gap: 15 },
  eyebrow: { fontWeight: '700', letterSpacing: 1.2 },
  heading: { fontWeight: '700', marginTop: 2 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  cardTitle: { fontWeight: '700' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  resetPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  btn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  btnWhiteText: { color: '#FFFFFF', fontWeight: '700' },
  secondaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  themePill: {
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  themeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  themeCard: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 13,
    padding: 11,
    gap: 4,
  },
  swatchPairRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  themeDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
  },
  hexInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionChip: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: 13,
    padding: 12,
    marginTop: 4,
  },
  bypassBox: {
    borderWidth: 1,
    borderRadius: 13,
    padding: 11,
  },
  soundHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  soundModeStack: { gap: 8, marginTop: 2 },
  soundOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 4,
  },
});
