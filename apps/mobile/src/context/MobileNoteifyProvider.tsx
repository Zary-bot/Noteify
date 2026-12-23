import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { Platform, useColorScheme } from 'react-native';
import type { User } from '@supabase/supabase-js';
import {
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_SCALES,
  NoteifyStoreEngine,
  resolveNoteifyPalette,
  type Activity,
  type ActivityDraftInput,
  type Category,
  type FontFamilyId,
  type NoteifyPalette,
  type StoreState,
  type Tag,
  type ThemeMode,
  type UserPreferences,
} from '@noteify/shared';
import { createMobileSqliteAdapter } from '../lib/sqlite-adapter';
import { getMobileSupabaseClient, isMobileSupabaseConfigured } from '../lib/supabase';
import * as Notifications from 'expo-notifications';
import {
  initializeMobileNotifications,
  registerExpoPushTokenWithSupabase,
  syncLocalDeviceAlarms,
} from '../lib/notifications';
import { playNotificationSound } from '../lib/sound-player';

function resolvePlatformFontFamily(fontId: FontFamilyId | undefined): string | undefined {
  if (!fontId || fontId === 'system') return undefined;
  const opt = FONT_FAMILY_OPTIONS.find((o) => o.id === fontId);
  if (!opt) return undefined;
  return Platform.select({
    ios: opt.iosFamily,
    android: opt.androidFamily,
    default: undefined,
  });
}

interface MobileNoteifyContextValue {
  state: StoreState;
  palette: NoteifyPalette;
  fontScale: number;
  fontFamily: string | undefined;
  scaled: (size: number) => number;
  user: User | null;
  supabaseReady: boolean;
  alarmsGranted: boolean;
  requestAlarmsPermission: () => Promise<boolean>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  saveActivity: (draft: ActivityDraftInput) => Promise<Activity>;
  toggleComplete: (id: string) => Promise<void>;
  toggleArchived: (id: string) => Promise<void>;
  toggleSubtask: (activityId: string, subtaskId: string) => Promise<void>;
  removeActivity: (id: string) => Promise<void>;
  saveCategory: (input: { id?: string; name: string; color: string }) => Promise<Category>;
  removeCategory: (id: string) => Promise<void>;
  saveTag: (input: { id?: string; name: string; color: string }) => Promise<Tag>;
  removeTag: (id: string) => Promise<void>;
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
}

const MobileNoteifyContext = createContext<MobileNoteifyContextValue | null>(null);

export function MobileNoteifyProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [engine] = useState(
    () =>
      new NoteifyStoreEngine(createMobileSqliteAdapter(), {
        onRemindersChanged: (active, prefs) => {
          void syncLocalDeviceAlarms(active, prefs);
        },
      })
  );

  const state = useSyncExternalStore(
    engine.subscribe,
    engine.getState,
    engine.getState
  );

  const [user, setUser] = useState<User | null>(null);
  const [alarmsGranted, setAlarmsGranted] = useState(false);

  useEffect(() => {
    void engine.hydrate();
    initializeMobileNotifications().then(setAlarmsGranted);

    const receivedSub = Notifications.addNotificationReceivedListener(() => {
      const prefs = engine.getState().preferences;
      if (
        prefs.bypassMute ||
        (prefs.notificationSound === 'custom' && prefs.customSoundUri)
      ) {
        void playNotificationSound(prefs);
      }
    });

    return () => {
      receivedSub.remove();
    };
  }, [engine]);

  useEffect(() => {
    const supabase = getMobileSupabaseClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        void engine.syncWithSupabase(supabase, currentUser.id);
        void registerExpoPushTokenWithSupabase(supabase, currentUser.id);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void engine.syncWithSupabase(supabase, nextUser.id);
        void registerExpoPushTokenWithSupabase(supabase, nextUser.id);
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [engine]);

  useEffect(() => {
    const supabase = getMobileSupabaseClient();
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`noteify-mobile-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'activities', filter: `user_id=eq.${user.id}` },
        () => {
          void engine.syncWithSupabase(supabase, user.id);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [engine, user]);

  const resolvedMode: 'light' | 'dark' =
    state.preferences.theme === 'system'
      ? systemScheme === 'dark'
        ? 'dark'
        : 'light'
      : state.preferences.theme;

  const palette = useMemo(
    () =>
      resolveNoteifyPalette(
        resolvedMode,
        state.preferences.colorTheme,
        state.preferences.customAccentColor,
        state.preferences.customBackgroundColor
      ),
    [
      resolvedMode,
      state.preferences.colorTheme,
      state.preferences.customAccentColor,
      state.preferences.customBackgroundColor,
    ]
  );

  const fontScale = FONT_SIZE_SCALES[state.preferences.fontSize ?? 'medium'] ?? 1;
  const fontFamily = resolvePlatformFontFamily(state.preferences.fontFamily);

  const scaled = useCallback(
    (size: number) => Math.round(size * fontScale * 10) / 10,
    [fontScale]
  );

  const syncAfterChange = useCallback(() => {
    const supabase = getMobileSupabaseClient();
    if (supabase && user) {
      void engine.syncWithSupabase(supabase, user.id);
    }
  }, [engine, user]);

  const requestAlarmsPermission = useCallback(async () => {
    const granted = await initializeMobileNotifications();
    setAlarmsGranted(granted);
    if (granted) {
      const current = engine.getState();
      await syncLocalDeviceAlarms(
        current.activities.filter((a) => !a.deletedAt && !a.completed && !a.archived),
        current.preferences
      );
    }
    return granted;
  }, [engine]);

  const setThemeMode = useCallback(
    async (mode: ThemeMode) => {
      await engine.updatePreferences({ theme: mode });
    },
    [engine]
  );

  const saveActivity = useCallback(
    async (draft: ActivityDraftInput) => {
      const res = await engine.upsertActivity(draft, user?.id ?? null);
      syncAfterChange();
      return res;
    },
    [engine, user, syncAfterChange]
  );

  const toggleComplete = useCallback(
    async (id: string) => {
      await engine.toggleActivityCompleted(id, user?.id ?? null);
      syncAfterChange();
    },
    [engine, user, syncAfterChange]
  );

  const toggleArchived = useCallback(
    async (id: string) => {
      await engine.toggleActivityArchived(id);
      syncAfterChange();
    },
    [engine, syncAfterChange]
  );

  const toggleSubtask = useCallback(
    async (activityId: string, subtaskId: string) => {
      await engine.toggleSubtask(activityId, subtaskId);
      syncAfterChange();
    },
    [engine, syncAfterChange]
  );

  const removeActivity = useCallback(
    async (id: string) => {
      await engine.deleteActivity(id);
      syncAfterChange();
    },
    [engine, syncAfterChange]
  );

  const saveCategory = useCallback(
    async (input: { id?: string; name: string; color: string }) => {
      const cat = await engine.upsertCategory(input, user?.id ?? null);
      syncAfterChange();
      return cat;
    },
    [engine, user, syncAfterChange]
  );

  const removeCategory = useCallback(
    async (id: string) => {
      await engine.deleteCategory(id);
      syncAfterChange();
    },
    [engine, syncAfterChange]
  );

  const saveTag = useCallback(
    async (input: { id?: string; name: string; color: string }) => {
      const tag = await engine.upsertTag(input, user?.id ?? null);
      syncAfterChange();
      return tag;
    },
    [engine, user, syncAfterChange]
  );

  const removeTag = useCallback(
    async (id: string) => {
      await engine.deleteTag(id);
      syncAfterChange();
    },
    [engine, syncAfterChange]
  );

  const updatePreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      await engine.updatePreferences(partial);
    },
    [engine]
  );

  const syncNow = useCallback(async () => {
    const supabase = getMobileSupabaseClient();
    await engine.syncWithSupabase(supabase, user?.id ?? null);
  }, [engine, user]);

  const signOut = useCallback(async () => {
    const signingOutUserId = user?.id ?? null;
    const supabase = getMobileSupabaseClient();
    if (supabase) await supabase.auth.signOut();
    await engine.clearAccountDataOnSignOut(signingOutUserId);
    setUser(null);
  }, [engine, user]);

  const value = useMemo<MobileNoteifyContextValue>(
    () => ({
      state,
      palette,
      fontScale,
      fontFamily,
      scaled,
      user,
      supabaseReady: isMobileSupabaseConfigured,
      alarmsGranted,
      requestAlarmsPermission,
      setThemeMode,
      saveActivity,
      toggleComplete,
      toggleArchived,
      toggleSubtask,
      removeActivity,
      saveCategory,
      removeCategory,
      saveTag,
      removeTag,
      updatePreferences,
      syncNow,
      signOut,
    }),
    [
      state,
      palette,
      fontScale,
      fontFamily,
      scaled,
      user,
      alarmsGranted,
      requestAlarmsPermission,
      setThemeMode,
      saveActivity,
      toggleComplete,
      toggleArchived,
      toggleSubtask,
      removeActivity,
      saveCategory,
      removeCategory,
      saveTag,
      removeTag,
      updatePreferences,
      syncNow,
      signOut,
    ]
  );

  return (
    <MobileNoteifyContext.Provider value={value}>
      {children}
    </MobileNoteifyContext.Provider>
  );
}

export function useMobileNoteify(): MobileNoteifyContextValue {
  const ctx = useContext(MobileNoteifyContext);
  if (!ctx) {
    throw new Error('useMobileNoteify must be used inside <MobileNoteifyProvider>');
  }
  return ctx;
}
