import type {
  AttendanceAudit,
  AttendanceStatus,
  AuditSource,
  ClassOccurrence,
  EnrichedOccurrence,
  NotificationOutboxItem,
  NotificationPreference,
  Profile,
  Subject,
  TimetableEntry,
  TimetableImport,
  WebPushSubscriptionRecord,
} from '@/types/attendly';

export interface AttendlyRepository {
  getProfile(userId: string): Promise<Profile>;
  upsertProfile(profile: Profile): Promise<Profile>;

  listSubjects(userId: string): Promise<Subject[]>;
  upsertSubject(subject: Subject): Promise<Subject>;

  listTimetableEntries(userId: string): Promise<TimetableEntry[]>;
  upsertTimetableEntry(entry: TimetableEntry): Promise<TimetableEntry>;
  deleteTimetableEntry(userId: string, entryId: string): Promise<void>;
  replaceTimetable(params: {
    userId: string;
    subjects: Subject[];
    entries: TimetableEntry[];
    replaceExisting: boolean;
  }): Promise<void>;

  listOccurrences(userId: string): Promise<ClassOccurrence[]>;
  listEnrichedOccurrences(userId: string): Promise<EnrichedOccurrence[]>;
  getOccurrenceById(userId: string, occurrenceId: string): Promise<EnrichedOccurrence | null>;
  upsertOccurrences(occurrences: ClassOccurrence[]): Promise<void>;

  markAttendance(params: {
    userId: string;
    occurrenceId: string;
    status: Exclude<AttendanceStatus, 'pending'>;
    note: string;
    source: AuditSource;
  }): Promise<{ occurrence: EnrichedOccurrence; audit: AttendanceAudit }>;
  listAttendanceAudit(userId: string, occurrenceId?: string): Promise<AttendanceAudit[]>;

  createTimetableImport(record: TimetableImport): Promise<TimetableImport>;
  updateTimetableImport(
    userId: string,
    importId: string,
    patch: Partial<Pick<TimetableImport, 'extraction_json' | 'status' | 'error_message'>>
  ): Promise<TimetableImport | null>;

  getNotificationPreference(userId: string): Promise<NotificationPreference>;
  upsertNotificationPreference(pref: NotificationPreference): Promise<NotificationPreference>;

  listPushSubscriptions(userId: string): Promise<WebPushSubscriptionRecord[]>;
  upsertPushSubscription(sub: Omit<WebPushSubscriptionRecord, 'id' | 'created_at'>): Promise<WebPushSubscriptionRecord>;
  deactivatePushSubscription(endpoint: string): Promise<void>;

  listOutbox(userId: string): Promise<NotificationOutboxItem[]>;
  upsertOutboxItems(items: NotificationOutboxItem[]): Promise<void>;
  reschedulePendingOutboxForUser(userId: string, offsetMinutes: number): Promise<void>;
  claimDueOutboxItems(nowIso: string, batchLimit?: number): Promise<NotificationOutboxItem[]>;
  updateOutboxItem(id: string, patch: Partial<NotificationOutboxItem>): Promise<void>;
}
