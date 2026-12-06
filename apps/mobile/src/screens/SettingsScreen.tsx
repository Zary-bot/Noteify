import React, { useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import type { NotificationSoundMode, ThemeMode } from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';
import { SpringPressable } from '../components/IosMotion';
import {
  openAndroidSystemSoundPicker,
  triggerImmediateTestNotification,
} from '../lib/notifications';

interface SettingsScreenProps {
  onOpenAuth: () => void;
}

export function SettingsScreen({ onOpenAuth }: SettingsScreenProps) {
  const {
    state,
    palette,
    user,
    supabaseReady,
    alarmsGranted,
    requestAlarmsPermission,
    setThemeMode,
    updatePreferences,
    syncNow,
    signOut,
  } = useMobileNoteify();

  const [soundStatus, setSoundStatus] = useState<string | null>(null);

  const guestItemsCount = state.activities.filter(
    (a) => !a.deletedAt && !a.userId
  ).length;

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

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: palette.bgCanvas }}
      contentContainerStyle={styles.container}
    >
      <Text style={[styles.eyebrow, { color: palette.accentCoral }]}>PREFERENCES</Text>
      <Text style={[styles.heading, { color: palette.textPrimary }]}>Settings</Text>

      {/* Account & Cloud Sync */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
          Account & Cloud Sync
        </Text>
        {user ? (
          <>
            <Text style={{ fontSize: 13.5, color: palette.textSecondary, marginBottom: 10 }}>
              Signed in as {user.email} · Status: {state.syncStatus}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SpringPressable
                haptic="light"
                onPress={() => void syncNow()}
                style={[styles.btn, { backgroundColor: palette.accentSage }]}
              >
                <Text style={styles.btnWhiteText}>Sync now</Text>
              </SpringPressable>
              <SpringPressable
                haptic="medium"
                onPress={() => void signOut()}
                style={[styles.btn, { backgroundColor: palette.dangerSoft }]}
              >
                <Text style={{ color: palette.danger, fontWeight: '700', fontSize: 13 }}>
                  Sign out
                </Text>
              </SpringPressable>
            </View>
          </>
        ) : (
          <>
            <Text
              style={{
                fontSize: 13.5,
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
              <Text style={styles.btnWhiteText}>Sign in or Create Account</Text>
            </SpringPressable>
          </>
        )}
      </View>

      {/* Appearance */}
      <View
        style={[
          styles.card,
          { backgroundColor: palette.bgSurface, borderColor: palette.borderSubtle },
        ]}
      >
        <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>Appearance</Text>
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
                      backgroundColor: active ? palette.textPrimary : palette.bgElevated,
                      borderColor: active ? palette.textPrimary : palette.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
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
            <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
              Notification Sound
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 2 }}>
              System Default by default, Noteify 2.6s Signature Chime, or your own custom
              audio file
            </Text>
          </View>
          <SpringPressable
            haptic="light"
            onPress={() => void triggerImmediateTestNotification(state.preferences)}
            style={[styles.btn, { backgroundColor: palette.accentSage }]}
          >
            <Text style={styles.btnWhiteText}>Test Sound</Text>
          </SpringPressable>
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
                    backgroundColor: active ? palette.accentCoralSoft : palette.bgElevated,
                    borderColor: active ? palette.accentCoral : palette.borderSubtle,
                  },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontWeight: '700',
                      fontSize: 13.5,
                      color: active ? palette.accentCoral : palette.textPrimary,
                    }}
                  >
                    {item.title}
                  </Text>
                  <Text style={{ fontSize: 12, color: palette.textMuted, marginTop: 2 }}>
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
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: palette.textPrimary }}>
              + Pick Custom Sound (.mp3 / .wav)
            </Text>
          </SpringPressable>

          {Platform.OS === 'android' && (
            <SpringPressable
              haptic="light"
              onPress={() =>
                void openAndroidSystemSoundPicker(state.preferences.notificationSound)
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
                style={{ fontSize: 12.5, fontWeight: '600', color: palette.textSecondary }}
              >
                OS Channel Ringtone Settings
              </Text>
            </SpringPressable>
          )}
        </View>

        {soundStatus && (
          <Text style={{ fontSize: 12, fontWeight: '600', color: palette.accentSage }}>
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
        <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
          Reminders & Notification Channels
        </Text>

        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600', color: palette.textPrimary }}>
              On-device offline alarms
            </Text>
            <Text style={{ fontSize: 12, color: palette.textMuted }}>
              {alarmsGranted ? 'Permission granted' : 'Tap Enable to allow local alarms'}
            </Text>
          </View>
          {!alarmsGranted && (
            <SpringPressable
              haptic="light"
              onPress={() => void requestAlarmsPermission()}
              style={[styles.btn, { backgroundColor: palette.accentCoral }]}
            >
              <Text style={styles.btnWhiteText}>Enable</Text>
            </SpringPressable>
          )}
        </View>

        <View style={styles.switchRow}>
          <Text style={{ flex: 1, color: palette.textSecondary, fontSize: 13.5 }}>
            Default 1-day-before reminder
          </Text>
          <Switch
            value={state.preferences.defaultDayReminder}
            onValueChange={(v) => void updatePreferences({ defaultDayReminder: v })}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={{ flex: 1, color: palette.textSecondary, fontSize: 13.5 }}>
            Default 1-hour-before reminder
          </Text>
          <Switch
            value={state.preferences.defaultHourReminder}
            onValueChange={(v) => void updatePreferences({ defaultHourReminder: v })}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={{ flex: 1, color: palette.textSecondary, fontSize: 13.5 }}>
            Cloud Push notifications (FCM / APNs)
          </Text>
          <Switch
            value={state.preferences.pushRemindersEnabled}
            onValueChange={(v) => void updatePreferences({ pushRemindersEnabled: v })}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={{ flex: 1, color: palette.textSecondary, fontSize: 13.5 }}>
            Email deadline reminders
          </Text>
          <Switch
            value={state.preferences.emailRemindersEnabled}
            onValueChange={(v) => void updatePreferences({ emailRemindersEnabled: v })}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 18, paddingBottom: 100, gap: 15 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  heading: { fontSize: 28, fontWeight: '700', marginTop: 2 },
  card: { borderWidth: 1, borderRadius: 18, padding: 16, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700' },
  btn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  btnWhiteText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  secondaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  themePill: {
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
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
