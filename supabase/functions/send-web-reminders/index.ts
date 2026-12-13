// Supabase Edge Function: send-web-reminders
// Invoked by Supabase Cron every minute with CRON_SECRET.
// Claims due notification_outbox rows with a lease lock and delivers Web Push messages.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

Deno.serve(async (req) => {
  const cronSecret = Deno.env.get('CRON_SECRET');
  const authHeader = req.headers.get('Authorization');
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const vapidPublicKey = Deno.env.get('NEXT_PUBLIC_VAPID_PUBLIC_KEY')!;
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')!;
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') || 'mailto:support@attendly.local';

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data: claimed, error: claimErr } = await admin.rpc('claim_due_notification_outbox', {
    batch_limit: 50,
    lease_seconds: 120,
  });

  if (claimErr) {
    return new Response(JSON.stringify({ error: claimErr.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let sentCount = 0;
  let failedCount = 0;

  for (const row of claimed ?? []) {
    try {
      const { data: occ } = await admin
        .from('class_occurrences')
        .select('id, status, subject_id, subjects(name, code)')
        .eq('id', row.occurrence_id)
        .single();

      if (!occ || occ.status !== 'pending') {
        await admin
          .from('notification_outbox')
          .update({ status: 'cancelled', locked_at: null })
          .eq('id', row.id);
        continue;
      }

      const { data: subs } = await admin
        .from('web_push_subscriptions')
        .select('*')
        .eq('user_id', row.user_id)
        .eq('active', true);

      if (!subs || subs.length === 0) {
        await admin
          .from('notification_outbox')
          .update({
            status: row.attempts >= 3 ? 'failed' : 'pending',
            locked_at: null,
            last_error: 'No active push subscriptions',
          })
          .eq('id', row.id);
        failedCount++;
        continue;
      }

      const subjectObj = Array.isArray(occ.subjects) ? occ.subjects[0] : occ.subjects;
      const subjectLabel = subjectObj?.name || 'Class';
      const payload = JSON.stringify({
        title: `Did you attend ${subjectLabel}?`,
        body: 'Tap Present, Absent, or Cancelled to record attendance.',
        occurrenceId: occ.id,
        subjectLabel,
        url: `/attendance?occurrenceId=${occ.id}`,
      });

      let deliveredToAny = false;
      for (const sub of subs) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            payload
          );
          deliveredToAny = true;
        } catch (pushErr: unknown) {
          const statusCode = (pushErr as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await admin
              .from('web_push_subscriptions')
              .update({ active: false })
              .eq('id', sub.id);
          }
        }
      }

      if (deliveredToAny) {
        await admin
          .from('notification_outbox')
          .update({ status: 'sent', sent_at: new Date().toISOString(), locked_at: null, last_error: null })
          .eq('id', row.id);
        sentCount++;
      } else {
        await admin
          .from('notification_outbox')
          .update({
            status: row.attempts >= 3 ? 'failed' : 'pending',
            locked_at: null,
            last_error: 'Push delivery failed for all active subscriptions',
          })
          .eq('id', row.id);
        failedCount++;
      }
    } catch (err) {
      await admin
        .from('notification_outbox')
        .update({
          status: row.attempts >= 3 ? 'failed' : 'pending',
          locked_at: null,
          last_error: String(err),
        })
        .eq('id', row.id);
      failedCount++;
    }
  }

  return new Response(
    JSON.stringify({ ok: true, claimed: (claimed ?? []).length, sentCount, failedCount }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
