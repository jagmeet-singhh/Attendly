import { Suspense } from 'react';
import { AttendanceClient } from '@/components/attendance/AttendanceClient';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { getTodayDateStrInTimeZone } from '@/lib/dates/timezone';

export default async function AttendancePage() {
  const session = await getAuthSession();
  if (!session) return null;

  const repo = getRepository();
  const [profile, subjects, occurrences] = await Promise.all([
    repo.getProfile(session.userId),
    repo.listSubjects(session.userId),
    repo.listEnrichedOccurrences(session.userId),
  ]);

  const tz = profile.timezone || 'UTC';
  const todayDateStr = getTodayDateStrInTimeZone(tz);

  return (
    <Suspense fallback={<div className="text-sm text-[#64748B]">Loading attendance...</div>}>
      <AttendanceClient
        initialOccurrences={occurrences}
        subjects={subjects}
        timeZone={tz}
        todayDateStr={todayDateStr}
      />
    </Suspense>
  );
}
