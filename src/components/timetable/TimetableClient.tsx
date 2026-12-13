'use client';

import Link from 'next/link';
import { AlertTriangle, Plus, Trash2, Upload } from 'lucide-react';
import { useMemo, useState } from 'react';
import { getWeekdayName, WEEKDAY_SHORT_NAMES } from '@/lib/dates/timezone';
import type { OverlapWarning } from '@/features/occurrences/generator';
import type { Profile, Subject, TimetableEntry } from '@/types/attendly';

type EnrichedEntry = TimetableEntry & {
  subject_name: string;
  subject_code: string;
  subject_color: string;
};

export function TimetableClient({
  initialEntries,
  initialSubjects,
  initialOverlaps,
  profile,
}: {
  initialEntries: EnrichedEntry[];
  initialSubjects: Subject[];
  initialOverlaps: OverlapWarning[];
  profile: Profile;
}) {
  const [entries, setEntries] = useState(initialEntries);
  const [overlaps, setOverlaps] = useState(initialOverlaps);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [showAddForm, setShowAddForm] = useState(false);

  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [weekdayIso, setWeekdayIso] = useState(1);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [room, setRoom] = useState('');
  const [faculty, setFaculty] = useState('');
  const [units, setUnits] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const entriesByDay = useMemo(() => {
    const map = new Map<number, EnrichedEntry[]>();
    for (let d = 1; d <= 7; d++) map.set(d, []);
    for (const e of entries) {
      map.get(e.weekday_iso)?.push(e);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.start_time.localeCompare(b.start_time));
    }
    return map;
  }, [entries]);

  async function refreshTimetable() {
    const res = await fetch('/api/timetable');
    if (res.ok) {
      const data = await res.json();
      setEntries(data.entries);
      setOverlaps(data.overlaps);
    }
  }

  async function handleAddEntry(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/timetable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject_name: subjectName,
          subject_code: subjectCode,
          weekday_iso: Number(weekdayIso),
          start_time: startTime,
          end_time: endTime,
          room,
          faculty,
          attendance_units: Number(units),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not add class');

      await refreshTimetable();
      setSubjectName('');
      setSubjectCode('');
      setRoom('');
      setFaculty('');
      setShowAddForm(false);
      setStatusMsg(`Class added and ${data.generatedCount ?? 0} semester occurrences synced.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(entryId: string) {
    setStatusMsg(null);
    const res = await fetch(`/api/timetable?id=${encodeURIComponent(entryId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await refreshTimetable();
      setStatusMsg('Class removed from weekly timetable (past attendance preserved).');
    }
  }

  const daysToShow = [1, 2, 3, 4, 5, 6];
  if ((entriesByDay.get(7)?.length ?? 0) > 0) daysToShow.push(7);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">Weekly Timetable</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Semester {profile.semester_start || '—'} to {profile.semester_end || '—'} ({profile.timezone})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/timetable/import"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#14213D] hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Import photo / PDF</span>
          </Link>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add class</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-medium text-[#2563EB]"
        >
          {statusMsg}
        </div>
      )}

      {overlaps.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-[#D97706]">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Overlapping time slots detected (allowed for elective/lab splits)</span>
          </div>
          <ul className="mt-1.5 list-disc pl-5 space-y-0.5">
            {overlaps.map((w, idx) => (
              <li key={idx}>
                {getWeekdayName(w.weekday_iso)}: {w.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddEntry}
          className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#14213D]">Add recurring class</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Subject name *</label>
              <input
                required
                list="existing-subjects-list"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="Computer Networks"
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <datalist id="existing-subjects-list">
                {initialSubjects.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Course code</label>
              <input
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                placeholder="CS401"
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Day</label>
              <select
                value={weekdayIso}
                onChange={(e) => setWeekdayIso(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    {getWeekdayName(d)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Attendance units</label>
              <input
                type="number"
                min={1}
                max={6}
                value={units}
                onChange={(e) => setUnits(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Start time *</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B]">End time *</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Room</label>
              <input
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="LH-302"
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B]">Faculty</label>
              <input
                value={faculty}
                onChange={(e) => setFaculty(e.target.value)}
                placeholder="Dr. Rao"
                className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : 'Save class'}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-[#E2E8F0] px-4 py-2 text-sm font-medium text-[#64748B] hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Mobile Day Selector */}
      <div className="lg:hidden space-y-4">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {daysToShow.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setSelectedDay(d)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium shrink-0 ${
                selectedDay === d
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-[#E2E8F0] bg-white text-[#64748B]'
              }`}
            >
              {WEEKDAY_SHORT_NAMES[d - 1]}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {(entriesByDay.get(selectedDay) ?? []).length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#64748B]">
              No classes on {getWeekdayName(selectedDay)}.
            </div>
          ) : (
            (entriesByDay.get(selectedDay) ?? []).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-white p-4"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="mt-1 h-8 w-1 rounded-full"
                    style={{ backgroundColor: entry.subject_color }}
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#14213D]">
                      {entry.subject_name}{' '}
                      {entry.subject_code && (
                        <span className="text-xs font-normal text-[#64748B]">
                          ({entry.subject_code})
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {entry.start_time} – {entry.end_time}
                      {entry.room ? ` · ${entry.room}` : ''}
                      {entry.attendance_units > 1 ? ` · ${entry.attendance_units} units` : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${entry.subject_name}`}
                  onClick={() => handleDelete(entry.id)}
                  className="rounded-lg p-1.5 text-[#64748B] hover:bg-red-50 hover:text-[#DC2626]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Desktop Weekly Grid */}
      <div className="hidden lg:grid lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {daysToShow.map((d) => {
          const dayEntries = entriesByDay.get(d) ?? [];
          return (
            <div
              key={d}
              className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white p-3"
            >
              <div className="border-b border-[#E2E8F0] pb-2 mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#14213D]">{getWeekdayName(d)}</h2>
                <span className="text-xs text-[#64748B]">{dayEntries.length}</span>
              </div>

              {dayEntries.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#64748B]">No classes</p>
              ) : (
                <div className="space-y-2.5">
                  {dayEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="group relative rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span
                          className="inline-block h-2 w-2 rounded-full mt-1 shrink-0"
                          style={{ backgroundColor: entry.subject_color }}
                        />
                        <p className="flex-1 text-xs font-semibold text-[#14213D] leading-snug">
                          {entry.subject_name}
                        </p>
                        <button
                          type="button"
                          aria-label={`Delete ${entry.subject_name}`}
                          onClick={() => handleDelete(entry.id)}
                          className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-[#64748B] hover:text-[#DC2626] transition-opacity"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] font-medium text-[#2563EB]">
                        {entry.start_time} – {entry.end_time}
                      </p>
                      {(entry.room || entry.attendance_units > 1) && (
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {[entry.room, entry.attendance_units > 1 ? `${entry.attendance_units}u` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
