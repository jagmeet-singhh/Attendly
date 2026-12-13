import { ProfileSettingsClient } from '@/components/settings/ProfileSettingsClient';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';

export default async function ProfileSettingsPage() {
  const session = await getAuthSession();
  if (!session) return null;

  const repo = getRepository();
  const profile = await repo.getProfile(session.userId);

  return <ProfileSettingsClient initialProfile={profile} />;
}
