import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth/AuthForm';
import { getAuthSession } from '@/lib/auth/session';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export default async function SignupPage() {
  const session = await getAuthSession();
  if (session) redirect('/dashboard');

  return <AuthForm mode="signup" supabaseConfigured={isSupabaseConfigured()} />;
}
