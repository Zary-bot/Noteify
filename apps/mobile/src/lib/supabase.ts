import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { mobileAuthStorage } from './secure-auth-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

function isSafeSupabaseUrl(raw: string): boolean {
  if (!raw || raw.includes('your-project-ref')) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' ||
        parsed.hostname === '127.0.0.1' ||
        parsed.hostname === '10.0.2.2')
    );
  } catch {
    return false;
  }
}

export const isMobileSupabaseConfigured =
  Boolean(supabaseAnonKey) && isSafeSupabaseUrl(supabaseUrl);

let mobileClient: SupabaseClient | null = null;

export function getMobileSupabaseClient(): SupabaseClient | null {
  if (!isMobileSupabaseConfigured) return null;
  if (!mobileClient) {
    mobileClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: mobileAuthStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return mobileClient;
}
