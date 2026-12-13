import { sendNotification, setVapidDetails } from 'web-push';
import { getVapidConfig } from './vapid';

export interface PushNotificationPayload {
  title: string;
  body: string;
  occurrenceId?: string;
  subjectLabel?: string;
  url: string;
  tag?: string;
}

export interface PushDeliveryResult {
  ok: boolean;
  expired?: boolean;
  error?: string;
}

export async function sendWebPushNotification(
  subscription: { endpoint: string; p256dh: string; auth: string },
  payload: PushNotificationPayload
): Promise<PushDeliveryResult> {
  const vapid = getVapidConfig();
  setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  try {
    await sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.p256dh,
          auth: subscription.auth,
        },
      },
      JSON.stringify(payload)
    );
    return { ok: true };
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    const message = err instanceof Error ? err.message : String(err);
    const expired = statusCode === 404 || statusCode === 410;
    return { ok: false, expired, error: message };
  }
}
