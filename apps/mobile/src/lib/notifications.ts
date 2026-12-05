import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Activity } from '@noteify/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function initializeMobileNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('deadlines', {
      name: 'Deadline reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      lightColor: '#D97757',
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function syncLocalDeviceAlarms(activities: Activity[]): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const perms = await Notifications.getPermissionsAsync();
    if (!perms.granted) return;

    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = Date.now();

    for (const act of activities) {
      if (act.completed || act.deletedAt) continue;
      for (const rem of act.reminders) {
        if (!rem.enabled) continue;
        const triggerDate = new Date(rem.triggerAt);
        if (triggerDate.getTime() <= now + 5_000) continue;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${act.title} (${rem.label})`,
            body: `Due ${new Date(act.deadline).toLocaleString()}`,
            data: { activityId: act.id, reminderId: rem.id },
            sound: 'default',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDate,
            channelId: Platform.OS === 'android' ? 'deadlines' : undefined,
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
