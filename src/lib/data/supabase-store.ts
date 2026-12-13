import { createSupabaseAdminClient, createSupabaseServerClient } from '@/lib/supabase/server';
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
import type { AttendlyRepository } from './repository';

export class SupabaseRepository implements AttendlyRepository {
  private async client() {
    const sb = await createSupabaseServerClient();
    if (!sb) throw new Error('Supabase server client is not configured');
    return sb;
  }

  async getProfile(userId: string): Promise<Profile> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('profiles')
      .select('user_id, display_name, timezone, semester_start, semester_end')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    if (data) return data as Profile;

    const fallback: Profile = {
      user_id: userId,
      display_name: 'Student',
      timezone: 'UTC',
      semester_start: null,
      semester_end: null,
    };
    const { data: created, error: insertErr } = await sb
      .from('profiles')
      .upsert(fallback, { onConflict: 'user_id' })
      .select()
      .single();
    if (insertErr) throw insertErr;
    return created as Profile;
  }

  async upsertProfile(profile: Profile): Promise<Profile> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('profiles')
      .upsert({ ...profile, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      .select('user_id, display_name, timezone, semester_start, semester_end')
      .single();
    if (error) throw error;
    return data as Profile;
  }

  async listSubjects(userId: string): Promise<Subject[]> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('subjects')
      .select('id, user_id, name, code, color, default_attendance_units')
      .eq('user_id', userId)
      .order('name');
    if (error) throw error;
    return (data ?? []) as Subject[];
  }

  async upsertSubject(subject: Subject): Promise<Subject> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('subjects')
      .upsert(subject)
      .select('id, user_id, name, code, color, default_attendance_units')
      .single();
    if (error) throw error;
    return data as Subject;
  }

  async listTimetableEntries(userId: string): Promise<TimetableEntry[]> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('timetable_entries')
      .select(
        'id, user_id, subject_id, weekday_iso, start_time, end_time, room, faculty, attendance_units, active_from, active_to, is_active'
      )
      .eq('user_id', userId)
      .eq('is_active', true);
    if (error) throw error;
    return ((data ?? []) as TimetableEntry[]).map((row) => ({
      ...row,
      start_time: row.start_time.slice(0, 5),
      end_time: row.end_time.slice(0, 5),
    }));
  }

  async upsertTimetableEntry(entry: TimetableEntry): Promise<TimetableEntry> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('timetable_entries')
      .upsert(entry)
      .select(
        'id, user_id, subject_id, weekday_iso, start_time, end_time, room, faculty, attendance_units, active_from, active_to, is_active'
      )
      .single();
    if (error) throw error;
    return {
      ...(data as TimetableEntry),
      start_time: (data as TimetableEntry).start_time.slice(0, 5),
      end_time: (data as TimetableEntry).end_time.slice(0, 5),
    };
  }

  async deleteTimetableEntry(userId: string, entryId: string): Promise<void> {
    const sb = await this.client();
    await sb
      .from('class_occurrences')
      .delete()
      .eq('user_id', userId)
      .eq('timetable_entry_id', entryId)
      .eq('status', 'pending');

    const { error } = await sb
      .from('timetable_entries')
      .delete()
      .eq('user_id', userId)
      .eq('id', entryId);
    if (error) throw error;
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
    const sb = await this.client();
    if (replaceExisting) {
      await sb
        .from('class_occurrences')
        .delete()
        .eq('user_id', userId)
        .eq('status', 'pending');
      await sb.from('timetable_entries').delete().eq('user_id', userId);
    }

    if (subjects.length > 0) {
      const { error: subErr } = await sb.from('subjects').upsert(subjects);
      if (subErr) throw subErr;
    }
    if (entries.length > 0) {
      const { error: entryErr } = await sb.from('timetable_entries').insert(entries);
      if (entryErr) throw entryErr;
    }
  }

  async listOccurrences(userId: string): Promise<ClassOccurrence[]> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('class_occurrences')
      .select('id, user_id, timetable_entry_id, subject_id, class_date, starts_at, ends_at, attendance_units, status')
      .eq('user_id', userId)
      .order('starts_at');
    if (error) throw error;
    return (data ?? []) as ClassOccurrence[];
  }

  async listEnrichedOccurrences(userId: string): Promise<EnrichedOccurrence[]> {
    const sb = await this.client();
    const [occRes, subRes, entryRes, recRes] = await Promise.all([
      sb
        .from('class_occurrences')
        .select('id, user_id, timetable_entry_id, subject_id, class_date, starts_at, ends_at, attendance_units, status')
        .eq('user_id', userId)
        .order('starts_at'),
      sb.from('subjects').select('id, name, code, color').eq('user_id', userId),
      sb.from('timetable_entries').select('id, room, faculty').eq('user_id', userId),
      sb.from('attendance_records').select('occurrence_id, note').eq('user_id', userId),
    ]);

    if (occRes.error) throw occRes.error;
    const subMap = new Map((subRes.data ?? []).map((s) => [s.id, s]));
    const entryMap = new Map((entryRes.data ?? []).map((e) => [e.id, e]));
    const recMap = new Map((recRes.data ?? []).map((r) => [r.occurrence_id, r]));

    return ((occRes.data ?? []) as ClassOccurrence[]).map((o) => {
      const sub = subMap.get(o.subject_id);
      const entry = o.timetable_entry_id ? entryMap.get(o.timetable_entry_id) : undefined;
      const rec = recMap.get(o.id);
      return {
        ...o,
        subject_name: sub?.name ?? 'Subject',
        subject_code: sub?.code ?? '',
        subject_color: sub?.color ?? '#2563EB',
        room: entry?.room ?? '',
        faculty: entry?.faculty ?? '',
        note: rec?.note ?? '',
      };
    });
  }

  async getOccurrenceById(userId: string, occurrenceId: string): Promise<EnrichedOccurrence | null> {
    const all = await this.listEnrichedOccurrences(userId);
    return all.find((o) => o.id === occurrenceId) ?? null;
  }

  async upsertOccurrences(occurrences: ClassOccurrence[]): Promise<void> {
    if (occurrences.length === 0) return;
    const sb = await this.client();
    const { error } = await sb
      .from('class_occurrences')
      .upsert(occurrences, { onConflict: 'timetable_entry_id,class_date' });
    if (error) throw error;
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
    const sb = await this.client();
    const { data: current, error: fetchErr } = await sb
      .from('class_occurrences')
      .select('id, status')
      .eq('id', occurrenceId)
      .eq('user_id', userId)
      .single();

    if (fetchErr || !current) throw new Error('Class occurrence not found');

    const nowIso = new Date().toISOString();
    const { error: updErr } = await sb
      .from('class_occurrences')
      .update({ status })
      .eq('id', occurrenceId)
      .eq('user_id', userId);
    if (updErr) throw updErr;

    const { error: recErr } = await sb
      .from('attendance_records')
      .upsert(
        {
          user_id: userId,
          occurrence_id: occurrenceId,
          status,
          marked_at: nowIso,
          note,
        },
        { onConflict: 'occurrence_id' }
      );
    if (recErr) throw recErr;

    const { data: auditRow, error: audErr } = await sb
      .from('attendance_audit')
      .insert({
        user_id: userId,
        occurrence_id: occurrenceId,
        old_status: current.status,
        new_status: status,
        changed_at: nowIso,
        source,
      })
      .select()
      .single();
    if (audErr) throw audErr;

    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin
        .from('notification_outbox')
        .update({ status: 'cancelled' })
        .eq('occurrence_id', occurrenceId)
        .eq('status', 'pending');
    }

    const enriched = await this.getOccurrenceById(userId, occurrenceId);
    if (!enriched) throw new Error('Occurrence missing after update');
    return { occurrence: enriched, audit: auditRow as AttendanceAudit };
  }

  async listAttendanceAudit(userId: string, occurrenceId?: string): Promise<AttendanceAudit[]> {
    const sb = await this.client();
    let query = sb
      .from('attendance_audit')
      .select('*')
      .eq('user_id', userId)
      .order('changed_at', { ascending: false });
    if (occurrenceId) query = query.eq('occurrence_id', occurrenceId);
    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []) as AttendanceAudit[];
  }

  async createTimetableImport(record: TimetableImport): Promise<TimetableImport> {
    const sb = await this.client();
    const { data, error } = await sb.from('timetable_imports').insert(record).select().single();
    if (error) throw error;
    return data as TimetableImport;
  }

  async updateTimetableImport(
    userId: string,
    importId: string,
    patch: Partial<Pick<TimetableImport, 'extraction_json' | 'status' | 'error_message'>>
  ): Promise<TimetableImport | null> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('timetable_imports')
      .update(patch)
      .eq('id', importId)
      .eq('user_id', userId)
      .select()
      .maybeSingle();
    if (error) throw error;
    return data as TimetableImport | null;
  }

  async getNotificationPreference(userId: string): Promise<NotificationPreference> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('notification_preferences')
      .select('user_id, enabled, reminder_offset_minutes')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    if (data) return data as NotificationPreference;
    return { user_id: userId, enabled: false, reminder_offset_minutes: 0 };
  }

  async upsertNotificationPreference(pref: NotificationPreference): Promise<NotificationPreference> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('notification_preferences')
      .upsert({ ...pref, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      .select('user_id, enabled, reminder_offset_minutes')
      .single();
    if (error) throw error;
    return data as NotificationPreference;
  }

  async listPushSubscriptions(userId: string): Promise<WebPushSubscriptionRecord[]> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('web_push_subscriptions')
      .select('id, user_id, endpoint, p256dh, auth, expiration_time, active, created_at')
      .eq('user_id', userId)
      .eq('active', true);
    if (error) throw error;
    return (data ?? []) as WebPushSubscriptionRecord[];
  }

  async upsertPushSubscription(
    sub: Omit<WebPushSubscriptionRecord, 'id' | 'created_at'>
  ): Promise<WebPushSubscriptionRecord> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('web_push_subscriptions')
      .upsert(
        {
          user_id: sub.user_id,
          endpoint: sub.endpoint,
          p256dh: sub.p256dh,
          auth: sub.auth,
          expiration_time: sub.expiration_time,
          active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'endpoint' }
      )
      .select('id, user_id, endpoint, p256dh, auth, expiration_time, active, created_at')
      .single();
    if (error) throw error;
    return data as WebPushSubscriptionRecord;
  }

  async deactivatePushSubscription(endpoint: string): Promise<void> {
    const admin = createSupabaseAdminClient();
    if (!admin) return;
    await admin.from('web_push_subscriptions').update({ active: false }).eq('endpoint', endpoint);
  }

  async listOutbox(userId: string): Promise<NotificationOutboxItem[]> {
    const sb = await this.client();
    const { data, error } = await sb
      .from('notification_outbox')
      .select('*')
      .eq('user_id', userId)
      .order('scheduled_at');
    if (error) throw error;
    return (data ?? []) as NotificationOutboxItem[];
  }

  async upsertOutboxItems(items: NotificationOutboxItem[]): Promise<void> {
    if (items.length === 0) return;
    const admin = createSupabaseAdminClient();
    if (!admin) return;
    await admin
      .from('notification_outbox')
      .upsert(items, { onConflict: 'occurrence_id,notification_type', ignoreDuplicates: true });
  }

  async reschedulePendingOutboxForUser(userId: string, offsetMinutes: number): Promise<void> {
    const admin = createSupabaseAdminClient();
    if (!admin) return;
    const { data: pendingOutbox } = await admin
      .from('notification_outbox')
      .select('id, occurrence_id')
      .eq('user_id', userId)
      .eq('status', 'pending');

    if (!pendingOutbox || pendingOutbox.length === 0) return;
    const { data: occs } = await admin
      .from('class_occurrences')
      .select('id, ends_at')
      .eq('user_id', userId);
    const occMap = new Map((occs ?? []).map((o) => [o.id, o.ends_at]));

    for (const item of pendingOutbox) {
      const endsAt = occMap.get(item.occurrence_id);
      if (endsAt) {
        await admin
          .from('notification_outbox')
          .update({
            scheduled_at: new Date(new Date(endsAt).getTime() + offsetMinutes * 60_000).toISOString(),
          })
          .eq('id', item.id);
      }
    }
  }

  async claimDueOutboxItems(_nowIso: string, batchLimit = 25): Promise<NotificationOutboxItem[]> {
    const admin = createSupabaseAdminClient();
    if (!admin) return [];
    const { data, error } = await admin.rpc('claim_due_notification_outbox', {
      batch_limit: batchLimit,
      lease_seconds: 120,
    });
    if (error) throw error;
    return (data ?? []) as NotificationOutboxItem[];
  }

  async updateOutboxItem(id: string, patch: Partial<NotificationOutboxItem>): Promise<void> {
    const admin = createSupabaseAdminClient();
    if (!admin) return;
    await admin.from('notification_outbox').update(patch).eq('id', id);
  }
}
