import { describe, expect, it } from 'vitest';
import { getIsoWeekday, zonedLocalToUtcIso } from '@/lib/dates/timezone';
import {
  buildOccurrencesForEntries,
  detectTimetableOverlaps,
} from '@/features/occurrences/generator';
import type { ClassOccurrence, TimetableEntry } from '@/types/attendly';

describe('timezone and weekday helpers', () => {
  it('returns correct ISO weekday across week', () => {
    // 2026-12-14 is Monday
    expect(getIsoWeekday('2026-12-14')).toBe(1);
    // 2026-12-20 is Sunday
    expect(getIsoWeekday('2026-12-20')).toBe(7);
  });

  it('handles DST transition boundaries accurately for America/New_York', () => {
    // 2026-03-08 is US Spring Forward (EST UTC-5 -> EDT UTC-4 at 02:00)
    const beforeDst = zonedLocalToUtcIso('2026-03-07', '09:00', 'America/New_York');
    const afterDst = zonedLocalToUtcIso('2026-03-09', '09:00', 'America/New_York');
    expect(beforeDst).toBe('2026-03-07T14:00:00.000Z');
    expect(afterDst).toBe('2026-03-09T13:00:00.000Z');
  });
});

describe('buildOccurrencesForEntries', () => {
  const entry: TimetableEntry = {
    id: 'tt-1',
    user_id: 'u1',
    subject_id: 'sub-1',
    weekday_iso: 1, // Monday
    start_time: '09:00',
    end_time: '10:00',
    room: 'LH-101',
    faculty: '',
    attendance_units: 1,
    active_from: null,
    active_to: null,
    is_active: true,
  };

  it('generates occurrences only for matching ISO weekdays inside semester bounds', () => {
    const out = buildOccurrencesForEntries({
      userId: 'u1',
      entries: [entry],
      existingOccurrences: [],
      semesterStart: '2026-12-14', // Monday
      semesterEnd: '2026-12-22', // Tuesday (includes Dec 14 and Dec 21)
      timeZone: 'Asia/Kolkata',
      reminderOffsetMinutes: -5,
    });

    expect(out.occurrencesToSave.map((o) => o.class_date)).toEqual(['2026-12-14', '2026-12-21']);
    // Asia/Kolkata is UTC+5:30 -> 10:00 IST is 04:30 UTC; -5 min offset -> 04:25 UTC
    expect(out.occurrencesToSave[0].ends_at).toBe('2026-12-14T04:30:00.000Z');
    expect(out.outboxToUpsert[0].scheduled_at).toBe('2026-12-14T04:25:00.000Z');
  });

  it('preserves already-marked occurrences and reuses pending IDs idempotently', () => {
    const existing: ClassOccurrence[] = [
      {
        id: 'existing-marked-id',
        user_id: 'u1',
        timetable_entry_id: 'tt-1',
        subject_id: 'sub-1',
        class_date: '2026-12-14',
        starts_at: '2026-12-14T03:30:00.000Z',
        ends_at: '2026-12-14T04:30:00.000Z',
        attendance_units: 1,
        status: 'present',
      },
      {
        id: 'existing-pending-id',
        user_id: 'u1',
        timetable_entry_id: 'tt-1',
        subject_id: 'sub-1',
        class_date: '2026-12-21',
        starts_at: '2026-12-21T03:30:00.000Z',
        ends_at: '2026-12-21T04:30:00.000Z',
        attendance_units: 1,
        status: 'pending',
      },
    ];

    const out = buildOccurrencesForEntries({
      userId: 'u1',
      entries: [entry],
      existingOccurrences: existing,
      semesterStart: '2026-12-14',
      semesterEnd: '2026-12-21',
      timeZone: 'Asia/Kolkata',
      reminderOffsetMinutes: 0,
    });

    expect(out.preservedCount).toBe(1);
    expect(out.occurrencesToSave).toHaveLength(1);
    expect(out.occurrencesToSave[0].id).toBe('existing-pending-id');
  });
});

describe('detectTimetableOverlaps', () => {
  it('flags overlapping classes on the same day without blocking back-to-back classes', () => {
    const warnings = detectTimetableOverlaps([
      { id: '1', weekday_iso: 1, start_time: '09:00', end_time: '10:00', subject_name: 'Math' },
      { id: '2', weekday_iso: 1, start_time: '10:00', end_time: '11:00', subject_name: 'Physics' },
      { id: '3', weekday_iso: 1, start_time: '09:30', end_time: '10:30', subject_name: 'Lab' },
    ]);

    expect(warnings).toHaveLength(2);
  });
});
