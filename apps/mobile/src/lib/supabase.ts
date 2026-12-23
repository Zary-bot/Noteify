import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { mobileAuthStorage } from './secure-auth-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isMobileSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-ref') &&
  supabaseUrl.startsWith('http');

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
