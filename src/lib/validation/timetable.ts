import { z } from 'zod';

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_ISO_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export const extractedEntrySchema = z
  .object({
    weekday_iso: z.number().int().min(1).max(7),
    subject_name: z.string().trim().min(1, 'Subject name is required').max(120),
    subject_code: z.string().trim().max(32).default(''),
    start_time: z.string().regex(TIME_24H_REGEX, 'Start time must be HH:MM (24-hour)'),
    end_time: z.string().regex(TIME_24H_REGEX, 'End time must be HH:MM (24-hour)'),
    room: z.string().trim().max(64).default(''),
    faculty: z.string().trim().max(80).default(''),
    attendance_units: z.number().int().min(1).max(6).default(1),
    confidence: z.enum(['high', 'medium', 'low']).default('medium'),
    review_note: z.string().trim().max(240).default(''),
  })
  .refine((row) => timeToMinutes(row.end_time) > timeToMinutes(row.start_time), {
    message: 'End time must be after start time',
    path: ['end_time'],
  });

export const timetableExtractionResultSchema = z.object({
  entries: z.array(extractedEntrySchema).min(1, 'At least one timetable entry is required'),
  overall_notes: z.string().trim().max(500).default(''),
});

export const approveEntrySchema = z
  .object({
    subject_name: z.string().trim().min(1).max(120),
    subject_code: z.string().trim().max(32).default(''),
    color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional(),
    weekday_iso: z.number().int().min(1).max(7),
    start_time: z.string().regex(TIME_24H_REGEX),
    end_time: z.string().regex(TIME_24H_REGEX),
    room: z.string().trim().max(64).default(''),
    faculty: z.string().trim().max(80).default(''),
    attendance_units: z.number().int().min(1).max(6).default(1),
  })
  .refine((row) => timeToMinutes(row.end_time) > timeToMinutes(row.start_time), {
    message: 'End time must be after start time',
    path: ['end_time'],
  });

export const approveTimetableSchema = z
  .object({
    import_id: z.string().optional(),
    semester_start: z.string().regex(DATE_ISO_REGEX, 'Semester start must be YYYY-MM-DD'),
    semester_end: z.string().regex(DATE_ISO_REGEX, 'Semester end must be YYYY-MM-DD'),
    timezone: z.string().trim().min(1).max(80),
    replace_existing: z.boolean().default(true),
    entries: z.array(approveEntrySchema).min(1, 'Provide at least one class entry'),
  })
  .refine((data) => data.semester_end >= data.semester_start, {
    message: 'Semester end date must be on or after semester start date',
    path: ['semester_end'],
  });

export const manualTimetableEntrySchema = z
  .object({
    id: z.string().optional(),
    subject_id: z.string().optional(),
    subject_name: z.string().trim().min(1, 'Subject name is required').max(120),
    subject_code: z.string().trim().max(32).default(''),
    color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .default('#2563EB'),
    weekday_iso: z.number().int().min(1).max(7),
    start_time: z.string().regex(TIME_24H_REGEX, 'Use 24-hour HH:MM format'),
    end_time: z.string().regex(TIME_24H_REGEX, 'Use 24-hour HH:MM format'),
    room: z.string().trim().max(64).default(''),
    faculty: z.string().trim().max(80).default(''),
    attendance_units: z.number().int().min(1).max(6).default(1),
  })
  .refine((row) => timeToMinutes(row.end_time) > timeToMinutes(row.start_time), {
    message: 'End time must be after start time',
    path: ['end_time'],
  });

export const attendanceUpdateSchema = z.object({
  occurrence_id: z.string().min(1, 'Occurrence ID is required'),
  status: z.enum(['present', 'absent', 'cancelled']),
  note: z.string().trim().max(300).default(''),
  source: z.enum(['app', 'notification_action', 'import_sync']).default('app'),
});

export const pushSubscribeSchema = z.object({
  endpoint: z.string().url('Valid push endpoint URL is required'),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(1, 'p256dh key is required'),
    auth: z.string().min(1, 'auth key is required'),
  }),
});

export const notificationPreferenceSchema = z.object({
  enabled: z.boolean(),
  reminder_offset_minutes: z.number().int().min(-15).max(30),
});

export const profileUpdateSchema = z
  .object({
    display_name: z.string().trim().min(1, 'Display name is required').max(80),
    timezone: z.string().trim().min(1).max(80),
    semester_start: z.string().regex(DATE_ISO_REGEX).nullable(),
    semester_end: z.string().regex(DATE_ISO_REGEX).nullable(),
  })
  .refine(
    (p) => !p.semester_start || !p.semester_end || p.semester_end >= p.semester_start,
    {
      message: 'Semester end must be on or after semester start',
      path: ['semester_end'],
    }
  );
