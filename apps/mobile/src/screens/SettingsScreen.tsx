import React from 'react';
import { Pressable, ScrollView, Switch, StyleSheet, Text, View } from 'react-native';
import type { ThemeMode } from '@noteify/shared';
import { useMobileNoteify } from '../context/MobileNoteifyProvider';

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

  const guestItemsCount = state.activities.filter(
    (a) => !a.deletedAt && !a.userId
  ).length;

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
              <Pressable
                onPress={() => void syncNow()}
                style={[styles.btn, { backgroundColor: palette.accentSage }]}
              >
                <Text style={styles.btnWhiteText}>Sync now</Text>
              </Pressable>
              <Pressable
                onPress={() => void signOut()}
                style={[styles.btn, { backgroundColor: palette.dangerSoft }]}
              >
                <Text style={{ color: palette.danger, fontWeight: '700', fontSize: 13 }}>
                  Sign out
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={{ fontSize: 13.5, color: palette.textSecondary, lineHeight: 19, marginBottom: 12 }}>
              Offline Guest Mode active. {guestItemsCount} local{' '}
              {guestItemsCount === 1 ? 'activity is' : 'activities are'} saved in on-device
              SQLite and will merge into your account when you sign in.
              {!supabaseReady
                ? ' (Set EXPO_PUBLIC_SUPABASE_URL in .env to enable live cloud sync.)'
                : ''}
            </Text>
            <Pressable
              onPress={onOpenAuth}
              style={[styles.btn, { backgroundColor: palette.accentCoral, alignSelf: 'flex-start' }]}
            >
              <Text style={styles.btnWhiteText}>Sign in or Create Account</Text>
            </Pressable>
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
              <Pressable
                key={mode}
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
              </Pressable>
            );
          })}
        </View>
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
            <Pressable
              onPress={() => void requestAlarmsPermission()}
              style={[styles.btn, { backgroundColor: palette.accentCoral }]}
            >
              <Text style={styles.btnWhiteText}>Enable</Text>
            </Pressable>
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
  themePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 10,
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
