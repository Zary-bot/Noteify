import {
  type Activity,
  type LocalStorageAdapter,
  type WorkspaceSnapshot,
  buildRemindersForDeadline,
  createId,
  createStarterCategoriesAndTags,
} from '@noteify/shared';

const DB_NAME = 'noteify-web-db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const SNAPSHOT_KEY = 'primary';
const LEGACY_V1_STORAGE_KEY = 'noteify-pwa-notes';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

interface LegacyV1Note {
  id?: string;
  title?: string;
  notes?: string;
  deadline?: string;
  dayReminder?: boolean;
  hourReminder?: boolean;
  customReminder?: {
    enabled: boolean;
    value: number;
    unit: 'minutes' | 'hours' | 'days';
  } | null;
  completed?: boolean;
}

function migrateLegacyLocalStorageNotes(): WorkspaceSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LEGACY_V1_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LegacyV1Note[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    const now = new Date().toISOString();
    const starter = createStarterCategoriesAndTags();

    const activities: Activity[] = parsed
      .filter((item) => item && item.title && item.deadline)
      .map((item) => {
        const id = createId();
        const deadlineIso = new Date(item.deadline!).toISOString();
        return {
          id,
          userId: null,
          categoryId: starter.categories[0]?.id ?? null,
          tagIds: [],
          title: String(item.title).slice(0, 140),
          richNotes: item.notes ? String(item.notes) : '',
          priority: 'medium',
          deadline: deadlineIso,
          recurrenceRule: null,
          subtasks: [],
          reminders: buildRemindersForDeadline(id, deadlineIso, {
            dayReminder: item.dayReminder ?? true,
            hourReminder: item.hourReminder ?? true,
            customReminder: item.customReminder ?? null,
          }),
          completed: Boolean(item.completed),
          completedAt: item.completed ? now : null,
          archived: false,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        };
      });

    return {
      activities,
      categories: starter.categories,
      tags: starter.tags,
      outbox: [],
      lastSyncedAt: null,
      preferences: {
        theme: 'system',
        defaultDayReminder: true,
        defaultHourReminder: true,
        pushRemindersEnabled: true,
        emailRemindersEnabled: false,
        notificationSound: 'system',
        customSoundName: null,
        customSoundUri: null,
      },
    };
  } catch {
    return null;
  }
}

export function createIndexedDbAdapter(): LocalStorageAdapter {
  return {
    async load(): Promise<WorkspaceSnapshot | null> {
      if (typeof window === 'undefined' || !('indexedDB' in window)) {
        return null;
      }
      try {
        const db = await openDatabase();
        const stored = await new Promise<WorkspaceSnapshot | null>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get(SNAPSHOT_KEY);
          req.onsuccess = () => resolve((req.result as WorkspaceSnapshot | undefined) ?? null);
          req.onerror = () => reject(req.error);
        });
        db.close();

        if (stored) return stored;

        // Seamlessly migrate any v1 Noteify PWA localStorage activities
        const migrated = migrateLegacyLocalStorageNotes();
        if (migrated) {
          await this.save(migrated);
          return migrated;
        }
        return null;
      } catch {
        return null;
      }
    },

    async save(snapshot: WorkspaceSnapshot): Promise<void> {
      if (typeof window === 'undefined' || !('indexedDB' in window)) {
        return;
      }
      try {
        const db = await openDatabase();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(snapshot, SNAPSHOT_KEY);
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
        db.close();
      } catch {
        // Fallback silently if IndexedDB quota or private browsing blocks write
      }
    },
  };
}
