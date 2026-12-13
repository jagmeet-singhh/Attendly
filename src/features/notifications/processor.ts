import { getRepository } from '@/lib/data';
import { sendWebPushNotification } from '@/lib/push/sender';
import type { NotificationOutboxItem } from '@/types/attendly';

export interface ProcessDueRemindersResult {
  claimedCount: number;
  sentCount: number;
  failedCount: number;
  cancelledCount: number;
  dispatchedItems: Array<{
    outboxId: string;
    occurrenceId: string;
    subjectName: string;
    status: 'sent' | 'failed' | 'cancelled';
    error?: string;
  }>;
}

/**
 * Claims due notification_outbox rows via lease lock and sends Web Push messages.
 * Optionally scopes processing to a single userId in Local Prototype Mode.
 */
export async function processDueReminders(options?: {
  nowIso?: string;
  userId?: string;
  batchLimit?: number;
}): Promise<ProcessDueRemindersResult> {
  const repo = getRepository();
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const claimed = await repo.claimDueOutboxItems(nowIso, options?.batchLimit ?? 25);

  let sentCount = 0;
  let failedCount = 0;
  let cancelledCount = 0;
  const dispatchedItems: ProcessDueRemindersResult['dispatchedItems'] = [];

  for (const item of claimed) {
    if (options?.userId && item.user_id !== options.userId) {
      // Release lock if scoped to a specific user in local prototype mode
      await repo.updateOutboxItem(item.id, { status: 'pending', locked_at: null, attempts: Math.max(0, item.attempts - 1) });
      continue;
    }

    const res = await dispatchSingleOutboxItem(item);
    dispatchedItems.push(res);
    if (res.status === 'sent') sentCount++;
    else if (res.status === 'cancelled') cancelledCount++;
    else failedCount++;
  }

  return {
    claimedCount: dispatchedItems.length,
    sentCount,
    failedCount,
    cancelledCount,
    dispatchedItems,
  };
}

async function dispatchSingleOutboxItem(item: NotificationOutboxItem): Promise<{
  outboxId: string;
  occurrenceId: string;
  subjectName: string;
  status: 'sent' | 'failed' | 'cancelled';
  error?: string;
}> {
  const repo = getRepository();
  const [occ, pref, subs] = await Promise.all([
    repo.getOccurrenceById(item.user_id, item.occurrence_id),
    repo.getNotificationPreference(item.user_id),
    repo.listPushSubscriptions(item.user_id),
  ]);

  if (!occ || occ.status !== 'pending' || !pref.enabled) {
    await repo.updateOutboxItem(item.id, { status: 'cancelled', locked_at: null });
    return {
      outboxId: item.id,
      occurrenceId: item.occurrence_id,
      subjectName: occ?.subject_name ?? 'Class',
      status: 'cancelled',
    };
  }

  if (subs.length === 0) {
    await repo.updateOutboxItem(item.id, {
      status: item.attempts >= 3 ? 'failed' : 'pending',
      locked_at: null,
      last_error: 'No active push subscription registered for this user.',
    });
    return {
      outboxId: item.id,
      occurrenceId: item.occurrence_id,
      subjectName: occ.subject_name,
      status: 'failed',
      error: 'No active push subscription registered.',
    };
  }

  let delivered = false;
  let lastError = '';

  for (const sub of subs) {
    const result = await sendWebPushNotification(
      { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
      {
        title: `Did you attend ${occ.subject_name}?`,
        body: `${occ.subject_code ? `${occ.subject_code} · ` : ''}Tap Present, Absent, or Cancelled to log attendance.`,
        occurrenceId: occ.id,
        subjectLabel: occ.subject_name,
        url: `/attendance?occurrenceId=${occ.id}`,
        tag: `attendly-occ-${occ.id}`,
      }
    );

    if (result.ok) {
      delivered = true;
    } else {
      lastError = result.error ?? 'Push delivery error';
      if (result.expired) {
        await repo.deactivatePushSubscription(sub.endpoint);
      }
    }
  }

  if (delivered) {
    await repo.updateOutboxItem(item.id, {
      status: 'sent',
      sent_at: new Date().toISOString(),
      locked_at: null,
      last_error: null,
    });
    return {
      outboxId: item.id,
      occurrenceId: item.occurrence_id,
      subjectName: occ.subject_name,
      status: 'sent',
    };
  }

  await repo.updateOutboxItem(item.id, {
    status: item.attempts >= 3 ? 'failed' : 'pending',
    locked_at: null,
    last_error: lastError,
  });

  return {
    outboxId: item.id,
    occurrenceId: item.occurrence_id,
    subjectName: occ.subject_name,
    status: 'failed',
    error: lastError,
  };
}
