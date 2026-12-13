import { createBrowserClient } from '@supabase/ssr';
import { getSupabasePublicConfig, isSupabaseConfigured } from './config';

export function createSupabaseBrowserClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }
  const { url, anonKey } = getSupabasePublicConfig();
  return createBrowserClient(url, anonKey);
}
