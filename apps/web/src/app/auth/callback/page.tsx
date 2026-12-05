'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      router.replace('/app');
      return;
    }

    supabase.auth.getSession().finally(() => {
      router.replace('/app');
    });
  }, [router]);

  return (
    <main className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <p className="eyebrow">Completing Sign-in</p>
        <h1 className="serif-heading" style={{ margin: '0 0 0.5rem', fontSize: '1.6rem' }}>
          Syncing your Noteify desk…
        </h1>
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Merging local activities and connecting to Supabase Realtime.
        </p>
      </div>
    </main>
  );
}
