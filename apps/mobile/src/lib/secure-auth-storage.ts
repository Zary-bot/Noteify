import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Isolated storage adapter for Supabase mobile auth sessions.
 *
 * NOTE (M-3): Currently backed by AsyncStorage because `expo-secure-store` is not
 * yet installed in `apps/mobile/package.json` (offline sandbox cannot reach npm).
 * Once you run `pnpm --filter @noteify/mobile add expo-secure-store` on an online
 * machine, swap the getItem/setItem/removeItem bodies below to use SecureStore
 * (with 1800-byte chunking for Android Keystore's 2 KB limit) so refresh tokens
 * are hardware-encrypted at rest.
 */
const AUTH_KEY_PREFIX = 'noteify_auth_session_v1:';

export const mobileAuthStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(`${AUTH_KEY_PREFIX}${key}`);
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(`${AUTH_KEY_PREFIX}${key}`, value);
    } catch {
      // Ignore storage quota errors
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${AUTH_KEY_PREFIX}${key}`);
    } catch {
      // Ignore cleanup errors
    }
  },
};
