import { calculateAttendanceSummary } from '@/features/attendance/calculations';
import { DashboardClient } from '@/components/dashboard/DashboardClient';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';
import { getTodayDateStrInTimeZone } from '@/lib/dates/timezone';

export default async function DashboardPage() {
  const session = await getAuthSession();
  if (!session) return null;

  const repo = getRepository();
  const [profile, subjects, entries, occurrences, notificationPref, subscriptions] =
    await Promise.all([
      repo.getProfile(session.userId),
      repo.listSubjects(session.userId),
      repo.listTimetableEntries(session.userId),
      repo.listEnrichedOccurrences(session.userId),
      repo.getNotificationPreference(session.userId),
      repo.listPushSubscriptions(session.userId),
    ]);

  const tz = profile.timezone || 'UTC';
  const now = new Date();
  const todayDateStr = getTodayDateStrInTimeZone(tz, now);
  const analytics = calculateAttendanceSummary(occurrences, subjects);

  return (
    <DashboardClient
      profile={profile}
      todayDateStr={todayDateStr}
      initialNowIso={now.toISOString()}
      initialOccurrences={occurrences}
      initialAnalytics={analytics}
      notificationPref={notificationPref}
      subscriptionsCount={subscriptions.length}
      hasTimetable={entries.length > 0}
    />
  );
}
