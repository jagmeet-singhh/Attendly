import type {
  AttendanceAggregate,
  AttendanceAnalyticsSummary,
  ClassOccurrence,
  EnrichedOccurrence,
  Subject,
  SubjectAttendanceSummary,
} from '@/types/attendly';

function createEmptyAggregate(): AttendanceAggregate {
  return {
    present_units: 0,
    absent_units: 0,
    cancelled_units: 0,
    pending_units: 0,
    counted_units: 0,
    percentage: null,
  };
}

function finalizeAggregate(agg: AttendanceAggregate): AttendanceAggregate {
  const counted = agg.present_units + agg.absent_units;
  const percentage = counted === 0 ? null : Math.round((agg.present_units / counted) * 1000) / 10;
  return {
    ...agg,
    counted_units: counted,
    percentage,
  };
}

/**
 * Computes unit-based attendance percentages:
 *   Attendance % = Present units / (Present units + Absent units) * 100
 * Pending and Cancelled occurrences are excluded from the denominator.
 * Returns null percentage when denominator is 0 (UI displays "—").
 */
export function calculateAttendanceSummary(
  occurrences: Pick<ClassOccurrence, 'subject_id' | 'status' | 'attendance_units'>[],
  subjects: Pick<Subject, 'id' | 'name' | 'code' | 'color'>[]
): AttendanceAnalyticsSummary {
  const overall = createEmptyAggregate();
  const bySubjectMap = new Map<string, SubjectAttendanceSummary>();

  for (const sub of subjects) {
    bySubjectMap.set(sub.id, {
      subject_id: sub.id,
      subject_name: sub.name,
      subject_code: sub.code,
      subject_color: sub.color,
      ...createEmptyAggregate(),
    });
  }

  for (const occ of occurrences) {
    const units = Math.max(1, occ.attendance_units || 1);
    const subEntry = bySubjectMap.get(occ.subject_id);

    if (occ.status === 'present') {
      overall.present_units += units;
      if (subEntry) subEntry.present_units += units;
    } else if (occ.status === 'absent') {
      overall.absent_units += units;
      if (subEntry) subEntry.absent_units += units;
    } else if (occ.status === 'cancelled') {
      overall.cancelled_units += units;
      if (subEntry) subEntry.cancelled_units += units;
    } else {
      overall.pending_units += units;
      if (subEntry) subEntry.pending_units += units;
    }
  }

  const finalizedSubjects = Array.from(bySubjectMap.values())
    .map((entry) => ({
      ...entry,
      ...finalizeAggregate(entry),
    }))
    .sort((a, b) => a.subject_name.localeCompare(b.subject_name));

  return {
    overall: finalizeAggregate(overall),
    subjects: finalizedSubjects,
  };
}

/**
 * Calculates how many consecutive Present units are needed to reach a target % (e.g., 75%),
 * or how many units can be missed while staying at or above target %.
 */
export function calculateTargetProjection(
  presentUnits: number,
  absentUnits: number,
  targetPct = 75
): { classesNeeded: number; safeSkips: number } {
  const total = presentUnits + absentUnits;
  if (total === 0) {
    return { classesNeeded: 0, safeSkips: 0 };
  }
  const ratio = targetPct / 100;
  const currentRatio = presentUnits / total;

  if (currentRatio < ratio) {
    const needed = Math.ceil((ratio * total - presentUnits) / (1 - ratio));
    return { classesNeeded: Math.max(0, needed), safeSkips: 0 };
  }

  const safeSkips = Math.floor(presentUnits / ratio - total);
  return { classesNeeded: 0, safeSkips: Math.max(0, safeSkips) };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportOccurrencesToCsv(occurrences: EnrichedOccurrence[]): string {
  const headers = [
    'Date',
    'Subject',
    'Code',
    'Starts At (UTC)',
    'Ends At (UTC)',
    'Room',
    'Units',
    'Status',
    'Note',
  ];
  const rows = occurrences.map((occ) =>
    [
      occ.class_date,
      occ.subject_name,
      occ.subject_code,
      occ.starts_at,
      occ.ends_at,
      occ.room,
      occ.attendance_units,
      occ.status,
      occ.note ?? '',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
