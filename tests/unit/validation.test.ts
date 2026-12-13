import { describe, expect, it } from 'vitest';
import {
  approveTimetableSchema,
  timetableExtractionResultSchema,
} from '@/lib/validation/timetable';

describe('timetableExtractionResultSchema', () => {
  it('accepts valid structured extraction payload', () => {
    const parsed = timetableExtractionResultSchema.safeParse({
      overall_notes: 'Clear schedule',
      entries: [
        {
          weekday_iso: 1,
          subject_name: 'Operating Systems',
          subject_code: 'CS302',
          start_time: '09:00',
          end_time: '10:00',
          room: 'LH-204',
          faculty: 'Prof. Kapoor',
          attendance_units: 1,
          confidence: 'high',
          review_note: '',
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects malformed end_time before start_time or invalid weekday', () => {
    const parsed = timetableExtractionResultSchema.safeParse({
      overall_notes: '',
      entries: [
        {
          weekday_iso: 9,
          subject_name: 'Broken Class',
          subject_code: '',
          start_time: '11:00',
          end_time: '10:00',
          room: '',
          faculty: '',
          attendance_units: 1,
          confidence: 'low',
          review_note: '',
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});

describe('approveTimetableSchema', () => {
  it('rejects semester_end before semester_start', () => {
    const parsed = approveTimetableSchema.safeParse({
      semester_start: '2026-10-01',
      semester_end: '2026-09-01',
      timezone: 'UTC',
      replace_existing: true,
      entries: [
        {
          subject_name: 'Algorithms',
          weekday_iso: 1,
          start_time: '09:00',
          end_time: '10:00',
          attendance_units: 1,
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});
