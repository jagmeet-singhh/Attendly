import { NextResponse } from 'next/server';
import { detectTimetableOverlaps } from '@/features/occurrences/generator';
import { regenerateOccurrencesForUser } from '@/features/occurrences/service';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { pickSubjectColor } from '@/lib/utils';
import { manualTimetableEntrySchema } from '@/lib/validation/timetable';

export async function GET() {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const repo = getRepository();
  const [subjects, entries, profile] = await Promise.all([
    repo.listSubjects(session.userId),
    repo.listTimetableEntries(session.userId),
    repo.getProfile(session.userId),
  ]);

  const subMap = new Map(subjects.map((s) => [s.id, s]));
  const enrichedEntries = entries.map((e) => ({
    ...e,
    subject_name: subMap.get(e.subject_id)?.name ?? 'Subject',
    subject_code: subMap.get(e.subject_id)?.code ?? '',
    subject_color: subMap.get(e.subject_id)?.color ?? '#2563EB',
  }));

  const overlaps = detectTimetableOverlaps(enrichedEntries);
  return NextResponse.json({ subjects, entries: enrichedEntries, overlaps, profile });
}

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = manualTimetableEntrySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid timetable entry' },
      { status: 400 }
    );
  }

  const repo = getRepository();
  const existingSubjects = await repo.listSubjects(session.userId);
  const normalizedName = parsed.data.subject_name.toLowerCase();
  let subject = existingSubjects.find(
    (s) =>
      (parsed.data.subject_id && s.id === parsed.data.subject_id) ||
      s.name.toLowerCase() === normalizedName
  );

  if (!subject) {
    subject = await repo.upsertSubject({
      id: crypto.randomUUID(),
      user_id: session.userId,
      name: parsed.data.subject_name,
      code: parsed.data.subject_code,
      color: parsed.data.color || pickSubjectColor(existingSubjects.length),
      default_attendance_units: parsed.data.attendance_units,
    });
  } else if (parsed.data.subject_code && subject.code !== parsed.data.subject_code) {
    subject = await repo.upsertSubject({
      ...subject,
      code: parsed.data.subject_code,
    });
  }

  const entry = await repo.upsertTimetableEntry({
    id: parsed.data.id || crypto.randomUUID(),
    user_id: session.userId,
    subject_id: subject.id,
    weekday_iso: parsed.data.weekday_iso,
    start_time: parsed.data.start_time,
    end_time: parsed.data.end_time,
    room: parsed.data.room,
    faculty: parsed.data.faculty,
    attendance_units: parsed.data.attendance_units,
    active_from: null,
    active_to: null,
    is_active: true,
  });

  const regen = await regenerateOccurrencesForUser(session.userId);
  return NextResponse.json({ entry, subject, ...regen });
}

export async function DELETE(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const entryId = searchParams.get('id');
  if (!entryId) {
    return NextResponse.json({ error: 'Missing entry id' }, { status: 400 });
  }

  const repo = getRepository();
  await repo.deleteTimetableEntry(session.userId, entryId);
  return NextResponse.json({ ok: true });
}
