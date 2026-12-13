import { NextResponse } from 'next/server';
import { processDueReminders } from '@/features/notifications/processor';
import { getAuthSession } from '@/lib/auth/session';

export async function POST(req: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = req.headers.get('Authorization');

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    const result = await processDueReminders();
    return NextResponse.json({ ok: true, mode: 'cron', ...result });
  }

  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await processDueReminders({ userId: session.userId });
  return NextResponse.json({ ok: true, mode: 'user', ...result });
}
