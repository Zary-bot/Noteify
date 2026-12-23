'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { User } from '@supabase/supabase-js';
import {
  FONT_FAMILY_OPTIONS,
  FONT_SIZE_SCALES,
  type Activity,
  type ActivityDraftInput,
  type Category,
  type FontFamilyId,
  type StoreState,
  type Tag,
  type ThemeMode,
  type UserPreferences,
  NoteifyStoreEngine,
  resolveNoteifyPalette,
} from '@noteify/shared';
import { createIndexedDbAdapter } from '@/lib/idb-adapter';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  registerServiceWorkerAndWebPush,
  scheduleBrowserReminders,
} from '@/lib/notifications';

function resolveWebFontStack(fontFamily: FontFamilyId): string {
  switch (fontFamily) {
    case 'sans':
      return 'var(--font-sans), "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
    case 'serif':
      return 'var(--font-serif), Georgia, Cambria, "Times New Roman", serif';
    case 'mono':
      return 'var(--font-mono), "JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
    default: {
      const option = FONT_FAMILY_OPTIONS.find((item) => item.id === fontFamily);
      return (
        option?.webStack ??
        'var(--font-sans), ui-sans-serif, system-ui, -apple-system, sans-serif'
      );
    }
  }
}

interface NoteifyContextValue {
  state: StoreState;
  resolvedTheme: 'light' | 'dark';
  user: User | null;
  supabaseReady: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleQuickTheme: () => Promise<void>;
  requestNotifications: () => Promise<NotificationPermission | 'unsupported'>;
  saveActivity: (draft: ActivityDraftInput) => Promise<Activity>;
  toggleComplete: (activityId: string) => Promise<void>;
  toggleArchived: (activityId: string) => Promise<void>;
  toggleSubtask: (activityId: string, subtaskId: string) => Promise<void>;
  removeActivity: (activityId: string) => Promise<void>;
  saveCategory: (input: { id?: string; name: string; color: string; icon?: string }) => Promise<Category>;
  removeCategory: (categoryId: string) => Promise<void>;
  saveTag: (input: { id?: string; name: string; color: string }) => Promise<Tag>;
  removeTag: (tagId: string) => Promise<void>;
  updatePreferences: (partial: Partial<UserPreferences>) => Promise<void>;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
}

const NoteifyContext = createContext<NoteifyContextValue | null>(null);

function subscribeColorScheme(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mql = window.matchMedia('(prefers-color-scheme: dark)');
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getColorSchemeSnapshot(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function getServerColorSchemeSnapshot(): boolean {
  return false;
}

export function NoteifyProvider({ children }: { children: React.ReactNode }) {
  const [engine] = useState(
    () =>
      new NoteifyStoreEngine(createIndexedDbAdapter(), {
        onRemindersChanged: (activeActivities, prefs) => {
          scheduleBrowserReminders(activeActivities, prefs);
        },
      })
  );

  const state = useSyncExternalStore(
    engine.subscribe,
    engine.getState,
    engine.getState
  );

  const systemPrefersDark = useSyncExternalStore(
    subscribeColorScheme,
    getColorSchemeSnapshot,
    getServerColorSchemeSnapshot
  );

  const [user, setUser] = useState<User | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined') return 'default';
    return 'Notification' in window ? Notification.permission : 'unsupported';
  });

  // Hydrate IndexedDB once on mount
  useEffect(() => {
    void engine.hydrate();
  }, [engine]);

  // Apply resolved theme attribute, dynamic color palette, font family & font scale to <html>
  const resolvedTheme: 'light' | 'dark' =
    state.preferences.theme === 'system'
      ? systemPrefersDark
        ? 'dark'
        : 'light'
      : state.preferences.theme;

  const {
    colorTheme,
    customAccentColor,
    customBackgroundColor,
    fontFamily,
    fontSize,
  } = state.preferences;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);

    const palette = resolveNoteifyPalette(
      resolvedTheme,
      colorTheme,
      customAccentColor,
      customBackgroundColor
    );

    const style = root.style;
    style.setProperty('--bg-canvas', palette.bgCanvas);
    style.setProperty('--bg-surface', palette.bgSurface);
    style.setProperty('--bg-elevated', palette.bgElevated);
    style.setProperty('--bg-subtle', palette.bgSubtle);
    style.setProperty(
      '--bg-hover',
      `color-mix(in srgb, ${palette.bgSurface} 76%, ${palette.bgSubtle})`
    );
    style.setProperty('--border-subtle', palette.borderSubtle);
    style.setProperty('--border-strong', palette.borderStrong);
    style.setProperty('--text-primary', palette.textPrimary);
    style.setProperty('--text-secondary', palette.textSecondary);
    style.setProperty('--text-muted', palette.textMuted);
    style.setProperty('--accent-coral', palette.accentCoral);
    style.setProperty('--accent-coral-hover', palette.accentCoralHover);
    style.setProperty('--accent-coral-soft', palette.accentCoralSoft);
    style.setProperty('--accent-sage', palette.accentSage);
    style.setProperty('--accent-sage-soft', palette.accentSageSoft);
    style.setProperty('--accent-amber', palette.accentAmber);
    style.setProperty('--accent-amber-soft', palette.accentAmberSoft);
    style.setProperty('--danger', palette.danger);
    style.setProperty('--danger-soft', palette.dangerSoft);
    style.setProperty('--shadow-card', palette.shadowCard);
    style.setProperty(
      '--bg-canvas-warmth',
      `radial-gradient(circle at 82% 6%, color-mix(in srgb, ${palette.accentCoral} 13%, transparent) 0%, transparent 40%), radial-gradient(circle at 12% 92%, color-mix(in srgb, ${palette.accentSage} 9%, transparent) 0%, transparent 38%)`
    );

    const scale = FONT_SIZE_SCALES[fontSize] ?? 1;
    style.setProperty('--font-scale', String(scale));
    style.setProperty('--font-ui', resolveWebFontStack(fontFamily));
  }, [
    resolvedTheme,
    colorTheme,
    customAccentColor,
    customBackgroundColor,
    fontFamily,
    fontSize,
  ]);

  // Supabase Auth & Realtime cross-device sync
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    void registerServiceWorkerAndWebPush(supabase, user?.id ?? null);

    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        void engine.syncWithSupabase(supabase, currentUser.id);
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void engine.syncWithSupabase(supabase, nextUser.id);
        void registerServiceWorkerAndWebPush(supabase, nextUser.id);
      }
    });

    return () => {
      authSub.subscription.unsubscribe();
    };
  }, [engine, user?.id]);

  // Subscribe to Supabase Realtime updates when signed in
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !user) return;

    const channel = supabase
      .channel(`noteify-user-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'activities', filter: `user_id=eq.${user.id}` },
        () => {
          void engine.syncWithSupabase(supabase, user.id);
        }
      )
      .subscribe();

    const onOnline = () => {
      void engine.syncWithSupabase(supabase, user.id);
    };
    window.addEventListener('online', onOnline);

    return () => {
      window.removeEventListener('online', onOnline);
      void supabase.removeChannel(channel);
    };
  }, [engine, user]);

  const syncAfterMutation = useCallback(() => {
    const supabase = getSupabaseBrowserClient();
    if (supabase && user) {
      void engine.syncWithSupabase(supabase, user.id);
    }
  }, [engine, user]);

  const setThemeMode = useCallback(
    async (mode: ThemeMode) => {
      await engine.updatePreferences({ theme: mode });
    },
    [engine]
  );

  const toggleQuickTheme = useCallback(async () => {
    const next: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    await engine.updatePreferences({ theme: next });
  }, [engine, resolvedTheme]);

  const requestNotifications = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return 'unsupported' as const;
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      const current = engine.getState();
      scheduleBrowserReminders(
        current.activities.filter((a) => !a.deletedAt && !a.completed && !a.archived),
        current.preferences
      );
      const supabase = getSupabaseBrowserClient();
      await registerServiceWorkerAndWebPush(supabase, user?.id ?? null);
    }
    return perm;
  }, [engine, user]);

  const saveActivity = useCallback(
    async (draft: ActivityDraftInput) => {
      const saved = await engine.upsertActivity(draft, user?.id ?? null);
      syncAfterMutation();
      return saved;
    },
    [engine, user, syncAfterMutation]
  );

  const toggleComplete = useCallback(
    async (activityId: string) => {
      await engine.toggleActivityCompleted(activityId, user?.id ?? null);
      syncAfterMutation();
    },
    [engine, user, syncAfterMutation]
  );

  const toggleArchived = useCallback(
    async (activityId: string) => {
      await engine.toggleActivityArchived(activityId);
      syncAfterMutation();
    },
    [engine, syncAfterMutation]
  );

  const toggleSubtask = useCallback(
    async (activityId: string, subtaskId: string) => {
      await engine.toggleSubtask(activityId, subtaskId);
      syncAfterMutation();
    },
    [engine, syncAfterMutation]
  );

  const removeActivity = useCallback(
    async (activityId: string) => {
      await engine.deleteActivity(activityId);
      syncAfterMutation();
    },
    [engine, syncAfterMutation]
  );

  const saveCategory = useCallback(
    async (input: { id?: string; name: string; color: string; icon?: string }) => {
      const cat = await engine.upsertCategory(input, user?.id ?? null);
      syncAfterMutation();
      return cat;
    },
    [engine, user, syncAfterMutation]
  );

  const removeCategory = useCallback(
    async (categoryId: string) => {
      await engine.deleteCategory(categoryId);
      syncAfterMutation();
    },
    [engine, syncAfterMutation]
  );

  const saveTag = useCallback(
    async (input: { id?: string; name: string; color: string }) => {
      const tag = await engine.upsertTag(input, user?.id ?? null);
      syncAfterMutation();
      return tag;
    },
    [engine, user, syncAfterMutation]
  );

  const removeTag = useCallback(
    async (tagId: string) => {
      await engine.deleteTag(tagId);
      syncAfterMutation();
    },
    [engine, syncAfterMutation]
  );

  const updatePreferences = useCallback(
    async (partial: Partial<UserPreferences>) => {
      await engine.updatePreferences(partial);
    },
    [engine]
  );

  const syncNow = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    await engine.syncWithSupabase(supabase, user?.id ?? null);
  }, [engine, user]);

  const signOut = useCallback(async () => {
    const signingOutUserId = user?.id ?? null;
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    await engine.clearAccountDataOnSignOut(signingOutUserId);
    setUser(null);
  }, [engine, user]);

  const value = useMemo<NoteifyContextValue>(
    () => ({
      state,
      resolvedTheme,
      user,
      supabaseReady: isSupabaseConfigured,
      notificationPermission,
      setThemeMode,
      toggleQuickTheme,
      requestNotifications,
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
      resolvedTheme,
      user,
      notificationPermission,
      setThemeMode,
      toggleQuickTheme,
      requestNotifications,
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

  return <NoteifyContext.Provider value={value}>{children}</NoteifyContext.Provider>;
}

export function useNoteify(): NoteifyContextValue {
  const ctx = useContext(NoteifyContext);
  if (!ctx) {
    throw new Error('useNoteify must be used inside <NoteifyProvider>');
  }
  return ctx;
}
