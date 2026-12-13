import fs from 'node:fs';
import path from 'node:path';
import { buildOccurrencesForEntries } from '@/features/occurrences/generator';
import { addDaysToDateStr, getTodayDateStrInTimeZone } from '@/lib/dates/timezone';
import type {
  AttendanceAudit,
  AttendanceRecord,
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
import type { AttendlyRepository } from './repository';

export interface LocalUserAccount {
  id: string;
  email: string;
  display_name: string;
  password: string;
}

interface LocalDatabase {
  users: LocalUserAccount[];
  profiles: Profile[];
  subjects: Subject[];
  timetable_entries: TimetableEntry[];
  class_occurrences: ClassOccurrence[];
  attendance_records: AttendanceRecord[];
  attendance_audit: AttendanceAudit[];
  timetable_imports: TimetableImport[];
  notification_preferences: NotificationPreference[];
  web_push_subscriptions: WebPushSubscriptionRecord[];
  notification_outbox: NotificationOutboxItem[];
}

const DATA_FILE = path.join(process.cwd(), '.attendly-local-data.json');
export const DEMO_USER_ID = 'demo-student-001';

function createSeedDatabase(): LocalDatabase {
  const tz = 'Asia/Kolkata';
  const today = getTodayDateStrInTimeZone(tz);
  const semesterStart = addDaysToDateStr(today, -21);
  const semesterEnd = addDaysToDateStr(today, 70);

  const subjects: Subject[] = [
    {
      id: 'sub-cs301',
      user_id: DEMO_USER_ID,
      name: 'Data Structures & Algorithms',
      code: 'CS301',
      color: '#2563EB',
      default_attendance_units: 1,
    },
    {
      id: 'sub-cs302',
      user_id: DEMO_USER_ID,
      name: 'Operating Systems',
      code: 'CS302',
      color: '#0D9488',
      default_attendance_units: 1,
    },
    {
      id: 'sub-cs303l',
      user_id: DEMO_USER_ID,
      name: 'DBMS Lab',
      code: 'CS303L',
      color: '#7C3AED',
      default_attendance_units: 2,
    },
    {
      id: 'sub-ma204',
      user_id: DEMO_USER_ID,
      name: 'Linear Algebra & Probability',
      code: 'MA204',
      color: '#D97706',
      default_attendance_units: 1,
    },
    {
      id: 'sub-hs105',
      user_id: DEMO_USER_ID,
      name: 'Engineering Ethics',
      code: 'HS105',
      color: '#4F46E5',
      default_attendance_units: 1,
    },
  ];

  const entries: TimetableEntry[] = [
    {
      id: 'tt-mon-1',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-cs301',
      weekday_iso: 1,
      start_time: '09:00',
      end_time: '10:00',
      room: 'LH-201',
      faculty: 'Dr. A. Menon',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-mon-2',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-cs302',
      weekday_iso: 1,
      start_time: '10:15',
      end_time: '11:15',
      room: 'LH-204',
      faculty: 'Prof. R. Kapoor',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-mon-3',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-cs303l',
      weekday_iso: 1,
      start_time: '14:00',
      end_time: '16:00',
      room: 'Lab-3',
      faculty: 'Dr. S. Iyer',
      attendance_units: 2,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-tue-1',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-ma204',
      weekday_iso: 2,
      start_time: '09:00',
      end_time: '10:00',
      room: 'LH-105',
      faculty: 'Prof. N. Verma',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-tue-2',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-cs301',
      weekday_iso: 2,
      start_time: '11:30',
      end_time: '12:30',
      room: 'LH-201',
      faculty: 'Dr. A. Menon',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-wed-1',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-cs302',
      weekday_iso: 3,
      start_time: '09:00',
      end_time: '10:00',
      room: 'LH-204',
      faculty: 'Prof. R. Kapoor',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-wed-2',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-hs105',
      weekday_iso: 3,
      start_time: '10:15',
      end_time: '11:15',
      room: 'Sem-2',
      faculty: 'Dr. K. Bose',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-thu-1',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-ma204',
      weekday_iso: 4,
      start_time: '09:00',
      end_time: '10:00',
      room: 'LH-105',
      faculty: 'Prof. N. Verma',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-thu-2',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-cs303l',
      weekday_iso: 4,
      start_time: '14:00',
      end_time: '16:00',
      room: 'Lab-3',
      faculty: 'Dr. S. Iyer',
      attendance_units: 2,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-fri-1',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-cs301',
      weekday_iso: 5,
      start_time: '09:00',
      end_time: '10:00',
      room: 'LH-201',
      faculty: 'Dr. A. Menon',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
    {
      id: 'tt-fri-2',
      user_id: DEMO_USER_ID,
      subject_id: 'sub-hs105',
      weekday_iso: 5,
      start_time: '11:30',
      end_time: '12:30',
      room: 'Sem-2',
      faculty: 'Dr. K. Bose',
      attendance_units: 1,
      active_from: null,
      active_to: null,
      is_active: true,
    },
  ];

  const generated = buildOccurrencesForEntries({
    userId: DEMO_USER_ID,
    entries,
    existingOccurrences: [],
    semesterStart,
    semesterEnd,
    timeZone: tz,
    reminderOffsetMinutes: 0,
  });

  // Mark older classes in the past (leaving the most recent 2 past classes pending as fallback demo)
  const sortedPast = generated.occurrencesToSave
    .filter((o) => o.class_date < today)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));

  const records: AttendanceRecord[] = [];
  const audits: AttendanceAudit[] = [];

  sortedPast.forEach((occ, idx) => {
    // Leave last 2 past occurrences pending so "Attendance to update" is immediately useful
    if (idx >= sortedPast.length - 2) return;
    let status: 'present' | 'absent' | 'cancelled' = 'present';
    if (idx % 6 === 2) status = 'absent';
    if (idx % 11 === 5) status = 'cancelled';
    occ.status = status;
    records.push({
      id: `rec-seed-${idx}`,
      user_id: DEMO_USER_ID,
      occurrence_id: occ.id,
      status,
      marked_at: occ.ends_at,
      note: '',
    });
    audits.push({
      id: `aud-seed-${idx}`,
      user_id: DEMO_USER_ID,
      occurrence_id: occ.id,
      old_status: 'pending',
      new_status: status,
      changed_at: occ.ends_at,
      source: 'app',
    });
  });

  // Cancel outbox items for already-marked occurrences
  const markedSet = new Set(records.map((r) => r.occurrence_id));
  for (const ob of generated.outboxToUpsert) {
    if (markedSet.has(ob.occurrence_id)) {
      ob.status = 'cancelled';
    }
  }

  return {
    users: [
      {
        id: DEMO_USER_ID,
        email: 'demo@attendly.local',
        display_name: 'Aarav Sharma',
        password: 'demo-password',
      },
    ],
    profiles: [
      {
        user_id: DEMO_USER_ID,
        display_name: 'Aarav Sharma',
        timezone: tz,
        semester_start: semesterStart,
        semester_end: semesterEnd,
      },
    ],
    subjects,
    timetable_entries: entries,
    class_occurrences: generated.occurrencesToSave,
    attendance_records: records,
    attendance_audit: audits,
    timetable_imports: [],
    notification_preferences: [
      {
        user_id: DEMO_USER_ID,
        enabled: true,
        reminder_offset_minutes: 0,
      },
    ],
    web_push_subscriptions: [],
    notification_outbox: generated.outboxToUpsert,
  };
}

function readDb(): LocalDatabase {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as LocalDatabase;
    }
  } catch {
    // Re-seed if corrupted
  }
  const seeded = createSeedDatabase();
  writeDb(seeded);
  return seeded;
}

function writeDb(db: LocalDatabase): void {
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function getLocalUserByEmail(email: string): LocalUserAccount | undefined {
  const db = readDb();
  return db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
}

export function getLocalUserById(id: string): LocalUserAccount | undefined {
  const db = readDb();
  return db.users.find((u) => u.id === id);
}

export function createLocalUser(email: string, password: string, displayName: string, timezone: string): LocalUserAccount {
  const db = readDb();
  const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    throw new Error('An account with this email already exists');
  }
  const user: LocalUserAccount = {
    id: crypto.randomUUID(),
    email: email.trim().toLowerCase(),
    display_name: displayName.trim() || email.split('@')[0],
    password,
  };
  const today = getTodayDateStrInTimeZone(timezone || 'UTC');
  db.users.push(user);
  db.profiles.push({
    user_id: user.id,
    display_name: user.display_name,
    timezone: timezone || 'UTC',
    semester_start: today,
    semester_end: addDaysToDateStr(today, 110),
  });
  db.notification_preferences.push({
    user_id: user.id,
    enabled: false,
    reminder_offset_minutes: 0,
  });
  writeDb(db);
  return user;
}

export class LocalJsonRepository implements AttendlyRepository {
  async getProfile(userId: string): Promise<Profile> {
    const db = readDb();
    let profile = db.profiles.find((p) => p.user_id === userId);
    if (!profile) {
      const today = getTodayDateStrInTimeZone('UTC');
      profile = {
        user_id: userId,
        display_name: 'Student',
        timezone: 'UTC',
        semester_start: today,
        semester_end: addDaysToDateStr(today, 110),
      };
      db.profiles.push(profile);
      writeDb(db);
    }
    return profile;
  }

  async upsertProfile(profile: Profile): Promise<Profile> {
    const db = readDb();
    const idx = db.profiles.findIndex((p) => p.user_id === profile.user_id);
    if (idx >= 0) db.profiles[idx] = profile;
    else db.profiles.push(profile);
    writeDb(db);
    return profile;
  }

  async listSubjects(userId: string): Promise<Subject[]> {
    return readDb().subjects.filter((s) => s.user_id === userId);
  }

  async upsertSubject(subject: Subject): Promise<Subject> {
    const db = readDb();
    const idx = db.subjects.findIndex((s) => s.id === subject.id && s.user_id === subject.user_id);
    if (idx >= 0) db.subjects[idx] = subject;
    else db.subjects.push(subject);
    writeDb(db);
    return subject;
  }

  async listTimetableEntries(userId: string): Promise<TimetableEntry[]> {
    return readDb().timetable_entries.filter((e) => e.user_id === userId && e.is_active);
  }

  async upsertTimetableEntry(entry: TimetableEntry): Promise<TimetableEntry> {
    const db = readDb();
    const idx = db.timetable_entries.findIndex((e) => e.id === entry.id && e.user_id === entry.user_id);
    if (idx >= 0) db.timetable_entries[idx] = entry;
    else db.timetable_entries.push(entry);
    writeDb(db);
    return entry;
  }

  async deleteTimetableEntry(userId: string, entryId: string): Promise<void> {
    const db = readDb();
    db.timetable_entries = db.timetable_entries.filter(
      (e) => !(e.id === entryId && e.user_id === userId)
    );
    // Remove only future pending occurrences tied to deleted entry; keep past attendance intact
    const removedOccIds = new Set(
      db.class_occurrences
        .filter((o) => o.user_id === userId && o.timetable_entry_id === entryId && o.status === 'pending')
        .map((o) => o.id)
    );
    db.class_occurrences = db.class_occurrences.filter((o) => !removedOccIds.has(o.id));
    db.notification_outbox = db.notification_outbox.filter((ob) => !removedOccIds.has(ob.occurrence_id));
    writeDb(db);
  }

  async replaceTimetable({
    userId,
    subjects,
    entries,
    replaceExisting,
  }: {
    userId: string;
    subjects: Subject[];
    entries: TimetableEntry[];
    replaceExisting: boolean;
  }): Promise<void> {
    const db = readDb();
    if (replaceExisting) {
      // Keep subjects referenced by already-marked occurrences, remove unused ones
      const markedOccs = db.class_occurrences.filter(
        (o) => o.user_id === userId && o.status !== 'pending'
      );
      const markedSubjectIds = new Set(markedOccs.map((o) => o.subject_id));
      db.timetable_entries = db.timetable_entries.filter((e) => e.user_id !== userId);
      const pendingOccIds = new Set(
        db.class_occurrences
          .filter((o) => o.user_id === userId && o.status === 'pending')
          .map((o) => o.id)
      );
      db.class_occurrences = db.class_occurrences.filter((o) => !pendingOccIds.has(o.id));
      db.notification_outbox = db.notification_outbox.filter((ob) => !pendingOccIds.has(ob.occurrence_id));
      db.subjects = db.subjects.filter(
        (s) => s.user_id !== userId || markedSubjectIds.has(s.id)
      );
    }

    for (const sub of subjects) {
      const idx = db.subjects.findIndex((s) => s.id === sub.id);
      if (idx >= 0) db.subjects[idx] = sub;
      else db.subjects.push(sub);
    }
    for (const entry of entries) {
      db.timetable_entries.push(entry);
    }
    writeDb(db);
  }

  async listOccurrences(userId: string): Promise<ClassOccurrence[]> {
    return readDb()
      .class_occurrences.filter((o) => o.user_id === userId)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }

  async listEnrichedOccurrences(userId: string): Promise<EnrichedOccurrence[]> {
    const db = readDb();
    const subjectsById = new Map(db.subjects.filter((s) => s.user_id === userId).map((s) => [s.id, s]));
    const entriesById = new Map(
      db.timetable_entries.filter((e) => e.user_id === userId).map((e) => [e.id, e])
    );
    const recordsByOccId = new Map(
      db.attendance_records.filter((r) => r.user_id === userId).map((r) => [r.occurrence_id, r])
    );

    return db.class_occurrences
      .filter((o) => o.user_id === userId)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .map((o) => {
        const sub = subjectsById.get(o.subject_id);
        const entry = o.timetable_entry_id ? entriesById.get(o.timetable_entry_id) : undefined;
        const rec = recordsByOccId.get(o.id);
        return {
          ...o,
          subject_name: sub?.name ?? 'Unknown Subject',
          subject_code: sub?.code ?? '',
          subject_color: sub?.color ?? '#2563EB',
          room: entry?.room ?? '',
          faculty: entry?.faculty ?? '',
          note: rec?.note ?? '',
        };
      });
  }

  async getOccurrenceById(userId: string, occurrenceId: string): Promise<EnrichedOccurrence | null> {
    const list = await this.listEnrichedOccurrences(userId);
    return list.find((o) => o.id === occurrenceId) ?? null;
  }

  async upsertOccurrences(occurrences: ClassOccurrence[]): Promise<void> {
    const db = readDb();
    for (const occ of occurrences) {
      const idx = db.class_occurrences.findIndex(
        (existing) =>
          existing.id === occ.id ||
          (existing.timetable_entry_id &&
            existing.timetable_entry_id === occ.timetable_entry_id &&
            existing.class_date === occ.class_date)
      );
      if (idx >= 0) {
        if (db.class_occurrences[idx].status === 'pending') {
          db.class_occurrences[idx] = { ...db.class_occurrences[idx], ...occ, id: db.class_occurrences[idx].id };
        }
      } else {
        db.class_occurrences.push(occ);
      }
    }
    writeDb(db);
  }

  async markAttendance({
    userId,
    occurrenceId,
    status,
    note,
    source,
  }: {
    userId: string;
    occurrenceId: string;
    status: Exclude<AttendanceStatus, 'pending'>;
    note: string;
    source: AuditSource;
  }): Promise<{ occurrence: EnrichedOccurrence; audit: AttendanceAudit }> {
    const db = readDb();
    const occIdx = db.class_occurrences.findIndex(
      (o) => o.id === occurrenceId && o.user_id === userId
    );
    if (occIdx < 0) {
      throw new Error('Class occurrence not found');
    }

    const oldStatus = db.class_occurrences[occIdx].status;
    db.class_occurrences[occIdx].status = status;

    const nowIso = new Date().toISOString();
    const recIdx = db.attendance_records.findIndex((r) => r.occurrence_id === occurrenceId);
    if (recIdx >= 0) {
      db.attendance_records[recIdx] = {
        ...db.attendance_records[recIdx],
        status,
        marked_at: nowIso,
        note,
      };
    } else {
      db.attendance_records.push({
        id: crypto.randomUUID(),
        user_id: userId,
        occurrence_id: occurrenceId,
        status,
        marked_at: nowIso,
        note,
      });
    }

    const audit: AttendanceAudit = {
      id: crypto.randomUUID(),
      user_id: userId,
      occurrence_id: occurrenceId,
      old_status: oldStatus,
      new_status: status,
      changed_at: nowIso,
      source,
    };
    db.attendance_audit.push(audit);

    // Cancel pending reminder outbox items for this occurrence once marked
    for (const ob of db.notification_outbox) {
      if (ob.occurrence_id === occurrenceId && ob.status === 'pending') {
        ob.status = 'cancelled';
      }
    }

    writeDb(db);
    const enriched = await this.getOccurrenceById(userId, occurrenceId);
    if (!enriched) throw new Error('Class occurrence not found after update');
    return { occurrence: enriched, audit };
  }

  async listAttendanceAudit(userId: string, occurrenceId?: string): Promise<AttendanceAudit[]> {
    return readDb()
      .attendance_audit.filter(
        (a) => a.user_id === userId && (!occurrenceId || a.occurrence_id === occurrenceId)
      )
      .sort((a, b) => b.changed_at.localeCompare(a.changed_at));
  }

  async createTimetableImport(record: TimetableImport): Promise<TimetableImport> {
    const db = readDb();
    db.timetable_imports.push(record);
    writeDb(db);
    return record;
  }

  async updateTimetableImport(
    userId: string,
    importId: string,
    patch: Partial<Pick<TimetableImport, 'extraction_json' | 'status' | 'error_message'>>
  ): Promise<TimetableImport | null> {
    const db = readDb();
    const idx = db.timetable_imports.findIndex((i) => i.id === importId && i.user_id === userId);
    if (idx < 0) return null;
    db.timetable_imports[idx] = { ...db.timetable_imports[idx], ...patch };
    writeDb(db);
    return db.timetable_imports[idx];
  }

  async getNotificationPreference(userId: string): Promise<NotificationPreference> {
    const db = readDb();
    let pref = db.notification_preferences.find((p) => p.user_id === userId);
    if (!pref) {
      pref = { user_id: userId, enabled: false, reminder_offset_minutes: 0 };
      db.notification_preferences.push(pref);
      writeDb(db);
    }
    return pref;
  }

  async upsertNotificationPreference(pref: NotificationPreference): Promise<NotificationPreference> {
    const db = readDb();
    const idx = db.notification_preferences.findIndex((p) => p.user_id === pref.user_id);
    if (idx >= 0) db.notification_preferences[idx] = pref;
    else db.notification_preferences.push(pref);
    writeDb(db);
    return pref;
  }

  async listPushSubscriptions(userId: string): Promise<WebPushSubscriptionRecord[]> {
    return readDb().web_push_subscriptions.filter((s) => s.user_id === userId && s.active);
  }

  async upsertPushSubscription(
    sub: Omit<WebPushSubscriptionRecord, 'id' | 'created_at'>
  ): Promise<WebPushSubscriptionRecord> {
    const db = readDb();
    const idx = db.web_push_subscriptions.findIndex((s) => s.endpoint === sub.endpoint);
    if (idx >= 0) {
      db.web_push_subscriptions[idx] = {
        ...db.web_push_subscriptions[idx],
        ...sub,
        active: true,
      };
      writeDb(db);
      return db.web_push_subscriptions[idx];
    }
    const created: WebPushSubscriptionRecord = {
      ...sub,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    db.web_push_subscriptions.push(created);
    writeDb(db);
    return created;
  }

  async deactivatePushSubscription(endpoint: string): Promise<void> {
    const db = readDb();
    for (const sub of db.web_push_subscriptions) {
      if (sub.endpoint === endpoint) sub.active = false;
    }
    writeDb(db);
  }

  async listOutbox(userId: string): Promise<NotificationOutboxItem[]> {
    return readDb()
      .notification_outbox.filter((o) => o.user_id === userId)
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  }

  async upsertOutboxItems(items: NotificationOutboxItem[]): Promise<void> {
    const db = readDb();
    for (const item of items) {
      const exists = db.notification_outbox.some(
        (ob) => ob.occurrence_id === item.occurrence_id && ob.notification_type === item.notification_type
      );
      if (!exists) {
        db.notification_outbox.push(item);
      }
    }
    writeDb(db);
  }

  async reschedulePendingOutboxForUser(userId: string, offsetMinutes: number): Promise<void> {
    const db = readDb();
    const occById = new Map(
      db.class_occurrences.filter((o) => o.user_id === userId).map((o) => [o.id, o])
    );
    for (const ob of db.notification_outbox) {
      if (ob.user_id === userId && ob.status === 'pending') {
        const occ = occById.get(ob.occurrence_id);
        if (occ) {
          ob.scheduled_at = new Date(
            new Date(occ.ends_at).getTime() + offsetMinutes * 60_000
          ).toISOString();
        }
      }
    }
    writeDb(db);
  }

  async claimDueOutboxItems(nowIso: string, batchLimit = 25): Promise<NotificationOutboxItem[]> {
    const db = readDb();
    const leaseCutoff = new Date(new Date(nowIso).getTime() - 120_000).toISOString();
    const due = db.notification_outbox
      .filter(
        (ob) =>
          (ob.status === 'pending' && ob.scheduled_at <= nowIso) ||
          (ob.status === 'processing' && ob.locked_at !== null && ob.locked_at < leaseCutoff)
      )
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
      .slice(0, batchLimit);

    for (const ob of due) {
      ob.status = 'processing';
      ob.locked_at = nowIso;
      ob.attempts += 1;
    }
    writeDb(db);
    return due;
  }

  async updateOutboxItem(id: string, patch: Partial<NotificationOutboxItem>): Promise<void> {
    const db = readDb();
    const idx = db.notification_outbox.findIndex((ob) => ob.id === id);
    if (idx >= 0) {
      db.notification_outbox[idx] = { ...db.notification_outbox[idx], ...patch };
      writeDb(db);
    }
  }
}
