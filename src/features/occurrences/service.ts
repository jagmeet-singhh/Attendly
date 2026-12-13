import { buildOccurrencesForEntries } from '@/features/occurrences/generator';
import { addDaysToDateStr, getTodayDateStrInTimeZone } from '@/lib/dates/timezone';
import { getRepository } from '@/lib/data';

/**
 * Shared server-side helper that regenerates dated class occurrences and outbox items
 * for the authenticated user without overwriting past marked attendance.
 */
export async function regenerateOccurrencesForUser(userId: string): Promise<{
  generatedCount: number;
  preservedCount: number;
}> {
  const repo = getRepository();
  const [profile, entries, existingOccurrences, notifPref] = await Promise.all([
    repo.getProfile(userId),
    repo.listTimetableEntries(userId),
    repo.listOccurrences(userId),
    repo.getNotificationPreference(userId),
  ]);

  const timeZone = profile.timezone || 'UTC';
  const today = getTodayDateStrInTimeZone(timeZone);
  const semesterStart = profile.semester_start || today;
  const semesterEnd = profile.semester_end || addDaysToDateStr(semesterStart, 110);

  const { occurrencesToSave, preservedCount, outboxToUpsert } = buildOccurrencesForEntries({
    userId,
    entries,
    existingOccurrences,
    semesterStart,
    semesterEnd,
    timeZone,
    reminderOffsetMinutes: notifPref.reminder_offset_minutes,
  });

  await repo.upsertOccurrences(occurrencesToSave);
  await repo.upsertOutboxItems(outboxToUpsert);

  return {
    generatedCount: occurrencesToSave.length,
    preservedCount,
  };
}
