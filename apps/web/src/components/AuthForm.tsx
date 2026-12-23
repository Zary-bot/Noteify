'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Cloud } from 'lucide-react';
import { useNoteify } from '@/context/NoteifyProvider';
import { getSupabaseBrowserClient } from '@/lib/supabase';

export function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const { state, supabaseReady } = useNoteify();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const localGuestCount = state.activities.filter(
    (a) => !a.deletedAt && !a.userId
  ).length;

  const isProd = process.env.NODE_ENV === 'production';

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg(
        isProd
          ? 'Cloud sync is currently unavailable. Your desk works 100% offline in Guest Mode right now!'
          : 'Cloud sync credentials are not configured yet (NEXT_PUBLIC_SUPABASE_URL). Your desk works 100% offline in Guest Mode right now!'
      );
      return;
    }

    if (mode === 'signup' && password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() || undefined },
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.push('/app');
        } else {
          setInfoMsg(
            'Check your email inbox to confirm your account—your local guest notes will merge automatically when you return.'
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        router.push('/app');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleOAuth = async () => {
    setErrorMsg(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMsg(
        isProd
          ? 'Google sign-in is not enabled on this deployment yet. You can continue using the offline desk immediately!'
          : 'Configure NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local to enable Google OAuth. You can continue using the offline desk immediately!'
      );
      return;
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      setErrorMsg(error.message);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <Link href="/" className="brand-link" id="auth-brand-home">
            <span className="brand-mark">N</span>
            <span>Noteify</span>
          </Link>
          <Link href="/app" id="auth-back-to-desk" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Offline Desk
          </Link>
        </div>

        <p className="eyebrow">
          {mode === 'login' ? 'Welcome back' : 'Cloud Sync & Backup'}
        </p>
        <h1 className="serif-heading" style={{ margin: '0 0 0.5rem', fontSize: '1.85rem' }}>
          {mode === 'login' ? 'Sign in to your desk' : 'Create your Noteify account'}
        </h1>
        <p style={{ margin: '0 0 1.25rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Sync activities, Markdown notes, tags, and cloud push reminders across Android,
          iOS, and the web.
        </p>

        {localGuestCount > 0 && (
          <div
            style={{
              marginBottom: '1.15rem',
              padding: '0.75rem 0.9rem',
              borderRadius: '11px',
              background: 'var(--accent-sage-soft)',
              color: 'var(--accent-sage)',
              fontSize: '0.82rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            <Cloud size={16} />
            <span>
              {localGuestCount} local guest {localGuestCount === 1 ? 'activity' : 'activities'} on
              this browser will merge automatically upon sign-in.
            </span>
          </div>
        )}

        {!supabaseReady && (
          <div
            style={{
              marginBottom: '1.15rem',
              padding: '0.75rem 0.9rem',
              borderRadius: '11px',
              background: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
              fontSize: '0.8rem',
            }}
          >
            <strong>Developer note:</strong> Supabase env vars are not set yet in{' '}
            <code>apps/web/.env.local</code>. You can continue using the full{' '}
            <Link href="/app" style={{ color: 'var(--accent-coral)', fontWeight: 600 }}>
              Offline Guest Desk
            </Link>{' '}
            right away.
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            style={{
              marginBottom: '1rem',
              padding: '0.7rem 0.85rem',
              borderRadius: '10px',
              background: 'var(--danger-soft)',
              color: 'var(--danger)',
              fontSize: '0.83rem',
            }}
          >
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div
            role="status"
            style={{
              marginBottom: '1rem',
              padding: '0.7rem 0.85rem',
              borderRadius: '10px',
              background: 'var(--accent-sage-soft)',
              color: 'var(--accent-sage)',
              fontSize: '0.83rem',
            }}
          >
            {infoMsg}
          </div>
        )}

        <button
          type="button"
          id="auth-google-btn"
          className="btn btn-secondary"
          style={{ width: '100%' }}
          onClick={() => void handleGoogleOAuth()}
        >
          Continue with Google
        </button>

        <div className="divider-line">or with email</div>

        <form id="auth-email-form" className="form-stack" onSubmit={handleEmailAuth}>
          {mode === 'signup' && (
            <div>
              <label className="field-label" htmlFor="auth-name-input">
                Name <span className="field-hint">(optional)</span>
              </label>
              <input
                id="auth-name-input"
                className="input"
                placeholder="Alex Rivera"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="auth-email-input">
              Email address
            </label>
            <input
              id="auth-email-input"
              type="email"
              required
              className="input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="auth-password-input">
              Password
            </label>
            <input
              id="auth-password-input"
              type="password"
              required
              minLength={8}
              className="input"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            id="auth-submit-btn"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={loading}
          >
            {loading
              ? 'Working...'
              : mode === 'login'
              ? 'Sign in & sync desk'
              : 'Create account & sync'}
          </button>
        </form>

        <p style={{ margin: '1.35rem 0 0', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          {mode === 'login' ? (
            <>
              New to Noteify?{' '}
              <Link href="/signup" style={{ color: 'var(--accent-coral)', fontWeight: 600 }}>
                Create an account
              </Link>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <Link href="/login" style={{ color: 'var(--accent-coral)', fontWeight: 600 }}>
                Sign in
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}
