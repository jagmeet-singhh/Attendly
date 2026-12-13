export type AttendanceStatus = 'pending' | 'present' | 'absent' | 'cancelled';
export type AuditSource = 'app' | 'notification_action' | 'import_sync';
export type ExtractionConfidence = 'high' | 'medium' | 'low';

export interface Profile {
  user_id: string;
  display_name: string;
  timezone: string;
  semester_start: string | null;
  semester_end: string | null;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  code: string;
  color: string;
  default_attendance_units: number;
}

export interface TimetableEntry {
  id: string;
  user_id: string;
  subject_id: string;
  weekday_iso: number; // 1 = Monday .. 7 = Sunday
  start_time: string; // HH:MM
  end_time: string; // HH:MM
  room: string;
  faculty: string;
  attendance_units: number;
  active_from: string | null;
  active_to: string | null;
  is_active: boolean;
}

export interface ClassOccurrence {
  id: string;
  user_id: string;
  timetable_entry_id: string | null;
  subject_id: string;
  class_date: string; // YYYY-MM-DD
  starts_at: string; // UTC ISO
  ends_at: string; // UTC ISO
  attendance_units: number;
  status: AttendanceStatus;
}

export interface EnrichedOccurrence extends ClassOccurrence {
  subject_name: string;
  subject_code: string;
  subject_color: string;
  room: string;
  faculty: string;
  note?: string;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  occurrence_id: string;
  status: Exclude<AttendanceStatus, 'pending'>;
  marked_at: string;
  note: string;
}

export interface AttendanceAudit {
  id: string;
  user_id: string;
  occurrence_id: string;
  old_status: AttendanceStatus;
  new_status: AttendanceStatus;
  changed_at: string;
  source: AuditSource;
}

export interface ExtractedTimetableEntry {
  weekday_iso: number;
  subject_name: string;
  subject_code: string;
  start_time: string;
  end_time: string;
  room: string;
  faculty: string;
  attendance_units: number;
  confidence: ExtractionConfidence;
  review_note: string;
}

export interface TimetableExtractionResult {
  entries: ExtractedTimetableEntry[];
  overall_notes: string;
}

export interface TimetableImport {
  id: string;
  user_id: string;
  storage_path: string;
  extraction_json: TimetableExtractionResult | null;
  status: 'uploaded' | 'extracted' | 'approved' | 'failed';
  error_message: string;
  created_at: string;
}

export interface NotificationPreference {
  user_id: string;
  enabled: boolean;
  reminder_offset_minutes: number;
}

export interface WebPushSubscriptionRecord {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  expiration_time: number | null;
  active: boolean;
  created_at: string;
}

export interface NotificationOutboxItem {
  id: string;
  user_id: string;
  occurrence_id: string;
  notification_type: string;
  scheduled_at: string;
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'cancelled';
  attempts: number;
  locked_at: string | null;
  sent_at: string | null;
  last_error: string | null;
}

export interface AttendanceAggregate {
  present_units: number;
  absent_units: number;
  cancelled_units: number;
  pending_units: number;
  counted_units: number;
  percentage: number | null; // null when counted_units === 0 (display as "—")
}

export interface SubjectAttendanceSummary extends AttendanceAggregate {
  subject_id: string;
  subject_name: string;
  subject_code: string;
  subject_color: string;
}

export interface AttendanceAnalyticsSummary {
  overall: AttendanceAggregate;
  subjects: SubjectAttendanceSummary[];
}
