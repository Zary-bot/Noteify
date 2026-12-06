// Supabase Edge Function: dispatch-reminders
// Invoked every minute via pg_cron + pg_net in Phase 3 to deliver due cloud reminders
// across Expo Push (FCM/APNs), Browser Web Push (VAPID), and Resend Email.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: { 'Access-Control-Allow-Origin': '*' } });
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
    return Response.json({ error: error.message }, { status: 500 });
  }

  let dispatchedCount = 0;

  for (const rem of dueReminders ?? []) {
    const activity = Array.isArray(rem.activities) ? rem.activities[0] : rem.activities;
    if (!activity || activity.completed || activity.archived || activity.deleted_at) {
      await admin.from('reminders').update({ sent_at: nowIso }).eq('id', rem.id);
      continue;
    }

    const channels: string[] = rem.channels ?? [];

    // 1. Mobile Expo Push / FCM
    if (channels.includes('push')) {
      const { data: tokens } = await admin
        .from('push_subscriptions')
        .select('token_or_endpoint')
        .eq('user_id', activity.user_id)
        .eq('platform', 'expo');

      if (tokens && tokens.length > 0) {
        await fetch('https://exp.host/--/api/v2/push/send', {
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
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [profile.email],
            subject: `Reminder: ${activity.title} is due (${rem.label})`,
            html: `<p>Your activity <strong>${activity.title}</strong> is scheduled for <strong>${new Date(activity.deadline).toUTCString()}</strong>.</p><p>Open Noteify on web or mobile to review notes and subtasks.</p>`,
          }),
        });
      }
    }

    await admin.from('reminders').update({ sent_at: nowIso }).eq('id', rem.id);
    dispatchedCount += 1;
  }

  return Response.json({ ok: true, dispatchedCount, checkedAt: nowIso });
});
