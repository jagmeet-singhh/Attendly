import { NextResponse } from 'next/server';
import { regenerateOccurrencesForUser } from '@/features/occurrences/service';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { isValidIanaTimeZone } from '@/lib/dates/timezone';
import { pickSubjectColor } from '@/lib/utils';
import { approveTimetableSchema } from '@/lib/validation/timetable';
import type { Subject, TimetableEntry } from '@/types/attendly';

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = approveTimetableSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid timetable approval payload' },
      { status: 400 }
    );
  }

  if (!isValidIanaTimeZone(parsed.data.timezone)) {
    return NextResponse.json({ error: 'Invalid IANA time zone' }, { status: 400 });
  }

  const repo = getRepository();
  const existingProfile = await repo.getProfile(session.userId);
  await repo.upsertProfile({
    ...existingProfile,
    timezone: parsed.data.timezone,
    semester_start: parsed.data.semester_start,
    semester_end: parsed.data.semester_end,
  });

  const existingSubjects = await repo.listSubjects(session.userId);
  const subjectByKey = new Map<string, Subject>();
  for (const s of existingSubjects) {
    subjectByKey.set(`${s.name.toLowerCase()}::${s.code.toLowerCase()}`, s);
  }

  const subjectsToSave: Subject[] = [];
  const entriesToSave: TimetableEntry[] = [];
  let colorCounter = existingSubjects.length;

  for (const row of parsed.data.entries) {
    const key = `${row.subject_name.toLowerCase()}::${row.subject_code.toLowerCase()}`;
    let subject = subjectByKey.get(key);
    if (!subject) {
      subject = {
        id: crypto.randomUUID(),
        user_id: session.userId,
        name: row.subject_name,
        code: row.subject_code,
        color: row.color || pickSubjectColor(colorCounter++),
        default_attendance_units: row.attendance_units,
      };
      subjectByKey.set(key, subject);
      subjectsToSave.push(subject);
    }

    entriesToSave.push({
      id: crypto.randomUUID(),
      user_id: session.userId,
      subject_id: subject.id,
      weekday_iso: row.weekday_iso,
      start_time: row.start_time,
      end_time: row.end_time,
      room: row.room,
      faculty: row.faculty,
      attendance_units: row.attendance_units,
      active_from: null,
      active_to: null,
      is_active: true,
    });
  }

  await repo.replaceTimetable({
    userId: session.userId,
    subjects: subjectsToSave,
    entries: entriesToSave,
    replaceExisting: parsed.data.replace_existing,
  });

  if (parsed.data.import_id) {
    await repo.updateTimetableImport(session.userId, parsed.data.import_id, {
      status: 'approved',
    });
  }

  const regen = await regenerateOccurrencesForUser(session.userId);
  return NextResponse.json({
    ok: true,
    subjectsCount: subjectsToSave.length,
    entriesCount: entriesToSave.length,
    ...regen,
  });
}
