import { NextResponse } from 'next/server';
import { calculateAttendanceSummary } from '@/features/attendance/calculations';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';

export async function GET() {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const repo = getRepository();
  const [occurrences, subjects] = await Promise.all([
    repo.listOccurrences(session.userId),
    repo.listSubjects(session.userId),
  ]);

  const analytics = calculateAttendanceSummary(occurrences, subjects);
  return NextResponse.json({ analytics });
}
