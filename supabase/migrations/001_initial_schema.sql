-- Attendly initial PostgreSQL schema, constraints, indexes, RLS, and outbox lease RPC

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  timezone text not null default 'UTC',
  semester_start date,
  semester_end date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_semester_range_chk check (
    semester_start is null or semester_end is null or semester_end >= semester_start
  )
);

-- 2. Subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  code text not null default '',
  color text not null default '#2563EB',
  default_attendance_units integer not null default 1 check (default_attendance_units >= 1 and default_attendance_units <= 6),
  created_at timestamptz not null default now()
);

create index if not exists idx_subjects_user_id on public.subjects(user_id);

-- 3. Timetable entries (weekly recurring pattern)
create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  weekday_iso smallint not null check (weekday_iso >= 1 and weekday_iso <= 7),
  start_time time not null,
  end_time time not null,
  room text not null default '',
  faculty text not null default '',
  attendance_units integer not null default 1 check (attendance_units >= 1 and attendance_units <= 6),
  active_from date,
  active_to date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint timetable_entries_time_range_chk check (end_time > start_time),
  constraint timetable_entries_active_dates_chk check (
    active_from is null or active_to is null or active_to >= active_from
  )
);

create index if not exists idx_timetable_entries_user_day on public.timetable_entries(user_id, weekday_iso);

-- 4. Dated class occurrences
create table if not exists public.class_occurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  timetable_entry_id uuid references public.timetable_entries(id) on delete set null,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  class_date date not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  attendance_units integer not null default 1 check (attendance_units >= 1 and attendance_units <= 6),
  status text not null default 'pending' check (status in ('pending', 'present', 'absent', 'cancelled')),
  created_at timestamptz not null default now(),
  constraint class_occurrences_time_range_chk check (ends_at > starts_at),
  constraint class_occurrences_unique_entry_date unique (timetable_entry_id, class_date)
);

create index if not exists idx_class_occurrences_user_date on public.class_occurrences(user_id, class_date, status);

-- 5. Attendance records
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  occurrence_id uuid not null unique references public.class_occurrences(id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'cancelled')),
  marked_at timestamptz not null default now(),
  note text not null default ''
);

create index if not exists idx_attendance_records_user on public.attendance_records(user_id);

-- 6. Attendance audit trail
create table if not exists public.attendance_audit (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  occurrence_id uuid not null references public.class_occurrences(id) on delete cascade,
  old_status text not null check (old_status in ('pending', 'present', 'absent', 'cancelled')),
  new_status text not null check (new_status in ('pending', 'present', 'absent', 'cancelled')),
  changed_at timestamptz not null default now(),
  source text not null default 'app' check (source in ('app', 'notification_action', 'import_sync'))
);

create index if not exists idx_attendance_audit_occ on public.attendance_audit(occurrence_id, changed_at desc);

-- 7. Timetable imports
create table if not exists public.timetable_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  extraction_json jsonb,
  status text not null default 'uploaded' check (status in ('uploaded', 'extracted', 'approved', 'failed')),
  error_message text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_timetable_imports_user on public.timetable_imports(user_id, created_at desc);

-- 8. Notification preferences
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  reminder_offset_minutes integer not null default 0 check (reminder_offset_minutes >= -15 and reminder_offset_minutes <= 30),
  updated_at timestamptz not null default now()
);

-- 9. Web Push subscriptions
create table if not exists public.web_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  expiration_time bigint,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_web_push_subscriptions_user_active on public.web_push_subscriptions(user_id, active);

-- 10. Durable notification outbox
create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  occurrence_id uuid not null references public.class_occurrences(id) on delete cascade,
  notification_type text not null default 'class_end_reminder',
  scheduled_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  attempts integer not null default 0,
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  constraint notification_outbox_unique_occ_type unique (occurrence_id, notification_type)
);

create index if not exists idx_notification_outbox_due on public.notification_outbox(status, scheduled_at);

-- Enable Row Level Security on every user-owned table
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.class_occurrences enable row level security;
alter table public.attendance_records enable row level security;
alter table public.attendance_audit enable row level security;
alter table public.timetable_imports enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.web_push_subscriptions enable row level security;
alter table public.notification_outbox enable row level security;

-- RLS policies: auth.uid() = user_id
create policy "profiles_own_all" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "subjects_own_all" on public.subjects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "timetable_entries_own_all" on public.timetable_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "class_occurrences_own_all" on public.class_occurrences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "attendance_records_own_all" on public.attendance_records
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "attendance_audit_own_all" on public.attendance_audit
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "timetable_imports_own_all" on public.timetable_imports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "notification_preferences_own_all" on public.notification_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "web_push_subscriptions_own_all" on public.web_push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "notification_outbox_own_select" on public.notification_outbox
  for select using (auth.uid() = user_id);

-- Private Storage bucket for timetable uploads
insert into storage.buckets (id, name, public)
values ('timetable-uploads', 'timetable-uploads', false)
on conflict (id) do nothing;

create policy "timetable_uploads_user_read" on storage.objects
  for select using (
    bucket_id = 'timetable-uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "timetable_uploads_user_insert" on storage.objects
  for insert with check (
    bucket_id = 'timetable-uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "timetable_uploads_user_delete" on storage.objects
  for delete using (
    bucket_id = 'timetable-uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Lease/claim RPC for concurrent-safe reminder delivery
create or replace function public.claim_due_notification_outbox(
  batch_limit integer default 50,
  lease_seconds integer default 120
)
returns setof public.notification_outbox
language plpgsql
security definer
as $$
begin
  return query
  with due as (
    select id
    from public.notification_outbox
    where (
      status = 'pending'
      and scheduled_at <= now()
    ) or (
      status = 'processing'
      and locked_at < now() - make_interval(secs => lease_seconds)
    )
    order by scheduled_at asc
    limit batch_limit
    for update skip locked
  )
  update public.notification_outbox o
  set
    status = 'processing',
    locked_at = now(),
    attempts = o.attempts + 1
  from due
  where o.id = due.id
  returning o.*;
end;
$$;
