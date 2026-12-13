'use client';

import {
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Play,
  RefreshCw,
  Send,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { subscribeToBrowserPush } from '@/components/notifications/push-client';
import type { NotificationOutboxItem, NotificationPreference } from '@/types/attendly';

interface PushConfigData {
  vapidPublicKey: string;
  isEphemeralLocalVapid: boolean;
  preference: NotificationPreference;
  subscriptionsCount: number;
  subscriptions: Array<{ id: string; endpointPreview: string; created_at: string }>;
  upcomingOutbox: NotificationOutboxItem[];
  recentOutbox: NotificationOutboxItem[];
}

const emptySubscribe = () => () => {};

export function NotificationSettingsClient({
  initialData,
  timeZone,
}: {
  initialData: PushConfigData;
  timeZone: string;
}) {
  const [data, setData] = useState(initialData);
  const [permissionOverride, setPermissionOverride] = useState<
    NotificationPermission | 'unsupported' | null
  >(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const detectedPermission = useSyncExternalStore<NotificationPermission | 'unsupported'>(
    emptySubscribe,
    () => (typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'),
    () => 'default'
  );
  const permission = permissionOverride ?? detectedPermission;

  async function refreshConfig() {
    const res = await fetch('/api/push/config');
    if (res.ok) {
      setData(await res.json());
    }
  }

  async function handleEnableNotifications() {
    setBusy('enable');
    setMessage(null);
    try {
      const result = await subscribeToBrowserPush(data.vapidPublicKey);
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setPermissionOverride(Notification.permission);
      }
      if (!result.ok) {
        throw new Error(result.error || 'Could not enable push notifications');
      }
      await refreshConfig();
      setMessage({
        type: 'ok',
        text: 'Notifications enabled and Web Push subscription saved on the server.',
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Enable failed',
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleUpdatePreference(patch: Partial<NotificationPreference>) {
    setBusy('pref');
    setMessage(null);
    try {
      const next = {
        enabled: patch.enabled ?? data.preference.enabled,
        reminder_offset_minutes:
          patch.reminder_offset_minutes ?? data.preference.reminder_offset_minutes,
      };
      const res = await fetch('/api/push/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Could not update preference');
      await refreshConfig();
      setMessage({ type: 'ok', text: 'Reminder timing saved and pending outbox updated.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Preference update failed',
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleSendTest() {
    setBusy('test');
    setMessage(null);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Test notification failed');
      setMessage({
        type: 'ok',
        text: `Test notification sent to ${resData.sentCount} subscribed device(s).`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Test send failed',
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleScheduleAndTriggerDemo() {
    setBusy('demo');
    setMessage(null);
    try {
      const res = await fetch('/api/occurrences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'schedule_quick_demo', endsInSeconds: 5 }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Could not schedule demo class');

      setMessage({
        type: 'ok',
        text: `Scheduled "${resData.subjectName}" ending in 5 seconds. Waiting for reminder trigger...`,
      });

      await new Promise((resolve) => setTimeout(resolve, 5500));
      const procRes = await fetch('/api/push/process-due', { method: 'POST' });
      const procData = await procRes.json();
      await refreshConfig();

      if (procData.sentCount > 0) {
        setMessage({
          type: 'ok',
          text: `Automatic end-of-class reminder dispatched! Check your OS/phone notification for Present / Absent / Cancelled actions.`,
        });
      } else {
        setMessage({
          type: 'err',
          text:
            procData.dispatchedItems?.[0]?.error ||
            'Demo class ended, but no active browser push subscription received it. Click "Enable notifications" first.',
        });
      }
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Demo reminder failed',
      });
    } finally {
      setBusy(null);
    }
  }

  async function handleProcessDueNow() {
    setBusy('process');
    setMessage(null);
    try {
      const res = await fetch('/api/push/process-due', { method: 'POST' });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Failed to process outbox');
      await refreshConfig();
      setMessage({
        type: 'ok',
        text: `Processed ${resData.claimedCount} due outbox row(s): ${resData.sentCount} sent, ${resData.cancelledCount} skipped, ${resData.failedCount} failed.`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Process error',
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
          Notification &amp; Reminder Settings
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Configure Web Push reminders so Attendly notifies you automatically when each class is about to end.
        </p>
      </div>

      {message && (
        <div
          role="status"
          className={`rounded-xl border p-4 text-sm font-medium ${
            message.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
              : 'border-red-200 bg-red-50 text-[#DC2626]'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Separate Browser Permission & Server Subscription Status */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              1. Browser permission
            </span>
            <Bell className="h-4 w-4 text-[#2563EB]" />
          </div>
          <p className="mt-2 text-lg font-semibold capitalize text-[#14213D]">{permission}</p>
          <p className="mt-1 text-xs text-[#64748B]">
            {permission === 'granted'
              ? 'Browser allows Attendly to display notifications even when minimized.'
              : permission === 'denied'
                ? 'Blocked in browser site settings. Click the lock icon in your address bar to allow.'
                : 'Click "Enable notifications" below to grant permission.'}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              2. Server push subscription
            </span>
            <CheckCircle2
              className={`h-4 w-4 ${
                data.subscriptionsCount > 0 ? 'text-[#16A34A]' : 'text-[#64748B]'
              }`}
            />
          </div>
          <p className="mt-2 text-lg font-semibold text-[#14213D]">
            {data.subscriptionsCount > 0
              ? `Subscribed (${data.subscriptionsCount} device${data.subscriptionsCount > 1 ? 's' : ''})`
              : 'Not subscribed'}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {data.isEphemeralLocalVapid
              ? 'Using auto-generated local VAPID keys (.attendly-local-vapid.json).'
              : 'Using configured production VAPID keys.'}
          </p>
        </div>
      </div>

      {/* Primary Actions & Reminder Timing */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#14213D]">Push subscription &amp; test</h2>
            <p className="text-xs text-[#64748B]">
              Subscribe this phone or desktop browser, then verify with a test notification.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleEnableNotifications}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <BellRing className="h-4 w-4" />
              <span>{busy === 'enable' ? 'Subscribing...' : 'Enable notifications'}</span>
            </button>
            <button
              type="button"
              disabled={busy !== null || data.subscriptionsCount === 0}
              onClick={handleSendTest}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#14213D] hover:bg-slate-50 disabled:opacity-50"
            >
              <Send className="h-4 w-4 text-[#2563EB]" />
              <span>{busy === 'test' ? 'Sending...' : 'Send test notification'}</span>
            </button>
          </div>
        </div>

        <div className="border-t border-[#E2E8F0] pt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reminder-offset"
              className="flex items-center gap-1.5 text-sm font-medium text-[#14213D]"
            >
              <Clock className="h-4 w-4 text-[#2563EB]" />
              <span>When should reminders fire?</span>
            </label>
            <select
              id="reminder-offset"
              disabled={busy !== null}
              value={data.preference.reminder_offset_minutes}
              onChange={(e) =>
                handleUpdatePreference({ reminder_offset_minutes: Number(e.target.value) })
              }
              className="mt-2 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
            >
              <option value={-5}>5 minutes before class ends (about to end)</option>
              <option value={0}>At scheduled class end</option>
              <option value={1}>1 minute after class ends</option>
              <option value={5}>5 minutes after class ends</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="inline-flex items-center gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-sm font-medium text-[#14213D] w-full">
              <input
                type="checkbox"
                checked={data.preference.enabled}
                disabled={busy !== null}
                onChange={(e) => handleUpdatePreference({ enabled: e.target.checked })}
                className="h-4 w-4 rounded border-[#E2E8F0] text-[#2563EB]"
              />
              <span>Automatic end-of-class reminders enabled</span>
            </label>
          </div>
        </div>
      </div>

      {/* Prototype Automatic Outbox Tester */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-5 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#14213D]">
              Prototype End-to-End Reminder Simulator
            </h2>
            <p className="text-xs text-[#64748B]">
              Test the complete scheduled outbox → Web Push → one-tap Present/Absent/Cancelled flow in 5 seconds.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleScheduleAndTriggerDemo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14213D] px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>
                {busy === 'demo' ? 'Waiting 5s & dispatching...' : 'Schedule 5s demo class & notify'}
              </span>
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={handleProcessDueNow}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#14213D] hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Process due outbox now</span>
            </button>
          </div>
        </div>
      </div>

      {/* Outbox Queue Preview */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3">
        <h2 className="text-base font-semibold text-[#14213D]">
          Scheduled reminder outbox ({timeZone})
        </h2>
        {data.upcomingOutbox.length === 0 && data.recentOutbox.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            No reminders queued yet. Approve or add classes in your Timetable first.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <p className="font-semibold text-[#64748B] mb-2">Next upcoming</p>
              <ul className="space-y-1.5">
                {data.upcomingOutbox.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2"
                  >
                    <span>{new Date(item.scheduled_at).toLocaleString()}</span>
                    <span className="rounded bg-slate-200 px-2 py-0.5 text-[11px] font-medium">
                      {item.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[#64748B] mb-2">Recent deliveries</p>
              <ul className="space-y-1.5">
                {data.recentOutbox.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-3 py-2"
                  >
                    <span>{new Date(item.scheduled_at).toLocaleString()}</span>
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                        item.status === 'sent'
                          ? 'bg-emerald-50 text-[#16A34A]'
                          : item.status === 'failed'
                            ? 'bg-red-50 text-[#DC2626]'
                            : 'bg-slate-200 text-[#64748B]'
                      }`}
                    >
                      {item.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Phone / Browser Limitations & iOS Guidance */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#14213D]">
            <Smartphone className="h-4 w-4 text-[#2563EB]" />
            <span>Phone setup (Android &amp; iOS/iPadOS)</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#64748B] leading-relaxed">
            <li>• <strong>Android (Chrome/Edge):</strong> Open the HTTPS site, tap Enable notifications, and optionally &ldquo;Install app&rdquo; for a standalone icon.</li>
            <li>• <strong>iPhone/iPad (Safari 16.4+):</strong> Tap Share → <em>Add to Home Screen</em>, open Attendly from your Home Screen icon, then tap Enable notifications.</li>
            <li>• Action buttons (Present / Absent / Cancelled) appear directly on supported browsers; otherwise tapping the notification opens the class immediately.</li>
          </ul>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#14213D]">
            <Wrench className="h-4 w-4 text-[#D97706]" />
            <span>Troubleshooting checklist</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#64748B] leading-relaxed">
            <li>• Web Push requires HTTPS (or <code>http://localhost</code> during local development).</li>
            <li>• Disable battery-saver / Focus / Do Not Disturb suppression for your browser on mobile.</li>
            <li>• Delivery depends on OS/network/browser push services and is never 100% guaranteed — Dashboard &ldquo;Attendance to update&rdquo; is always your reliable fallback.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
