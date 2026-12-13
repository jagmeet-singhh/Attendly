'use client';

import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  BellOff,
  CalendarPlus,
  Clock,
  MapPin,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AttendanceSummaryCard } from '@/components/analytics/AttendanceSummaryCard';
import { AttendanceActionGroup } from '@/components/attendance/AttendanceActionGroup';
import { StatusBadge } from '@/components/attendance/StatusBadge';
import { formatCountdown, formatDateInTimeZone, formatTimeInTimeZone } from '@/lib/dates/timezone';
import type {
  AttendanceAnalyticsSummary,
  AttendanceStatus,
  EnrichedOccurrence,
  NotificationPreference,
  Profile,
} from '@/types/attendly';

interface DashboardClientProps {
  profile: Profile;
  todayDateStr: string;
  initialNowIso: string;
  initialOccurrences: EnrichedOccurrence[];
  initialAnalytics: AttendanceAnalyticsSummary;
  notificationPref: NotificationPreference;
  subscriptionsCount: number;
  hasTimetable: boolean;
}

const emptySubscribe = () => () => {};

export function DashboardClient({
  profile,
  todayDateStr,
  initialNowIso,
  initialOccurrences,
  initialAnalytics,
  notificationPref,
  subscriptionsCount,
  hasTimetable,
}: DashboardClientProps) {
  const [occurrences, setOccurrences] = useState(initialOccurrences);
  const [analytics, setAnalytics] = useState(initialAnalytics);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => new Date(initialNowIso).getTime());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const browserPermission = useSyncExternalStore<NotificationPermission | 'unsupported'>(
    emptySubscribe,
    () => (typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'),
    () => 'default'
  );

  const tz = profile.timezone || 'UTC';

  const currentOrNextClass = occurrences.find((o) => new Date(o.ends_at).getTime() > nowMs);
  const isInProgress =
    currentOrNextClass &&
    new Date(currentOrNextClass.starts_at).getTime() <= nowMs &&
    new Date(currentOrNextClass.ends_at).getTime() > nowMs;

  const pendingToUpdate = occurrences
    .filter((o) => o.status === 'pending' && new Date(o.ends_at).getTime() <= nowMs)
    .slice(-6)
    .reverse();

  const todaySchedule = occurrences.filter((o) => o.class_date === todayDateStr);

  async function handleMark(
    occurrenceId: string,
    status: Exclude<AttendanceStatus, 'pending'>
  ) {
    setSavingId(occurrenceId);
    setFeedback(null);
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          occurrence_id: occurrenceId,
          status,
          note: '',
          source: 'app',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update attendance');

      setOccurrences((prev) =>
        prev.map((o) => (o.id === occurrenceId ? { ...o, status } : o))
      );
      if (data.analytics) setAnalytics(data.analytics);
      setFeedback(`Marked as ${status}.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSavingId(null);
    }
  }

  const notifHealthy =
    browserPermission === 'granted' && notificationPref.enabled && subscriptionsCount > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14213D] sm:text-3xl">
            Hello, {profile.display_name || 'Student'}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {formatDateInTimeZone(todayDateStr, tz)} ·{' '}
            {profile.semester_start && profile.semester_end
              ? `Semester ${profile.semester_start} to ${profile.semester_end} (${tz})`
              : `Time zone: ${tz}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/settings/notifications"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
              notifHealthy
                ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
                : 'border-amber-200 bg-amber-50 text-[#D97706]'
            }`}
          >
            {notifHealthy ? (
              <>
                <Bell className="h-3.5 w-3.5" />
                <span>Reminders active</span>
              </>
            ) : (
              <>
                <BellOff className="h-3.5 w-3.5" />
                <span>
                  {browserPermission === 'denied'
                    ? 'Notifications blocked'
                    : subscriptionsCount === 0
                      ? 'Enable push reminders'
                      : 'Reminders paused'}
                </span>
              </>
            )}
          </Link>

          <Link
            href="/timetable/import"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload timetable photo</span>
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-medium text-[#2563EB]"
        >
          {feedback}
        </div>
      )}

      {/* Empty state if no timetable yet */}
      {!hasTimetable && (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-6 text-center sm:p-8">
          <Sparkles className="mx-auto h-8 w-8 text-[#2563EB]" />
          <h2 className="mt-3 text-lg font-semibold text-[#14213D]">
            Set up your college timetable in under a minute
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#64748B]">
            Upload a photo or PDF of your timetable for AI extraction, or enter your classes manually to start receiving end-of-class attendance reminders.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              href="/timetable/import"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Upload className="h-4 w-4" />
              <span>Import timetable photo</span>
            </Link>
            <Link
              href="/timetable"
              className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#14213D] hover:bg-slate-50"
            >
              <CalendarPlus className="h-4 w-4" />
              <span>Add classes manually</span>
            </Link>
          </div>
        </div>
      )}

      {/* Top Grid: Next Class + Attendance Snapshot */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Next Class Card */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              {isInProgress ? 'Class in progress' : 'Next scheduled class'}
            </span>
            {currentOrNextClass && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  isInProgress
                    ? 'bg-blue-50 text-[#2563EB]'
                    : 'bg-slate-100 text-[#14213D]'
                }`}
              >
                {isInProgress
                  ? `Ends ${formatCountdown(currentOrNextClass.ends_at)}`
                  : `Starts ${formatCountdown(currentOrNextClass.starts_at)}`}
              </span>
            )}
          </div>

          {currentOrNextClass ? (
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-3">
                <span
                  className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: currentOrNextClass.subject_color }}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold text-[#14213D]">
                    {currentOrNextClass.subject_name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#64748B]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTimeInTimeZone(currentOrNextClass.starts_at, tz)} –{' '}
                      {formatTimeInTimeZone(currentOrNextClass.ends_at, tz)}
                    </span>
                    {currentOrNextClass.room && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {currentOrNextClass.room}
                      </span>
                    )}
                    {currentOrNextClass.attendance_units > 1 && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-[#14213D]">
                        {currentOrNextClass.attendance_units} units
                      </span>
                    )}
                  </div>
                </div>
                <StatusBadge status={currentOrNextClass.status} />
              </div>

              <AttendanceActionGroup
                currentStatus={currentOrNextClass.status}
                disabled={savingId === currentOrNextClass.id}
                onSelect={(status) => handleMark(currentOrNextClass.id, status)}
              />
            </div>
          ) : (
            <p className="mt-4 text-sm text-[#64748B]">
              No upcoming classes remaining in your configured semester range.
            </p>
          )}
        </div>

        {/* Attendance Snapshot */}
        <AttendanceSummaryCard summary={analytics.overall} />
      </div>

      {/* Attendance to Update (Critical Fallback Section) */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-[#D97706]" />
            <h2 className="text-base font-semibold text-[#14213D]">
              Attendance to update
            </h2>
          </div>
          <Link href="/attendance" className="text-xs font-medium text-[#2563EB] hover:underline">
            View all history
          </Link>
        </div>

        {pendingToUpdate.length === 0 ? (
          <p className="mt-3 text-sm text-[#64748B]">
            All ended classes are up to date. Nothing pending!
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#E2E8F0]">
            {pendingToUpdate.map((occ) => (
              <div
                key={occ.id}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: occ.subject_color }}
                  />
                  <div>
                    <p className="text-sm font-medium text-[#14213D]">
                      {occ.subject_name}{' '}
                      {occ.subject_code && (
                        <span className="text-xs font-normal text-[#64748B]">
                          ({occ.subject_code})
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {formatDateInTimeZone(occ.class_date, tz)} ·{' '}
                      {formatTimeInTimeZone(occ.starts_at, tz)} –{' '}
                      {formatTimeInTimeZone(occ.ends_at, tz)}
                      {occ.room ? ` · ${occ.room}` : ''}
                    </p>
                  </div>
                </div>

                <AttendanceActionGroup
                  compact
                  currentStatus={occ.status}
                  disabled={savingId === occ.id}
                  onSelect={(status) => handleMark(occ.id, status)}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Today's Schedule */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#14213D]">Today&apos;s schedule</h2>
          <Link href="/timetable" className="text-xs font-medium text-[#2563EB] hover:underline">
            Weekly timetable
          </Link>
        </div>

        {todaySchedule.length === 0 ? (
          <div className="mt-3 flex flex-col items-start gap-2 text-sm text-[#64748B] sm:flex-row sm:items-center sm:justify-between">
            <span>No classes scheduled for today ({formatDateInTimeZone(todayDateStr, tz)}).</span>
            <Link href="/timetable" className="text-xs font-medium text-[#2563EB] hover:underline">
              Inspect weekly schedule
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-[#E2E8F0]">
            {todaySchedule.map((occ) => (
              <div
                key={occ.id}
                className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-8 w-1 rounded-full"
                    style={{ backgroundColor: occ.subject_color }}
                  />
                  <div>
                    <p className="text-sm font-medium text-[#14213D]">{occ.subject_name}</p>
                    <p className="text-xs text-[#64748B]">
                      {formatTimeInTimeZone(occ.starts_at, tz)} –{' '}
                      {formatTimeInTimeZone(occ.ends_at, tz)}
                      {occ.room ? ` · ${occ.room}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={occ.status} />
                  <AttendanceActionGroup
                    compact
                    currentStatus={occ.status}
                    disabled={savingId === occ.id}
                    onSelect={(status) => handleMark(occ.id, status)}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
