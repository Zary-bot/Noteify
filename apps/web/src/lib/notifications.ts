import { formatDeadlineDisplay, type Activity, type UserPreferences } from '@noteify/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

const MAX_SET_TIMEOUT_MS = 2_147_483_647;
let activeTimers: Array<ReturnType<typeof setTimeout>> = [];

export function clearBrowserReminderTimers(): void {
  for (const timer of activeTimers) {
    clearTimeout(timer);
  }
  activeTimers = [];
}

export async function playWebReminderSound(
  preferences?: Pick<UserPreferences, 'notificationSound' | 'customSoundUri'>
): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const src =
      preferences?.notificationSound === 'custom' && preferences.customSoundUri
        ? preferences.customSoundUri
        : '/sounds/noteify_chime.wav';
    const audio = new Audio(src);
    audio.volume = 0.85;
    await audio.play();
  } catch {
    // Autoplay policy may block un-interacted audio until first click
  }
}

export function scheduleBrowserReminders(
  activities: Activity[],
  preferences?: UserPreferences
): void {
  clearBrowserReminderTimers();
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const now = Date.now();
  for (const act of activities) {
    if (act.completed || act.deletedAt) continue;
    for (const rem of act.reminders) {
      if (!rem.enabled) continue;
      const delay = new Date(rem.triggerAt).getTime() - now;
      if (delay > 0 && delay < MAX_SET_TIMEOUT_MS) {
        const timer = setTimeout(() => {
          const useCustomOrSignatureAudio =
            preferences?.notificationSound === 'custom' ||
            preferences?.notificationSound === 'signature';

          new Notification(`${act.title} — ${rem.label}`, {
            body: `Due ${formatDeadlineDisplay(act.deadline, preferences?.timeFormat)}`,
            tag: `${act.id}-${rem.id}`,
            silent: useCustomOrSignatureAudio,
          });

          if (useCustomOrSignatureAudio) {
            void playWebReminderSound(preferences);
          }
        }, delay);
        activeTimers.push(timer);
      }
    }
  }
}

export async function registerServiceWorkerAndWebPush(
  supabase?: SupabaseClient | null,
  userId?: string | null
): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js');
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

    if (
      vapidPublicKey &&
      !vapidPublicKey.includes('your-vapid') &&
      'pushManager' in registration &&
      Notification.permission === 'granted' &&
      supabase &&
      userId
    ) {
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        const padding = '='.repeat((4 - (vapidPublicKey.length % 4)) % 4);
        const base64 = (vapidPublicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64);
        const applicationServerKey = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; i += 1) {
          applicationServerKey[i] = rawData.charCodeAt(i);
        }
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      }

      const json = subscription.toJSON();
      if (json.endpoint) {
        await supabase.from('push_subscriptions').upsert(
          {
            user_id: userId,
            platform: 'web_push',
            token_or_endpoint: json.endpoint,
            web_push_keys: json.keys ?? null,
            device_label: navigator.userAgent.slice(0, 80),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,token_or_endpoint' }
        );
      }
    }

    return registration;
  } catch {
    return null;
  }
}
