import { Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  formatDeadlineDisplay,
  type Activity,
  type NotificationSoundMode,
  type UserPreferences,
} from '@noteify/shared';
import type { SupabaseClient } from '@supabase/supabase-js';
import { playNotificationSound } from './sound-player';

export const CHANNEL_SYSTEM = 'deadlines-system-v2';
export const CHANNEL_SIGNATURE = 'deadlines-signature-v2';
export const CHANNEL_ALARM_SYSTEM = 'deadlines-alarm-system-v3';
export const CHANNEL_ALARM_SIGNATURE = 'deadlines-alarm-signature-v3';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function getChannelIdForSoundMode(
  mode?: NotificationSoundMode,
  bypassMute = true
): string {
  if (bypassMute) {
    return mode === 'signature' ? CHANNEL_ALARM_SIGNATURE : CHANNEL_ALARM_SYSTEM;
  }
  if (mode === 'signature') return CHANNEL_SIGNATURE;
  return CHANNEL_SYSTEM;
}

export async function ensureAndroidChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  // Clean up legacy silent v1 channel if present
  try {
    await Notifications.deleteNotificationChannelAsync('deadlines');
  } catch {
    // Ignore if already absent
  }

  await Notifications.setNotificationChannelAsync(CHANNEL_SYSTEM, {
    name: 'Deadline reminders (System Sound)',
    description: 'Uses your phone default notification sound (respects ringer mode)',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    enableVibrate: true,
    vibrationPattern: [0, 250, 150, 250],
    lightColor: '#C48F28',
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.NOTIFICATION,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      flags: {
        enforceAudibility: true,
        requestHardwareAudioVideoSynchronization: false,
      },
    },
  });

  await Notifications.setNotificationChannelAsync(CHANNEL_SIGNATURE, {
    name: 'Deadline reminders (Signature Chime)',
    description: 'Plays Noteify 2.6s warm 3-repeat chime (respects ringer mode)',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'noteify_chime.wav',
    enableVibrate: true,
    vibrationPattern: [0, 250, 150, 250],
    lightColor: '#C48F28',
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.NOTIFICATION,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      flags: {
        enforceAudibility: true,
        requestHardwareAudioVideoSynchronization: false,
      },
    },
  });

  await Notifications.setNotificationChannelAsync(CHANNEL_ALARM_SYSTEM, {
    name: 'Deadline alarms (Bypass Mute · System)',
    description: 'Plays via Android Alarm audio stream so reminders ring even when muted',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'default',
    bypassDnd: true,
    enableVibrate: true,
    vibrationPattern: [0, 300, 150, 300],
    lightColor: '#C48F28',
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.ALARM,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      flags: {
        enforceAudibility: true,
        requestHardwareAudioVideoSynchronization: false,
      },
    },
  });

  await Notifications.setNotificationChannelAsync(CHANNEL_ALARM_SIGNATURE, {
    name: 'Deadline alarms (Bypass Mute · Signature Chime)',
    description: 'Plays Noteify Signature Chime via Android Alarm audio stream even when muted',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'noteify_chime.wav',
    bypassDnd: true,
    enableVibrate: true,
    vibrationPattern: [0, 300, 150, 300],
    lightColor: '#C48F28',
    audioAttributes: {
      usage: Notifications.AndroidAudioUsage.ALARM,
      contentType: Notifications.AndroidAudioContentType.SONIFICATION,
      flags: {
        enforceAudibility: true,
        requestHardwareAudioVideoSynchronization: false,
      },
    },
  });
}

export async function initializeMobileNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  await ensureAndroidChannels();

  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function playMobileCustomOrSignatureAudio(
  preferences?: Pick<UserPreferences, 'notificationSound' | 'customSoundUri'>
): Promise<void> {
  await playNotificationSound(preferences);
}

export async function triggerImmediateTestNotification(
  preferences?: UserPreferences
): Promise<void> {
  if (Platform.OS === 'web') return;
  await ensureAndroidChannels();

  const perms = await Notifications.getPermissionsAsync();
  if (!perms.granted) {
    const req = await Notifications.requestPermissionsAsync();
    if (!req.granted) return;
  }

  const mode = preferences?.notificationSound ?? 'system';
  const bypassMute = preferences?.bypassMute ?? true;
  const channelId = getChannelIdForSoundMode(mode, bypassMute);

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Noteify Test Reminder',
      body:
        mode === 'custom' && preferences?.customSoundName
          ? `Playing custom sound: ${preferences.customSoundName}`
          : mode === 'signature'
          ? 'Playing Noteify 2.6s Signature Chime'
          : bypassMute
          ? 'Playing Alarm-stream reminder (audible even when muted)'
          : 'Playing your System Default notification sound',
      sound: mode === 'signature' ? 'noteify_chime.wav' : 'default',
    },
    trigger:
      Platform.OS === 'android'
        ? {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: 1,
            channelId,
          }
        : null,
  });

  if (bypassMute || (mode === 'custom' && preferences?.customSoundUri)) {
    await playNotificationSound(preferences);
  }
}

export async function openAndroidSystemSoundPicker(
  mode?: NotificationSoundMode,
  bypassMute = true
): Promise<void> {
  if (Platform.OS !== 'android') {
    await Linking.openSettings();
    return;
  }
  await ensureAndroidChannels();
  const channelId = getChannelIdForSoundMode(mode, bypassMute);
  try {
    await Linking.sendIntent('android.settings.CHANNEL_NOTIFICATION_SETTINGS', [
      { key: 'android.provider.extra.APP_PACKAGE', value: 'com.noteify.app' },
      { key: 'android.provider.extra.CHANNEL_ID', value: channelId },
    ]);
  } catch {
    await Linking.openSettings();
  }
}

export async function syncLocalDeviceAlarms(
  activities: Activity[],
  preferences?: UserPreferences
): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const perms = await Notifications.getPermissionsAsync();
    if (!perms.granted) return;

    await ensureAndroidChannels();
    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = Date.now();

    const soundMode = preferences?.notificationSound ?? 'system';
    const bypassMute = preferences?.bypassMute ?? true;
    const timeFormat = preferences?.timeFormat ?? '12h';
    const channelId = getChannelIdForSoundMode(soundMode, bypassMute);
    const contentSound =
      soundMode === 'signature' ? 'noteify_chime.wav' : 'default';

    for (const act of activities) {
      if (act.completed || act.deletedAt) continue;
      for (const rem of act.reminders) {
        if (!rem.enabled) continue;
        const triggerDate = new Date(rem.triggerAt);
        if (triggerDate.getTime() <= now + 5_000) continue;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${act.title} (${rem.label})`,
            body: `Due ${formatDeadlineDisplay(act.deadline, timeFormat)}`,
            data: { activityId: act.id, reminderId: rem.id },
            sound: contentSound,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDate,
            channelId: Platform.OS === 'android' ? channelId : undefined,
          },
        });
      }
    }
  } catch {
    // Gracefully ignore simulator / unsupported runtime alarm scheduling errors
  }
}

export async function registerExpoPushTokenWithSupabase(
  supabase: SupabaseClient | null,
  userId: string | null
): Promise<void> {
  if (Platform.OS === 'web' || !supabase || !userId) return;
  try {
    const perms = await Notifications.getPermissionsAsync();
    if (!perms.granted) return;

    const tokenRes = await Notifications.getExpoPushTokenAsync();
    if (!tokenRes.data) return;

    await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        platform: 'expo',
        token_or_endpoint: tokenRes.data,
        device_label: `${Platform.OS} mobile`,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,token_or_endpoint' }
    );
  } catch {
    // Expo Go / unconfigured EAS projectId fallback: local offline alarms still work
  }
}
