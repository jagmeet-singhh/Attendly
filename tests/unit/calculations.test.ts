import { describe, expect, it } from 'vitest';
import {
  calculateAttendanceSummary,
  calculateTargetProjection,
  exportOccurrencesToCsv,
} from '@/features/attendance/calculations';
import type { ClassOccurrence, EnrichedOccurrence, Subject } from '@/types/attendly';

const subjects: Subject[] = [
  {
    id: 'sub-1',
    user_id: 'u1',
    name: 'Algorithms',
    code: 'CS301',
    color: '#2563EB',
    default_attendance_units: 1,
  },
  {
    id: 'sub-2',
    user_id: 'u1',
    name: 'DBMS Lab',
    code: 'CS303L',
    color: '#7C3AED',
    default_attendance_units: 2,
  },
];

describe('calculateAttendanceSummary', () => {
  it('excludes pending and cancelled from denominator and respects multi-unit labs', () => {
    const occurrences: Pick<ClassOccurrence, 'subject_id' | 'status' | 'attendance_units'>[] = [
      { subject_id: 'sub-1', status: 'present', attendance_units: 1 },
      { subject_id: 'sub-1', status: 'absent', attendance_units: 1 },
      { subject_id: 'sub-1', status: 'cancelled', attendance_units: 1 },
      { subject_id: 'sub-1', status: 'pending', attendance_units: 1 },
      { subject_id: 'sub-2', status: 'present', attendance_units: 2 },
    ];

    const result = calculateAttendanceSummary(occurrences, subjects);
    // Overall: present = 3, absent = 1, counted = 4 => 75%
    expect(result.overall.present_units).toBe(3);
    expect(result.overall.absent_units).toBe(1);
    expect(result.overall.cancelled_units).toBe(1);
    expect(result.overall.pending_units).toBe(1);
    expect(result.overall.counted_units).toBe(4);
    expect(result.overall.percentage).toBe(75);

    const algo = result.subjects.find((s) => s.subject_id === 'sub-1');
    const lab = result.subjects.find((s) => s.subject_id === 'sub-2');
    expect(algo?.percentage).toBe(50);
    expect(lab?.percentage).toBe(100);
  });

  it('returns null percentage when counted denominator is 0', () => {
    const occurrences: Pick<ClassOccurrence, 'subject_id' | 'status' | 'attendance_units'>[] = [
      { subject_id: 'sub-1', status: 'cancelled', attendance_units: 1 },
      { subject_id: 'sub-1', status: 'pending', attendance_units: 1 },
    ];
    const result = calculateAttendanceSummary(occurrences, subjects);
    expect(result.overall.counted_units).toBe(0);
    expect(result.overall.percentage).toBeNull();
  });
});

describe('calculateTargetProjection', () => {
  it('computes classes needed to reach 75%', () => {
    // 2 present, 2 absent -> 50%. Need x: (2+x)/(4+x) >= 0.75 -> 2+x >= 3 + 0.75x -> 0.25x >= 1 -> x = 4
    expect(calculateTargetProjection(2, 2, 75)).toEqual({ classesNeeded: 4, safeSkips: 0 });
  });

  it('computes safe skips when above 75%', () => {
    // 9 present, 1 absent -> 90%. Can miss 2 -> 9/12 = 75%
    expect(calculateTargetProjection(9, 1, 75)).toEqual({ classesNeeded: 0, safeSkips: 2 });
  });
});

describe('exportOccurrencesToCsv', () => {
  it('escapes commas and quotes cleanly', () => {
    const rows: EnrichedOccurrence[] = [
      {
        id: 'occ-1',
        user_id: 'u1',
        timetable_entry_id: 'tt-1',
        subject_id: 'sub-1',
        class_date: '2026-09-01',
        starts_at: '2026-09-01T03:30:00.000Z',
        ends_at: '2026-09-01T04:30:00.000Z',
        attendance_units: 1,
        status: 'present',
        subject_name: 'Algorithms, Part 1',
        subject_code: 'CS301',
        subject_color: '#2563EB',
        room: 'LH-201',
        faculty: 'Dr. Menon',
        note: 'Quiz "A"',
      },
    ];
    const csv = exportOccurrencesToCsv(rows);
    expect(csv).toContain('"Algorithms, Part 1"');
    expect(csv).toContain('"Quiz ""A"""');
  });
});
