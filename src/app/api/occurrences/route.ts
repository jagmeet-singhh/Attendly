import { NextResponse } from 'next/server';
import { calculateAttendanceSummary } from '@/features/attendance/calculations';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { getTodayDateStrInTimeZone } from '@/lib/dates/timezone';
import type { ClassOccurrence, NotificationOutboxItem } from '@/types/attendly';

export async function GET(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const dateFilter = searchParams.get('date');
  const statusFilter = searchParams.get('status');
  const subjectFilter = searchParams.get('subjectId');

  const repo = getRepository();
  const [occurrences, subjects, profile] = await Promise.all([
    repo.listEnrichedOccurrences(session.userId),
    repo.listSubjects(session.userId),
    repo.getProfile(session.userId),
  ]);

  const filtered = occurrences.filter((o) => {
    if (dateFilter && o.class_date !== dateFilter) return false;
    if (statusFilter && statusFilter !== 'all' && o.status !== statusFilter) return false;
    if (subjectFilter && subjectFilter !== 'all' && o.subject_id !== subjectFilter) return false;
    return true;
  });

  const analytics = calculateAttendanceSummary(occurrences, subjects);

  return NextResponse.json({
    occurrences: filtered,
    allCount: occurrences.length,
    subjects,
    profile,
    analytics,
  });
}

/**
 * Allows scheduling a quick prototype class ending soon (e.g. in 5 seconds or 1 minute)
 * so the user can test the automatic end-of-class reminder flow end-to-end.
 */
export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: 'schedule_quick_demo';
    endsInSeconds?: number;
  };

  if (body.action !== 'schedule_quick_demo') {
    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  }

  const repo = getRepository();
  const [profile, subjects, pref] = await Promise.all([
    repo.getProfile(session.userId),
    repo.listSubjects(session.userId),
    repo.getNotificationPreference(session.userId),
  ]);

  let subject = subjects[0];
  if (!subject) {
    subject = await repo.upsertSubject({
      id: crypto.randomUUID(),
      user_id: session.userId,
      name: 'Demo Lecture',
      code: 'DEMO101',
      color: '#2563EB',
      default_attendance_units: 1,
    });
  }

  const endsInMs = Math.max(2, Math.min(300, body.endsInSeconds ?? 10)) * 1000;
  const now = new Date();
  const endsAt = new Date(now.getTime() + endsInMs);
  const startsAt = new Date(endsAt.getTime() - 50 * 60_000);
  const classDate = getTodayDateStrInTimeZone(profile.timezone || 'UTC', now);

  const occ: ClassOccurrence = {
    id: crypto.randomUUID(),
    user_id: session.userId,
    timetable_entry_id: null,
    subject_id: subject.id,
    class_date: classDate,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    attendance_units: 1,
    status: 'pending',
  };

  const outboxItem: NotificationOutboxItem = {
    id: crypto.randomUUID(),
    user_id: session.userId,
    occurrence_id: occ.id,
    notification_type: 'class_end_reminder',
    scheduled_at: endsAt.toISOString(),
    status: 'pending',
    attempts: 0,
    locked_at: null,
    sent_at: null,
    last_error: null,
  };

  await repo.upsertOccurrences([occ]);
  await repo.upsertOutboxItems([outboxItem]);

  return NextResponse.json({
    ok: true,
    occurrence: occ,
    scheduledAt: outboxItem.scheduled_at,
    subjectName: subject.name,
    reminderOffsetMinutes: pref.reminder_offset_minutes,
  });
}
