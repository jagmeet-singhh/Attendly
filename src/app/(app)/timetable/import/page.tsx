import { TimetableImportClient } from '@/components/timetable/TimetableImportClient';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { addDaysToDateStr, getTodayDateStrInTimeZone } from '@/lib/dates/timezone';

export default async function TimetableImportPage() {
  const session = await getAuthSession();
  if (!session) return null;

  const repo = getRepository();
  const profile = await repo.getProfile(session.userId);
  const tz = profile.timezone || 'UTC';
  const defaultStart = profile.semester_start || getTodayDateStrInTimeZone(tz);
  const defaultEnd = profile.semester_end || addDaysToDateStr(defaultStart, 110);

  return (
    <TimetableImportClient
      profile={profile}
      defaultSemesterStart={defaultStart}
      defaultSemesterEnd={defaultEnd}
    />
  );
}
