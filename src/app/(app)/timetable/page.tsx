import { TimetableClient } from '@/components/timetable/TimetableClient';
import { detectTimetableOverlaps } from '@/features/occurrences/generator';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';

export default async function TimetablePage() {
  const session = await getAuthSession();
  if (!session) return null;

  const repo = getRepository();
  const [profile, subjects, entries] = await Promise.all([
    repo.getProfile(session.userId),
    repo.listSubjects(session.userId),
    repo.listTimetableEntries(session.userId),
  ]);

  const subMap = new Map(subjects.map((s) => [s.id, s]));
  const enriched = entries.map((e) => ({
    ...e,
    subject_name: subMap.get(e.subject_id)?.name ?? 'Subject',
    subject_code: subMap.get(e.subject_id)?.code ?? '',
    subject_color: subMap.get(e.subject_id)?.color ?? '#2563EB',
  }));
  const overlaps = detectTimetableOverlaps(enriched);

  return (
    <TimetableClient
      initialEntries={enriched}
      initialSubjects={subjects}
      initialOverlaps={overlaps}
      profile={profile}
    />
  );
}
