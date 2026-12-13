import { NextResponse } from 'next/server';
import { regenerateOccurrencesForUser } from '@/features/occurrences/service';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { isValidIanaTimeZone } from '@/lib/dates/timezone';
import { profileUpdateSchema } from '@/lib/validation/timetable';

export async function GET() {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const repo = getRepository();
  const [profile, notificationPreference] = await Promise.all([
    repo.getProfile(session.userId),
    repo.getNotificationPreference(session.userId),
  ]);
  return NextResponse.json({ profile, notificationPreference, mode: session.mode });
}

export async function PUT(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid profile data' },
      { status: 400 }
    );
  }

  if (!isValidIanaTimeZone(parsed.data.timezone)) {
    return NextResponse.json({ error: 'Invalid IANA time zone' }, { status: 400 });
  }

  const repo = getRepository();
  const profile = await repo.upsertProfile({
    user_id: session.userId,
    display_name: parsed.data.display_name,
    timezone: parsed.data.timezone,
    semester_start: parsed.data.semester_start,
    semester_end: parsed.data.semester_end,
  });

  const regen = await regenerateOccurrencesForUser(session.userId);
  return NextResponse.json({ profile, ...regen });
}
