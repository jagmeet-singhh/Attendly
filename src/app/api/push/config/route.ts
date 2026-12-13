import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { getVapidConfig } from '@/lib/push/vapid';
import { notificationPreferenceSchema } from '@/lib/validation/timetable';

export async function GET() {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const vapid = getVapidConfig();
  const repo = getRepository();
  const [preference, subscriptions, outbox] = await Promise.all([
    repo.getNotificationPreference(session.userId),
    repo.listPushSubscriptions(session.userId),
    repo.listOutbox(session.userId),
  ]);

  const nowIso = new Date().toISOString();
  const upcomingOutbox = outbox
    .filter((o) => o.status === 'pending' && o.scheduled_at >= nowIso)
    .slice(0, 5);
  const recentOutbox = outbox
    .filter((o) => o.status !== 'pending' || o.scheduled_at < nowIso)
    .slice(-8)
    .reverse();

  return NextResponse.json({
    vapidPublicKey: vapid.publicKey,
    isEphemeralLocalVapid: vapid.isEphemeralLocal,
    preference,
    subscriptionsCount: subscriptions.length,
    subscriptions: subscriptions.map((s) => ({
      id: s.id,
      endpointPreview: `${s.endpoint.slice(0, 48)}...`,
      created_at: s.created_at,
    })),
    upcomingOutbox,
    recentOutbox,
  });
}

export async function PUT(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = notificationPreferenceSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid notification settings' },
      { status: 400 }
    );
  }

  const repo = getRepository();
  const preference = await repo.upsertNotificationPreference({
    user_id: session.userId,
    enabled: parsed.data.enabled,
    reminder_offset_minutes: parsed.data.reminder_offset_minutes,
  });

  await repo.reschedulePendingOutboxForUser(session.userId, parsed.data.reminder_offset_minutes);

  return NextResponse.json({ preference });
}
