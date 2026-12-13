import { addDaysToDateStr, getIsoWeekday, zonedLocalToUtcIso } from '@/lib/dates/timezone';
import { timeToMinutes } from '@/lib/validation/timetable';
import type { ClassOccurrence, NotificationOutboxItem, TimetableEntry } from '@/types/attendly';

export interface GenerateOccurrencesInput {
  userId: string;
  entries: TimetableEntry[];
  existingOccurrences: ClassOccurrence[];
  semesterStart: string;
  semesterEnd: string;
  timeZone: string;
  reminderOffsetMinutes: number;
  generateId?: () => string;
}

export interface GenerateOccurrencesOutput {
  occurrencesToSave: ClassOccurrence[];
  preservedCount: number;
  outboxToUpsert: NotificationOutboxItem[];
}

export function buildOccurrenceKey(timetableEntryId: string | null, classDate: string): string {
  return `${timetableEntryId ?? 'manual'}:${classDate}`;
}

/**
 * Generates idempotent dated class occurrences and scheduled reminder outbox items
 * across [semesterStart, semesterEnd] in the user's IANA timezone.
 * Never overwrites occurrences that already have Present, Absent, or Cancelled status.
 */
export function buildOccurrencesForEntries(input: GenerateOccurrencesInput): GenerateOccurrencesOutput {
  const {
    userId,
    entries,
    existingOccurrences,
    semesterStart,
    semesterEnd,
    timeZone,
    reminderOffsetMinutes,
    generateId = () => crypto.randomUUID(),
  } = input;

  const existingByKey = new Map<string, ClassOccurrence>();
  for (const occ of existingOccurrences) {
    if (occ.timetable_entry_id) {
      existingByKey.set(buildOccurrenceKey(occ.timetable_entry_id, occ.class_date), occ);
    }
  }

  const occurrencesToSave: ClassOccurrence[] = [];
  const outboxToUpsert: NotificationOutboxItem[] = [];
  let preservedCount = 0;

  // Guard against unreasonably huge date spans (> 366 days)
  let currentDate = semesterStart;
  let dayCount = 0;
  while (currentDate <= semesterEnd && dayCount < 366) {
    const weekdayIso = getIsoWeekday(currentDate);

    for (const entry of entries) {
      if (!entry.is_active) continue;
      if (entry.weekday_iso !== weekdayIso) continue;
      if (entry.active_from && currentDate < entry.active_from) continue;
      if (entry.active_to && currentDate > entry.active_to) continue;

      const key = buildOccurrenceKey(entry.id, currentDate);
      const existing = existingByKey.get(key);

      if (existing && existing.status !== 'pending') {
        preservedCount++;
        continue;
      }

      const startsAt = zonedLocalToUtcIso(currentDate, entry.start_time, timeZone);
      const endsAt = zonedLocalToUtcIso(currentDate, entry.end_time, timeZone);
      const occId = existing?.id ?? generateId();

      const occurrence: ClassOccurrence = {
        id: occId,
        user_id: userId,
        timetable_entry_id: entry.id,
        subject_id: entry.subject_id,
        class_date: currentDate,
        starts_at: startsAt,
        ends_at: endsAt,
        attendance_units: entry.attendance_units,
        status: existing?.status ?? 'pending',
      };

      occurrencesToSave.push(occurrence);

      const scheduledAtMs = new Date(endsAt).getTime() + reminderOffsetMinutes * 60_000;
      outboxToUpsert.push({
        id: generateId(),
        user_id: userId,
        occurrence_id: occId,
        notification_type: 'class_end_reminder',
        scheduled_at: new Date(scheduledAtMs).toISOString(),
        status: 'pending',
        attempts: 0,
        locked_at: null,
        sent_at: null,
        last_error: null,
      });
    }

    currentDate = addDaysToDateStr(currentDate, 1);
    dayCount++;
  }

  return { occurrencesToSave, preservedCount, outboxToUpsert };
}

export interface OverlapWarning {
  entryAId: string;
  entryBId: string;
  weekday_iso: number;
  message: string;
}

/**
 * Detects overlapping classes on the same weekday for UI warnings
 * without blocking legitimate shared/elective slots.
 */
export function detectTimetableOverlaps(
  entries: Array<Pick<TimetableEntry, 'id' | 'weekday_iso' | 'start_time' | 'end_time'> & { subject_name?: string }>
): OverlapWarning[] {
  const warnings: OverlapWarning[] = [];
  const byDay = new Map<number, typeof entries>();

  for (const e of entries) {
    const list = byDay.get(e.weekday_iso) ?? [];
    list.push(e);
    byDay.set(e.weekday_iso, list);
  }

  for (const [day, list] of byDay.entries()) {
    const sorted = [...list].sort((a, b) => timeToMinutes(a.start_time) - timeToMinutes(b.start_time));
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const a = sorted[i];
        const b = sorted[j];
        if (timeToMinutes(b.start_time) < timeToMinutes(a.end_time)) {
          warnings.push({
            entryAId: a.id,
            entryBId: b.id,
            weekday_iso: day,
            message: `${a.subject_name || 'Class'} (${a.start_time}–${a.end_time}) overlaps with ${b.subject_name || 'Class'} (${b.start_time}–${b.end_time})`,
          });
        }
      }
    }
  }

  return warnings;
}
