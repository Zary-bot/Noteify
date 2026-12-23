// Supabase Edge Function: dispatch-reminders
// Invoked every minute via pg_cron + pg_net to deliver due cloud reminders
// across Expo Push (FCM/APNs) and Resend Email.
//
// Security:
// - Server-to-server POST only (no wildcard CORS).
// - Requires CRON_SECRET in `Authorization: Bearer <CRON_SECRET>` or `x-cron-secret`,
//   verified with a constant-time comparison before touching service-role queries.
// - HTML-escapes user-controlled fields in outbound emails.
// - Only marks reminders as sent when delivery succeeds.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  const maxLen = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function extractCallerSecret(req: Request): string | null {
  const authHeader = req.headers.get('authorization')?.trim() ?? '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cronHeader = req.headers.get('x-cron-secret')?.trim() ?? '';
  return cronHeader || null;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  const expectedCronSecret = Deno.env.get('CRON_SECRET')?.trim() ?? '';
  if (!expectedCronSecret) {
    return Response.json(
      { error: 'CRON_SECRET is not configured on this Edge Function' },
      { status: 500 }
    );
  }

  const providedSecret = extractCallerSecret(req);
  if (!providedSecret || !timingSafeEqual(providedSecret, expectedCronSecret)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const fromEmail = Deno.env.get('REMINDER_FROM_EMAIL') ?? 'Noteify <reminders@noteify.app>';

  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ error: 'Missing Supabase service configuration' }, { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const nowIso = new Date().toISOString();

  // Fetch due unsent reminders for active incomplete activities
  const { data: dueReminders, error } = await admin
    .from('reminders')
    .select(`
      id,
      label,
      channels,
      trigger_at,
      activities!inner (
        id,
        user_id,
        title,
        deadline,
        completed,
        archived,
        deleted_at
      )
    `)
    .eq('enabled', true)
    .is('sent_at', null)
    .lte('trigger_at', nowIso)
    .limit(100);

  if (error) {
    console.error('[dispatch-reminders] query failed:', error.message);
    return Response.json({ error: 'Failed to query due reminders' }, { status: 500 });
  }

  let dispatchedCount = 0;
  let failedCount = 0;

  for (const rem of dueReminders ?? []) {
    const activity = Array.isArray(rem.activities) ? rem.activities[0] : rem.activities;
    if (!activity || activity.completed || activity.archived || activity.deleted_at) {
      await admin.from('reminders').update({ sent_at: nowIso }).eq('id', rem.id);
      continue;
    }

    const channels: string[] = rem.channels ?? [];
    let allSucceeded = true;

    // 1. Mobile Expo Push / FCM
    if (channels.includes('push')) {
      const { data: tokens } = await admin
        .from('push_subscriptions')
        .select('token_or_endpoint')
        .eq('user_id', activity.user_id)
        .eq('platform', 'expo');

      if (tokens && tokens.length > 0) {
        const pushRes = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            tokens.map((t) => ({
              to: t.token_or_endpoint,
              sound: 'default',
              title: `${activity.title} (${rem.label})`,
              body: `Deadline: ${new Date(activity.deadline).toLocaleString()}`,
              data: { activityId: activity.id },
            }))
          ),
        });
        if (!pushRes.ok) {
          allSucceeded = false;
          console.error('[dispatch-reminders] Expo push failed:', pushRes.status);
        }
      }
    }

    // 2. Email Reminder via Resend
    if (channels.includes('email') && resendApiKey) {
      const { data: profile } = await admin
        .from('profiles')
        .select('email, email_reminders_enabled')
        .eq('id', activity.user_id)
        .single();

      if (profile?.email && profile.email_reminders_enabled) {
        const safeTitle = escapeHtml(String(activity.title ?? ''));
        const safeDeadline = escapeHtml(new Date(activity.deadline).toUTCString());
        const emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [profile.email],
            subject: `Reminder: ${activity.title} is due (${rem.label})`,
            html: `<p>Your activity <strong>${safeTitle}</strong> is scheduled for <strong>${safeDeadline}</strong>.</p><p>Open Noteify on web or mobile to review notes and subtasks.</p>`,
          }),
        });
        if (!emailRes.ok) {
          allSucceeded = false;
          console.error('[dispatch-reminders] Resend email failed:', emailRes.status);
        }
      }
    }

    if (allSucceeded) {
      await admin.from('reminders').update({ sent_at: nowIso }).eq('id', rem.id);
      dispatchedCount += 1;
    } else {
      failedCount += 1;
    }
  }

  return Response.json({ ok: true, dispatchedCount, failedCount, checkedAt: nowIso });
});
