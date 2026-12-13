'use client';

import { Download, Save } from 'lucide-react';
import { useState } from 'react';
import type { Profile } from '@/types/attendly';

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Australia/Sydney',
  'UTC',
];

export function ProfileSettingsClient({ initialProfile }: { initialProfile: Profile }) {
  const [displayName, setDisplayName] = useState(initialProfile.display_name);
  const [timezone, setTimezone] = useState(initialProfile.timezone || 'UTC');
  const [semesterStart, setSemesterStart] = useState(initialProfile.semester_start || '');
  const [semesterEnd, setSemesterEnd] = useState(initialProfile.semester_end || '');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: displayName,
          timezone,
          semester_start: semesterStart || null,
          semester_end: semesterEnd || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update profile');
      setStatus({
        ok: true,
        text: `Settings saved. Synced ${data.generatedCount ?? 0} occurrences (preserved ${data.preservedCount ?? 0} marked classes).`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Save failed',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
          Profile &amp; Academic Settings
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Configure your semester start/end dates and IANA time zone for accurate occurrence and reminder scheduling.
        </p>
      </div>

      {status && (
        <div
          role="status"
          className={`rounded-xl border p-4 text-sm font-medium ${
            status.ok
              ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
              : 'border-red-200 bg-red-50 text-[#DC2626]'
          }`}
        >
          {status.text}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="displayName" className="block text-sm font-medium text-[#14213D]">
              Display name
            </label>
            <input
              id="displayName"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="timezone" className="block text-sm font-medium text-[#14213D]">
              IANA Time Zone
            </label>
            <input
              id="timezone"
              required
              list="common-tz-list"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
            />
            <datalist id="common-tz-list">
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="semStart" className="block text-sm font-medium text-[#14213D]">
              Semester start date
            </label>
            <input
              id="semStart"
              type="date"
              value={semesterStart}
              onChange={(e) => setSemesterStart(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="semEnd" className="block text-sm font-medium text-[#14213D]">
              Semester end date
            </label>
            <input
              id="semEnd"
              type="date"
              value={semesterEnd}
              onChange={(e) => setSemesterEnd(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
          <a
            href="/api/attendance?format=csv"
            className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-[#14213D] hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-[#2563EB]" />
            <span>Export attendance CSV</span>
          </a>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
