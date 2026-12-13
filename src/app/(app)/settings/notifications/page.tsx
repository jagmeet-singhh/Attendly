import { NotificationSettingsClient } from '@/components/notifications/NotificationSettingsClient';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { getVapidConfig } from '@/lib/push/vapid';

export default async function NotificationSettingsPage() {
  const session = await getAuthSession();
  if (!session) return null;

  const repo = getRepository();
  const vapid = getVapidConfig();
  const [profile, preference, subscriptions, outbox] = await Promise.all([
    repo.getProfile(session.userId),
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

  return (
    <NotificationSettingsClient
      timeZone={profile.timezone || 'UTC'}
      initialData={{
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
      }}
    />
  );
}
