import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type Activity,
  type ActivityDraftInput,
  type Category,
  type OutboxEntity,
  type OutboxMutation,
  type Subtask,
  type Tag,
  type UserPreferences,
  type WorkspaceSnapshot,
  DEFAULT_PREFERENCES,
  UserPreferencesSchema,
  WorkspaceSnapshotSchema,
} from './schemas';
import {
  buildRemindersForDeadline,
  computeNextOccurrence,
  createId,
  createStarterCategoriesAndTags,
  recalculateReminders,
} from './utils';

export interface LocalStorageAdapter {
  load(): Promise<WorkspaceSnapshot | null>;
  save(snapshot: WorkspaceSnapshot): Promise<void>;
}

export type SyncStatus = 'offline-guest' | 'idle' | 'syncing' | 'synced' | 'error';

export interface StoreState extends WorkspaceSnapshot {
  hydrated: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
}

type Listener = () => void;

export class NoteifyStoreEngine {
  private state: StoreState;
  private listeners = new Set<Listener>();
  private adapter: LocalStorageAdapter;
  private onRemindersChanged?: (
    activities: Activity[],
    preferences: UserPreferences
  ) => void;

  constructor(
    adapter: LocalStorageAdapter,
    options?: {
      onRemindersChanged?: (
        activities: Activity[],
        preferences: UserPreferences
      ) => void;
    }
  ) {
    this.adapter = adapter;
    this.onRemindersChanged = options?.onRemindersChanged;
    const starter = createStarterCategoriesAndTags();
    this.state = {
      activities: [],
      categories: starter.categories,
      tags: starter.tags,
      outbox: [],
      lastSyncedAt: null,
      preferences: { ...DEFAULT_PREFERENCES },
      hydrated: false,
      syncStatus: 'offline-guest',
      syncError: null,
    };
  }

  public getState = (): StoreState => this.state;

  public subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private async persistAndEmit(triggerReminders = false) {
    const snapshot: WorkspaceSnapshot = {
      activities: this.state.activities,
      categories: this.state.categories,
      tags: this.state.tags,
      outbox: this.state.outbox,
      lastSyncedAt: this.state.lastSyncedAt,
      preferences: this.state.preferences,
    };
    this.emit();
    await this.adapter.save(snapshot);
    if (triggerReminders && this.onRemindersChanged) {
      this.onRemindersChanged(
        this.state.activities.filter((a) => !a.deletedAt && !a.completed && !a.archived),
        this.state.preferences
      );
    }
  }

  private enqueueMutation(entityType: OutboxEntity, entityId: string, action: 'upsert' | 'delete') {
    const now = new Date().toISOString();
    const filtered = this.state.outbox.filter(
      (m) => !(m.entityType === entityType && m.entityId === entityId)
    );
    const next: OutboxMutation = {
      id: createId(),
      entityType,
      entityId,
      action,
      createdAt: now,
    };
    this.state = {
      ...this.state,
      outbox: [...filtered, next],
    };
  }

  public async hydrate(): Promise<void> {
    try {
      const loaded = await this.adapter.load();
      if (loaded) {
        const parsed = WorkspaceSnapshotSchema.safeParse(loaded);
        if (parsed.success) {
          this.state = {
            ...this.state,
            ...parsed.data,
            hydrated: true,
          };
          this.emit();
          if (this.onRemindersChanged) {
            this.onRemindersChanged(
              this.state.activities.filter((a) => !a.deletedAt && !a.completed && !a.archived),
              this.state.preferences
            );
          }
          return;
        }
      }
      // First launch: persist starter categories & tags
      this.state = { ...this.state, hydrated: true };
      await this.persistAndEmit(false);
    } catch {
      this.state = { ...this.state, hydrated: true };
      this.emit();
    }
  }

  public async upsertActivity(
    draft: ActivityDraftInput,
    currentUserId: string | null = null
  ): Promise<Activity> {
    const now = new Date().toISOString();
    const existing = draft.id
      ? this.state.activities.find((item) => item.id === draft.id)
      : undefined;
    const id = existing?.id ?? draft.id ?? createId();

    const subtasks: Subtask[] = (draft.subtasks ?? []).map((st, idx) => ({
      id: st.id ?? createId(),
      activityId: id,
      title: st.title.trim(),
      completed: Boolean(st.completed),
      sortOrder: idx,
      updatedAt: now,
    })).filter((st) => st.title.length > 0);

    const channels = draft.channels ?? [
      'local',
      ...(this.state.preferences.pushRemindersEnabled ? (['push', 'web_push'] as const) : []),
      ...(this.state.preferences.emailRemindersEnabled ? (['email'] as const) : []),
    ];

    const reminders = buildRemindersForDeadline(id, draft.deadline, {
      dayReminder: draft.dayReminder ?? this.state.preferences.defaultDayReminder,
      hourReminder: draft.hourReminder ?? this.state.preferences.defaultHourReminder,
      customReminder: draft.customReminder ?? null,
      customReminders: draft.customReminders,
      channels,
    });

    const record: Activity = {
      id,
      userId: existing?.userId ?? currentUserId,
      categoryId: draft.categoryId ?? null,
      tagIds: draft.tagIds ?? [],
      title: draft.title.trim(),
      richNotes: (draft.richNotes ?? '').trim(),
      priority: draft.priority ?? 'medium',
      deadline: new Date(draft.deadline).toISOString(),
      recurrenceRule:
        draft.recurrenceRule && draft.recurrenceRule.frequency !== 'none'
          ? draft.recurrenceRule
          : null,
      subtasks,
      reminders,
      completed: existing?.completed ?? false,
      completedAt: existing?.completedAt ?? null,
      archived: existing?.archived ?? false,
      archivedAt: existing?.archivedAt ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      deletedAt: null,
    };

    const nextActivities = existing
      ? this.state.activities.map((a) => (a.id === id ? record : a))
      : [...this.state.activities, record];

    this.state = { ...this.state, activities: nextActivities };
    this.enqueueMutation('activity', id, 'upsert');
    await this.persistAndEmit(true);
    return record;
  }

  public async toggleActivityCompleted(
    activityId: string,
    currentUserId: string | null = null
  ): Promise<void> {
    const target = this.state.activities.find((a) => a.id === activityId);
    if (!target) return;

    const now = new Date().toISOString();
    const markingComplete = !target.completed;

    const updated: Activity = {
      ...target,
      completed: markingComplete,
      completedAt: markingComplete ? now : null,
      updatedAt: now,
    };

    let nextActivities = this.state.activities.map((a) =>
      a.id === activityId ? updated : a
    );

    this.state = { ...this.state, activities: nextActivities };
    this.enqueueMutation('activity', activityId, 'upsert');

    // Automatically spawn the next recurring occurrence when marked complete
    if (markingComplete && target.recurrenceRule) {
      const nextDeadline = computeNextOccurrence(target.deadline, target.recurrenceRule);
      if (nextDeadline) {
        const spawnedId = createId();
        const spawned: Activity = {
          ...target,
          id: spawnedId,
          userId: target.userId ?? currentUserId,
          deadline: nextDeadline,
          completed: false,
          completedAt: null,
          archived: false,
          archivedAt: null,
          subtasks: target.subtasks.map((st, idx) => ({
            id: createId(),
            activityId: spawnedId,
            title: st.title,
            completed: false,
            sortOrder: idx,
            updatedAt: now,
          })),
          reminders: recalculateReminders(target.reminders, nextDeadline, spawnedId),
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
        nextActivities = [...nextActivities, spawned];
        this.state = { ...this.state, activities: nextActivities };
        this.enqueueMutation('activity', spawnedId, 'upsert');
      }
    }

    await this.persistAndEmit(true);
  }

  public async toggleActivityArchived(activityId: string): Promise<void> {
    const target = this.state.activities.find((a) => a.id === activityId);
    if (!target) return;

    const now = new Date().toISOString();
    const archiving = !target.archived;

    const updated: Activity = {
      ...target,
      archived: archiving,
      archivedAt: archiving ? now : null,
      updatedAt: now,
    };

    this.state = {
      ...this.state,
      activities: this.state.activities.map((a) => (a.id === activityId ? updated : a)),
    };
    this.enqueueMutation('activity', activityId, 'upsert');
    await this.persistAndEmit(true);
  }

  public async toggleSubtask(activityId: string, subtaskId: string): Promise<void> {
    const target = this.state.activities.find((a) => a.id === activityId);
    if (!target) return;
    const now = new Date().toISOString();

    const updated: Activity = {
      ...target,
      subtasks: target.subtasks.map((st) =>
        st.id === subtaskId
          ? { ...st, completed: !st.completed, updatedAt: now }
          : st
      ),
      updatedAt: now,
    };

    this.state = {
      ...this.state,
      activities: this.state.activities.map((a) => (a.id === activityId ? updated : a)),
    };
    this.enqueueMutation('activity', activityId, 'upsert');
    await this.persistAndEmit(false);
  }

  public async deleteActivity(activityId: string): Promise<void> {
    const now = new Date().toISOString();
    this.state = {
      ...this.state,
      activities: this.state.activities.map((a) =>
        a.id === activityId ? { ...a, deletedAt: now, updatedAt: now } : a
      ),
    };
    this.enqueueMutation('activity', activityId, 'delete');
    await this.persistAndEmit(true);
  }

  public async upsertCategory(
    input: { id?: string; name: string; color: string; icon?: string },
    currentUserId: string | null = null
  ): Promise<Category> {
    const now = new Date().toISOString();
    const existing = input.id
      ? this.state.categories.find((c) => c.id === input.id)
      : undefined;
    const id = existing?.id ?? input.id ?? createId();

    const record: Category = {
      id,
      userId: existing?.userId ?? currentUserId,
      name: input.name.trim(),
      color: input.color,
      icon: input.icon ?? existing?.icon ?? 'folder',
      sortOrder: existing?.sortOrder ?? this.state.categories.length,
      updatedAt: now,
      deletedAt: null,
    };

    this.state = {
      ...this.state,
      categories: existing
        ? this.state.categories.map((c) => (c.id === id ? record : c))
        : [...this.state.categories, record],
    };
    this.enqueueMutation('category', id, 'upsert');
    await this.persistAndEmit(false);
    return record;
  }

  public async deleteCategory(categoryId: string): Promise<void> {
    const now = new Date().toISOString();
    this.state = {
      ...this.state,
      categories: this.state.categories.map((c) =>
        c.id === categoryId ? { ...c, deletedAt: now, updatedAt: now } : c
      ),
      activities: this.state.activities.map((a) =>
        a.categoryId === categoryId ? { ...a, categoryId: null, updatedAt: now } : a
      ),
    };
    this.enqueueMutation('category', categoryId, 'delete');
    await this.persistAndEmit(false);
  }

  public async upsertTag(
    input: { id?: string; name: string; color: string },
    currentUserId: string | null = null
  ): Promise<Tag> {
    const now = new Date().toISOString();
    const cleanName = input.name.trim().toLowerCase().replace(/^#+/, '');
    const existing =
      (input.id && this.state.tags.find((t) => t.id === input.id)) ||
      this.state.tags.find((t) => !t.deletedAt && t.name.toLowerCase() === cleanName);
    const id = existing?.id ?? input.id ?? createId();

    const record: Tag = {
      id,
      userId: existing?.userId ?? currentUserId,
      name: cleanName,
      color: input.color,
      updatedAt: now,
      deletedAt: null,
    };

    this.state = {
      ...this.state,
      tags: existing
        ? this.state.tags.map((t) => (t.id === id ? record : t))
        : [...this.state.tags, record],
    };
    this.enqueueMutation('tag', id, 'upsert');
    await this.persistAndEmit(false);
    return record;
  }

  public async deleteTag(tagId: string): Promise<void> {
    const now = new Date().toISOString();
    this.state = {
      ...this.state,
      tags: this.state.tags.map((t) =>
        t.id === tagId ? { ...t, deletedAt: now, updatedAt: now } : t
      ),
      activities: this.state.activities.map((a) =>
        a.tagIds.includes(tagId)
          ? { ...a, tagIds: a.tagIds.filter((id) => id !== tagId), updatedAt: now }
          : a
      ),
    };
    this.enqueueMutation('tag', tagId, 'delete');
    await this.persistAndEmit(false);
  }

  public async updatePreferences(partial: Partial<UserPreferences>): Promise<void> {
    const reminderPrefsChanged =
      partial.notificationSound !== undefined ||
      partial.customSoundUri !== undefined ||
      partial.bypassMute !== undefined ||
      partial.timeFormat !== undefined;
    const merged = {
      ...DEFAULT_PREFERENCES,
      ...this.state.preferences,
      ...partial,
    };
    const parsed = UserPreferencesSchema.safeParse(merged);
    this.state = {
      ...this.state,
      preferences: parsed.success ? parsed.data : merged,
    };
    await this.persistAndEmit(reminderPrefsChanged);
  }

  /**
   * Stamps all guest-created items (userId === null) with the authenticated
   * user's ID and queues them into the outbox for immediate cloud upload.
   */
  public async mergeGuestWorkspaceToUser(userId: string): Promise<number> {
    let mergedCount = 0;
    const now = new Date().toISOString();

    const nextCategories = this.state.categories.map((cat) => {
      if (!cat.userId) {
        mergedCount += 1;
        this.enqueueMutation('category', cat.id, 'upsert');
        return { ...cat, userId, updatedAt: now };
      }
      return cat;
    });

    const nextTags = this.state.tags.map((tag) => {
      if (!tag.userId) {
        mergedCount += 1;
        this.enqueueMutation('tag', tag.id, 'upsert');
        return { ...tag, userId, updatedAt: now };
      }
      return tag;
    });

    const nextActivities = this.state.activities.map((act) => {
      if (!act.userId) {
        mergedCount += 1;
        this.enqueueMutation('activity', act.id, 'upsert');
        return { ...act, userId, updatedAt: now };
      }
      return act;
    });

    this.state = {
      ...this.state,
      categories: nextCategories,
      tags: nextTags,
      activities: nextActivities,
    };

    if (mergedCount > 0) {
      await this.persistAndEmit(false);
    }
    return mergedCount;
  }

  /**
   * Clears all account-owned items and pending cloud mutations from local
   * storage when a user signs out, preventing private notes from remaining
   * readable on shared browsers or devices and cancelling scheduled alarms.
   */
  public async clearAccountDataOnSignOut(userId: string | null): Promise<void> {
    const isAccountOwned = (ownerId: string | null) =>
      ownerId !== null && (!userId || ownerId === userId);

    const removedActivityIds = new Set(
      this.state.activities.filter((a) => isAccountOwned(a.userId)).map((a) => a.id)
    );
    const removedCategoryIds = new Set(
      this.state.categories.filter((c) => isAccountOwned(c.userId)).map((c) => c.id)
    );
    const removedTagIds = new Set(
      this.state.tags.filter((t) => isAccountOwned(t.userId)).map((t) => t.id)
    );

    this.state = {
      ...this.state,
      activities: this.state.activities.filter((a) => !isAccountOwned(a.userId)),
      categories: this.state.categories.filter((c) => !isAccountOwned(c.userId)),
      tags: this.state.tags.filter((t) => !isAccountOwned(t.userId)),
      outbox: this.state.outbox.filter((m) => {
        if (m.entityType === 'activity') return !removedActivityIds.has(m.entityId);
        if (m.entityType === 'category') return !removedCategoryIds.has(m.entityId);
        if (m.entityType === 'tag') return !removedTagIds.has(m.entityId);
        return true;
      }),
      lastSyncedAt: null,
      syncStatus: 'offline-guest',
      syncError: null,
    };

    await this.persistAndEmit(true);
  }

  /**
   * Flushes local outbox mutations to Supabase and pulls remote updates
   * using Last-Write-Wins (updatedAt) reconciliation.
   */
  public async syncWithSupabase(
    supabase: SupabaseClient | null,
    userId: string | null
  ): Promise<void> {
    if (!supabase || !userId) {
      this.state = { ...this.state, syncStatus: 'offline-guest', syncError: null };
      this.emit();
      return;
    }

    this.state = { ...this.state, syncStatus: 'syncing', syncError: null };
    this.emit();

    try {
      await this.mergeGuestWorkspaceToUser(userId);

      // 1. Push categories in outbox
      const catMutations = this.state.outbox.filter((m) => m.entityType === 'category');
      for (const mut of catMutations) {
        const cat = this.state.categories.find((c) => c.id === mut.entityId);
        if (!cat) continue;
        const { error } = await supabase.from('categories').upsert({
          id: cat.id,
          user_id: userId,
          name: cat.name,
          color: cat.color,
          icon: cat.icon,
          sort_order: cat.sortOrder,
          updated_at: cat.updatedAt,
          deleted_at: cat.deletedAt,
        });
        if (error) throw error;
      }

      // 2. Push tags in outbox
      const tagMutations = this.state.outbox.filter((m) => m.entityType === 'tag');
      for (const mut of tagMutations) {
        const tag = this.state.tags.find((t) => t.id === mut.entityId);
        if (!tag) continue;
        const { error } = await supabase.from('tags').upsert({
          id: tag.id,
          user_id: userId,
          name: tag.name,
          color: tag.color,
          updated_at: tag.updatedAt,
          deleted_at: tag.deletedAt,
        });
        if (error) throw error;
      }

      // 3. Push activities + subtasks + reminders + activity_tags in outbox
      const actMutations = this.state.outbox.filter((m) => m.entityType === 'activity');
      for (const mut of actMutations) {
        const act = this.state.activities.find((a) => a.id === mut.entityId);
        if (!act) continue;
        const { error: actErr } = await supabase.from('activities').upsert({
          id: act.id,
          user_id: userId,
          category_id: act.categoryId,
          title: act.title,
          rich_notes: act.richNotes,
          priority: act.priority,
          deadline: act.deadline,
          recurrence_rule: act.recurrenceRule,
          completed: act.completed,
          completed_at: act.completedAt,
          archived: act.archived,
          archived_at: act.archivedAt,
          created_at: act.createdAt,
          updated_at: act.updatedAt,
          deleted_at: act.deletedAt,
        });
        if (actErr) throw actErr;

        // Replace join & child rows cleanly
        await supabase.from('activity_tags').delete().eq('activity_id', act.id);
        if (act.tagIds.length > 0) {
          await supabase.from('activity_tags').insert(
            act.tagIds.map((tagId) => ({ activity_id: act.id, tag_id: tagId }))
          );
        }

        await supabase.from('subtasks').delete().eq('activity_id', act.id);
        if (act.subtasks.length > 0) {
          await supabase.from('subtasks').insert(
            act.subtasks.map((st) => ({
              id: st.id,
              activity_id: act.id,
              title: st.title,
              completed: st.completed,
              sort_order: st.sortOrder,
              updated_at: st.updatedAt,
            }))
          );
        }

        await supabase.from('reminders').delete().eq('activity_id', act.id);
        if (act.reminders.length > 0) {
          await supabase.from('reminders').insert(
            act.reminders.map((rem) => ({
              id: rem.id,
              activity_id: act.id,
              label: rem.label,
              value: rem.value,
              unit: rem.unit,
              offset_minutes: rem.offsetMinutes,
              channels: rem.channels,
              trigger_at: rem.triggerAt,
              sent_at: rem.sentAt,
              enabled: rem.enabled,
            }))
          );
        }
      }

      // 4. Pull remote state and reconcile via Last-Write-Wins (updatedAt)
      const [remoteCats, remoteTags, remoteActs] = await Promise.all([
        supabase.from('categories').select('*').eq('user_id', userId),
        supabase.from('tags').select('*').eq('user_id', userId),
        supabase
          .from('activities')
          .select('*, subtasks(*), reminders(*), activity_tags(tag_id)')
          .eq('user_id', userId),
      ]);

      if (remoteCats.error) throw remoteCats.error;
      if (remoteTags.error) throw remoteTags.error;
      if (remoteActs.error) throw remoteActs.error;

      const catMap = new Map(this.state.categories.map((c) => [c.id, c]));
      for (const row of remoteCats.data ?? []) {
        const local = catMap.get(row.id);
        if (!local || new Date(row.updated_at) >= new Date(local.updatedAt)) {
          catMap.set(row.id, {
            id: row.id,
            userId: row.user_id,
            name: row.name,
            color: row.color,
            icon: row.icon ?? 'folder',
            sortOrder: row.sort_order ?? 0,
            updatedAt: row.updated_at,
            deletedAt: row.deleted_at,
          });
        }
      }

      const tagMap = new Map(this.state.tags.map((t) => [t.id, t]));
      for (const row of remoteTags.data ?? []) {
        const local = tagMap.get(row.id);
        if (!local || new Date(row.updated_at) >= new Date(local.updatedAt)) {
          tagMap.set(row.id, {
            id: row.id,
            userId: row.user_id,
            name: row.name,
            color: row.color,
            updatedAt: row.updated_at,
            deletedAt: row.deleted_at,
          });
        }
      }

      const actMap = new Map(this.state.activities.map((a) => [a.id, a]));
      for (const row of remoteActs.data ?? []) {
        const local = actMap.get(row.id);
        if (!local || new Date(row.updated_at) >= new Date(local.updatedAt)) {
          actMap.set(row.id, {
            id: row.id,
            userId: row.user_id,
            categoryId: row.category_id,
            tagIds: (row.activity_tags ?? []).map((at: { tag_id: string }) => at.tag_id),
            title: row.title,
            richNotes: row.rich_notes ?? '',
            priority: row.priority ?? 'medium',
            deadline: row.deadline,
            recurrenceRule: row.recurrence_rule ?? null,
            subtasks: (row.subtasks ?? [])
              .map((st: Record<string, unknown>) => ({
                id: String(st.id),
                activityId: row.id,
                title: String(st.title),
                completed: Boolean(st.completed),
                sortOrder: Number(st.sort_order ?? 0),
                updatedAt: String(st.updated_at ?? row.updated_at),
              }))
              .sort((a: Subtask, b: Subtask) => a.sortOrder - b.sortOrder),
            reminders: (row.reminders ?? []).map((rem: Record<string, unknown>) => ({
              id: String(rem.id),
              activityId: row.id,
              label: String(rem.label),
              value: Number(rem.value ?? 1),
              unit: (rem.unit as 'minutes' | 'hours' | 'days') ?? 'hours',
              offsetMinutes: Number(rem.offset_minutes ?? 60),
              channels: (rem.channels as Array<'local' | 'push' | 'web_push' | 'email'>) ?? ['local'],
              triggerAt: String(rem.trigger_at),
              sentAt: rem.sent_at ? String(rem.sent_at) : null,
              enabled: Boolean(rem.enabled ?? true),
            })),
            completed: Boolean(row.completed),
            completedAt: row.completed_at,
            archived: Boolean(row.archived),
            archivedAt: row.archived_at ?? null,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            deletedAt: row.deleted_at,
          });
        }
      }

      // 5. Best-effort sync of user preferences with public.profiles (backward-compatible)
      // Keep device-local `customSoundUri` (base64 data URI on web / file:// URI on mobile)
      // out of cloud JSONB so audio blobs never bloat or leak across devices.
      let nextPreferences = this.state.preferences;
      const localCustomSoundUri = this.state.preferences.customSoundUri;
      const localCustomSoundName = this.state.preferences.customSoundName;
      try {
        const { data: profileRow, error: profileErr } = await supabase
          .from('profiles')
          .select('preferences, updated_at')
          .eq('id', userId)
          .maybeSingle();

        if (!profileErr && profileRow && profileRow.preferences) {
          const parsedRemote = UserPreferencesSchema.safeParse({
            ...DEFAULT_PREFERENCES,
            ...this.state.preferences,
            ...(profileRow.preferences as Record<string, unknown>),
            customSoundUri: localCustomSoundUri,
            customSoundName: localCustomSoundName,
          });
          if (parsedRemote.success && !this.state.lastSyncedAt) {
            nextPreferences = parsedRemote.data;
          }
        }

        if (!profileErr) {
          const cloudSafePreferences: UserPreferences = {
            ...nextPreferences,
            customSoundUri: null,
          };
          await supabase
            .from('profiles')
            .update({
              theme: nextPreferences.theme,
              push_reminders_enabled: nextPreferences.pushRemindersEnabled,
              email_reminders_enabled: nextPreferences.emailRemindersEnabled,
              preferences: cloudSafePreferences,
              updated_at: new Date().toISOString(),
            })
            .eq('id', userId);
        }
      } catch {
        // Ignore if remote profiles table has not applied migration 0002 yet
      }

      this.state = {
        ...this.state,
        categories: Array.from(catMap.values()),
        tags: Array.from(tagMap.values()),
        activities: Array.from(actMap.values()),
        preferences: nextPreferences,
        outbox: [],
        lastSyncedAt: new Date().toISOString(),
        syncStatus: 'synced',
        syncError: null,
      };
      await this.persistAndEmit(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Sync failed';
      this.state = {
        ...this.state,
        syncStatus: 'error',
        syncError: message,
      };
      this.emit();
    }
  }
}
