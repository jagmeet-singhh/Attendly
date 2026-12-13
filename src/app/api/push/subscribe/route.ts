import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { pushSubscribeSchema } from '@/lib/validation/timetable';

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = pushSubscribeSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid push subscription payload' },
      { status: 400 }
    );
  }

  const repo = getRepository();
  const subscription = await repo.upsertPushSubscription({
    user_id: session.userId,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
    expiration_time: parsed.data.expirationTime ?? null,
    active: true,
  });

  const existingPref = await repo.getNotificationPreference(session.userId);
  await repo.upsertNotificationPreference({
    ...existingPref,
    enabled: true,
  });

  return NextResponse.json({ ok: true, subscriptionId: subscription.id });
}

export async function DELETE(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
  if (!body.endpoint) {
    return NextResponse.json({ error: 'Missing endpoint' }, { status: 400 });
  }

  const repo = getRepository();
  await repo.deactivatePushSubscription(body.endpoint);
  return NextResponse.json({ ok: true });
}
