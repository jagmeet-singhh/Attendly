// Supabase Edge Function: generate-occurrences
// Generates dated class_occurrences and notification_outbox rows for an authenticated user.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function getIsoWeekday(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  return day === 0 ? 7 : day;
}

function zonedLocalToUtcIso(dateStr: string, timeStr: string, timeZone: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm, ss = 0] = timeStr.split(':').map(Number);
  const approxUtc = new Date(Date.UTC(y, m - 1, d, hh, mm, ss));

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(approxUtc);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  const renderedUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    map.hour === 24 ? 0 : map.hour,
    map.minute,
    map.second
  );
  const offsetMs = renderedUtc - approxUtc.getTime();
  return new Date(approxUtc.getTime() - offsetMs).toISOString();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: profile } = await admin
      .from('profiles')
      .select('timezone, semester_start, semester_end')
      .eq('user_id', user.id)
      .single();

    if (!profile?.semester_start || !profile?.semester_end) {
      return new Response(JSON.stringify({ error: 'Semester start/end dates are not configured' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: entries } = await admin
      .from('timetable_entries')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true);

    const { data: prefs } = await admin
      .from('notification_preferences')
      .select('enabled, reminder_offset_minutes')
      .eq('user_id', user.id)
      .maybeSingle();

    const offsetMinutes = prefs?.reminder_offset_minutes ?? 0;
    const tz = profile.timezone || 'UTC';

    const start = new Date(`${profile.semester_start}T00:00:00Z`);
    const end = new Date(`${profile.semester_end}T00:00:00Z`);

    const upsertRows: Record<string, unknown>[] = [];
    for (let cur = new Date(start); cur <= end; cur.setUTCDate(cur.getUTCDate() + 1)) {
      const dateStr = cur.toISOString().slice(0, 10);
      const weekdayIso = getIsoWeekday(dateStr);

      for (const entry of entries ?? []) {
        if (entry.weekday_iso !== weekdayIso) continue;
        if (entry.active_from && dateStr < entry.active_from) continue;
        if (entry.active_to && dateStr > entry.active_to) continue;

        const startsAt = zonedLocalToUtcIso(dateStr, entry.start_time, tz);
        const endsAt = zonedLocalToUtcIso(dateStr, entry.end_time, tz);

        upsertRows.push({
          user_id: user.id,
          timetable_entry_id: entry.id,
          subject_id: entry.subject_id,
          class_date: dateStr,
          starts_at: startsAt,
          ends_at: endsAt,
          attendance_units: entry.attendance_units,
        });
      }
    }

    // Never overwrite already-marked occurrences
    const { data: existing } = await admin
      .from('class_occurrences')
      .select('id, timetable_entry_id, class_date, status')
      .eq('user_id', user.id);

    const markedKeys = new Set(
      (existing ?? [])
        .filter((row) => row.status !== 'pending')
        .map((row) => `${row.timetable_entry_id}:${row.class_date}`)
    );

    const safeRows = upsertRows.filter(
      (row) => !markedKeys.has(`${row.timetable_entry_id}:${row.class_date}`)
    );

    let generatedCount = 0;
    if (safeRows.length > 0) {
      const { data: inserted, error: insertErr } = await admin
        .from('class_occurrences')
        .upsert(safeRows, { onConflict: 'timetable_entry_id,class_date' })
        .select('id, ends_at, status');

      if (insertErr) throw insertErr;
      generatedCount = inserted?.length ?? 0;

      const outboxRows = (inserted ?? [])
        .filter((occ) => occ.status === 'pending')
        .map((occ) => ({
          user_id: user.id,
          occurrence_id: occ.id,
          notification_type: 'class_end_reminder',
          scheduled_at: new Date(new Date(occ.ends_at).getTime() + offsetMinutes * 60_000).toISOString(),
          status: 'pending',
        }));

      if (outboxRows.length > 0) {
        await admin
          .from('notification_outbox')
          .upsert(outboxRows, { onConflict: 'occurrence_id,notification_type', ignoreDuplicates: true });
      }
    }

    return new Response(JSON.stringify({ ok: true, generatedCount }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
