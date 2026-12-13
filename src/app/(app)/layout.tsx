import { redirect } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { getAuthSession } from '@/lib/auth/session';

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAuthSession();
  if (!session) {
    redirect('/login');
  }

  return (
    <AppShell userEmail={session.email || 'Student'} mode={session.mode}>
      {children}
    </AppShell>
  );
}
