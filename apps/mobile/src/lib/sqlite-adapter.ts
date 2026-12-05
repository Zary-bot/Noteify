import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SQLite from 'expo-sqlite';
import type { LocalStorageAdapter, WorkspaceSnapshot } from '@noteify/shared';

const DB_NAME = 'noteify_v2.db';
const FALLBACK_KEY = 'noteify_mobile_snapshot_v2';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(DB_NAME);
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS kv_store (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

export function createMobileSqliteAdapter(): LocalStorageAdapter {
  return {
    async load(): Promise<WorkspaceSnapshot | null> {
      try {
        if (Platform.OS === 'web') {
          const raw = await AsyncStorage.getItem(FALLBACK_KEY);
          return raw ? (JSON.parse(raw) as WorkspaceSnapshot) : null;
        }
        const db = await getDatabase();
        const row = await db.getFirstAsync<{ value: string }>(
          'SELECT value FROM kv_store WHERE key = ?',
          ['primary_workspace']
        );
        return row?.value ? (JSON.parse(row.value) as WorkspaceSnapshot) : null;
      } catch {
        const raw = await AsyncStorage.getItem(FALLBACK_KEY);
        return raw ? (JSON.parse(raw) as WorkspaceSnapshot) : null;
      }
    },

    async save(snapshot: WorkspaceSnapshot): Promise<void> {
      const serialized = JSON.stringify(snapshot);
      try {
        if (Platform.OS === 'web') {
          await AsyncStorage.setItem(FALLBACK_KEY, serialized);
          return;
        }
        const db = await getDatabase();
        await db.runAsync(
          `INSERT INTO kv_store (key, value, updated_at)
           VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`,
          ['primary_workspace', serialized, new Date().toISOString()]
        );
      } catch {
        await AsyncStorage.setItem(FALLBACK_KEY, serialized);
      }
    },
  };
}
