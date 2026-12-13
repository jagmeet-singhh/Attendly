import { NextResponse } from 'next/server';
import { getAuthSession, LOCAL_SESSION_COOKIE } from '@/lib/auth/session';
import { createLocalUser, DEMO_USER_ID, getLocalUserByEmail } from '@/lib/data/local-store';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET() {
  const session = await getAuthSession();
  return NextResponse.json({
    authenticated: Boolean(session),
    session,
    supabaseConfigured: isSupabaseConfigured(),
  });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: 'demo' | 'login' | 'signup' | 'logout';
    email?: string;
    password?: string;
    displayName?: string;
    timezone?: string;
  };

  if (body.action === 'logout') {
    if (isSupabaseConfigured()) {
      const sb = await createSupabaseServerClient();
      await sb?.auth.signOut();
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(LOCAL_SESSION_COOKIE);
    return res;
  }

  if (isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Use Supabase Auth client for login/signup when Supabase is configured.' },
      { status: 400 }
    );
  }

  if (body.action === 'demo') {
    const res = NextResponse.json({
      ok: true,
      userId: DEMO_USER_ID,
      email: 'demo@attendly.local',
    });
    res.cookies.set(LOCAL_SESSION_COOKIE, DEMO_USER_ID, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  }

  if (body.action === 'login') {
    const email = body.email?.trim() || '';
    const password = body.password || '';
    const user = getLocalUserByEmail(email);
    if (!user || user.password !== password) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }
    const res = NextResponse.json({ ok: true, userId: user.id, email: user.email });
    res.cookies.set(LOCAL_SESSION_COOKIE, user.id, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  }

  if (body.action === 'signup') {
    try {
      const user = createLocalUser(
        body.email ?? '',
        body.password ?? '',
        body.displayName ?? '',
        body.timezone ?? 'UTC'
      );
      const res = NextResponse.json({ ok: true, userId: user.id, email: user.email });
      res.cookies.set(LOCAL_SESSION_COOKIE, user.id, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
      return res;
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Signup failed' },
        { status: 400 }
      );
    }
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}
