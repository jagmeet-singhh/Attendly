import { cookies } from 'next/headers';
import { DEMO_USER_ID, getLocalUserById } from '@/lib/data/local-store';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const LOCAL_SESSION_COOKIE = 'attendly_local_user';

export interface AuthSession {
  userId: string;
  email: string;
  mode: 'supabase' | 'local';
}

export async function getAuthSession(): Promise<AuthSession | null> {
  if (isSupabaseConfigured()) {
    const sb = await createSupabaseServerClient();
    if (!sb) return null;
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) return null;
    return {
      userId: user.id,
      email: user.email ?? '',
      mode: 'supabase',
    };
  }

  const cookieStore = await cookies();
  const localUserId = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (!localUserId) {
    return null;
  }
  const account = getLocalUserById(localUserId);
  if (!account) {
    if (localUserId === DEMO_USER_ID) {
      return { userId: DEMO_USER_ID, email: 'demo@attendly.local', mode: 'local' };
    }
    return null;
  }
  return {
    userId: account.id,
    email: account.email,
    mode: 'local',
  };
}
