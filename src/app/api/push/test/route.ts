import { NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { sendWebPushNotification } from '@/lib/push/sender';

export async function POST() {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const repo = getRepository();
  const [subscriptions, occurrences] = await Promise.all([
    repo.listPushSubscriptions(session.userId),
    repo.listEnrichedOccurrences(session.userId),
  ]);

  if (subscriptions.length === 0) {
    return NextResponse.json(
      { error: 'No active push subscription found. Click "Enable notifications" first.' },
      { status: 400 }
    );
  }

  const pendingOcc = occurrences.find((o) => o.status === 'pending') ?? occurrences[0];
  const subjectLabel = pendingOcc?.subject_name ?? 'Demo Class';
  const url = pendingOcc ? `/attendance?occurrenceId=${pendingOcc.id}` : '/attendance';

  let sentCount = 0;
  let lastError = '';

  for (const sub of subscriptions) {
    const res = await sendWebPushNotification(
      { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
      {
        title: `Test Reminder: ${subjectLabel}`,
        body: 'Class is ending! Tap Present, Absent, or Cancelled to record attendance.',
        occurrenceId: pendingOcc?.id,
        subjectLabel,
        url,
        tag: `attendly-test-${Date.now()}`,
      }
    );

    if (res.ok) {
      sentCount++;
    } else {
      lastError = res.error ?? 'Failed to deliver push';
      if (res.expired) {
        await repo.deactivatePushSubscription(sub.endpoint);
      }
    }
  }

  if (sentCount === 0) {
    return NextResponse.json(
      { error: lastError || 'All push subscriptions failed delivery.' },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, sentCount, occurrenceId: pendingOcc?.id ?? null });
}
