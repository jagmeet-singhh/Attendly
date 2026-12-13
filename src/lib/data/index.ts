import { isSupabaseConfigured } from '@/lib/supabase/config';
import { LocalJsonRepository } from './local-store';
import type { AttendlyRepository } from './repository';
import { SupabaseRepository } from './supabase-store';

export function getRepository(): AttendlyRepository {
  if (isSupabaseConfigured()) {
    return new SupabaseRepository();
  }
  return new LocalJsonRepository();
}
