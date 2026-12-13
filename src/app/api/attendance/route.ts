import { NextResponse } from 'next/server';
import { calculateAttendanceSummary, exportOccurrencesToCsv } from '@/features/attendance/calculations';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { attendanceUpdateSchema } from '@/lib/validation/timetable';

export async function GET(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const format = searchParams.get('format');
  const occurrenceId = searchParams.get('occurrenceId') || undefined;
  const repo = getRepository();

  if (format === 'csv') {
    const occurrences = await repo.listEnrichedOccurrences(session.userId);
    const csv = exportOccurrencesToCsv(occurrences);
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="attendly-attendance.csv"',
      },
    });
  }

  const audit = await repo.listAttendanceAudit(session.userId, occurrenceId);
  return NextResponse.json({ audit });
}

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = attendanceUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid attendance payload' },
      { status: 400 }
    );
  }

  const repo = getRepository();
  try {
    const result = await repo.markAttendance({
      userId: session.userId,
      occurrenceId: parsed.data.occurrence_id,
      status: parsed.data.status,
      note: parsed.data.note,
      source: parsed.data.source,
    });

    const [allOccurrences, subjects] = await Promise.all([
      repo.listOccurrences(session.userId),
      repo.listSubjects(session.userId),
    ]);
    const analytics = calculateAttendanceSummary(allOccurrences, subjects);

    return NextResponse.json({
      ok: true,
      occurrence: result.occurrence,
      audit: result.audit,
      analytics,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to mark attendance' },
      { status: 404 }
    );
  }
}
