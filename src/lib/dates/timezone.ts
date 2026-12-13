export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const WEEKDAY_SHORT_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function getWeekdayName(weekdayIso: number, short = false): string {
  const idx = Math.max(1, Math.min(7, weekdayIso)) - 1;
  return short ? WEEKDAY_SHORT_NAMES[idx] : WEEKDAY_NAMES[idx];
}

export function isValidIanaTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** Returns ISO weekday (1 = Monday .. 7 = Sunday) for a YYYY-MM-DD calendar date. */
export function getIsoWeekday(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  return day === 0 ? 7 : day;
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function getTimeZoneOffsetMs(utcMs: number, timeZone: string): number {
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

  const parts = formatter.formatToParts(new Date(utcMs));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const localAsUtcMs = Date.UTC(map.year, map.month - 1, map.day, hour, map.minute, map.second);
  return localAsUtcMs - utcMs;
}

/**
 * Converts a local calendar date (`YYYY-MM-DD`) and time (`HH:MM` or `HH:MM:SS`)
 * in the specified IANA time zone into an exact UTC ISO-8601 timestamp.
 * Performs two-pass offset refinement to handle Daylight Saving Time transitions accurately.
 */
export function zonedLocalToUtcIso(dateStr: string, timeStr: string, timeZone: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm, ss = 0] = timeStr.split(':').map(Number);
  const targetWallClockMs = Date.UTC(y, m - 1, d, hh, mm, ss);

  const offset1 = getTimeZoneOffsetMs(targetWallClockMs, timeZone);
  let candidateUtcMs = targetWallClockMs - offset1;

  // Second pass refines across DST transition boundaries
  const offset2 = getTimeZoneOffsetMs(candidateUtcMs, timeZone);
  if (offset2 !== offset1) {
    candidateUtcMs = targetWallClockMs - offset2;
  }

  return new Date(candidateUtcMs).toISOString();
}

export function getTodayDateStrInTimeZone(timeZone: string, now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

export function formatTimeInTimeZone(isoString: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(isoString));
}

export function formatDateInTimeZone(dateStr: string, timeZone: string): string {
  const iso = zonedLocalToUtcIso(dateStr, '12:00', timeZone);
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso));
}

export function formatCountdown(targetIso: string, now: Date = new Date()): string {
  const diffMs = new Date(targetIso).getTime() - now.getTime();
  if (diffMs <= 0) return 'now';
  const totalMinutes = Math.round(diffMs / 60_000);
  if (totalMinutes < 60) return `in ${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) return mins > 0 ? `in ${hours}h ${mins}m` : `in ${hours}h`;
  const days = Math.floor(hours / 24);
  return `in ${days}d`;
}
