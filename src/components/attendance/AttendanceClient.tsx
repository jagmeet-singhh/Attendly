'use client';

import { Download, History } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { AttendanceActionGroup } from '@/components/attendance/AttendanceActionGroup';
import { StatusBadge } from '@/components/attendance/StatusBadge';
import { formatDateInTimeZone, formatTimeInTimeZone } from '@/lib/dates/timezone';
import type {
  AttendanceAudit,
  AttendanceStatus,
  EnrichedOccurrence,
  Subject,
} from '@/types/attendly';

export function AttendanceClient({
  initialOccurrences,
  subjects,
  timeZone,
  todayDateStr,
}: {
  initialOccurrences: EnrichedOccurrence[];
  subjects: Subject[];
  timeZone: string;
  todayDateStr: string;
}) {
  const searchParams = useSearchParams();
  const focusedOccurrenceId = searchParams.get('occurrenceId');
  const preselectedAction = searchParams.get('action') as
    | Exclude<AttendanceStatus, 'pending'>
    | null;
  const savedFromNotif = searchParams.get('saved');

  const [occurrences, setOccurrences] = useState(initialOccurrences);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [showFuture, setShowFuture] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(
    savedFromNotif ? `Saved attendance as ${savedFromNotif} from notification.` : null
  );
  const [auditList, setAuditList] = useState<AttendanceAudit[]>([]);
  const [auditOpenFor, setAuditOpenFor] = useState<string | null>(null);

  // If user clicked a notification fallback link with ?occurrenceId=...&action=...
  useEffect(() => {
    if (
      focusedOccurrenceId &&
      preselectedAction &&
      ['present', 'absent', 'cancelled'].includes(preselectedAction)
    ) {
      handleMark(focusedOccurrenceId, preselectedAction, 'notification_action');
    }
  }, [focusedOccurrenceId, preselectedAction]);

  async function handleMark(
    occurrenceId: string,
    status: Exclude<AttendanceStatus, 'pending'>,
    source: 'app' | 'notification_action' = 'app'
  ) {
    setSavingId(occurrenceId);
    setBanner(null);
    try {
      const res = await fetch('/api/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          occurrence_id: occurrenceId,
          status,
          note: '',
          source,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save attendance');

      setOccurrences((prev) =>
        prev.map((o) => (o.id === occurrenceId ? { ...o, status } : o))
      );
      setBanner(`Attendance updated to ${status}.`);
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSavingId(null);
    }
  }

  async function toggleAudit(occurrenceId: string) {
    if (auditOpenFor === occurrenceId) {
      setAuditOpenFor(null);
      return;
    }
    setAuditOpenFor(occurrenceId);
    const res = await fetch(`/api/attendance?occurrenceId=${encodeURIComponent(occurrenceId)}`);
    if (res.ok) {
      const data = (await res.json()) as { audit: AttendanceAudit[] };
      setAuditList(data.audit);
    }
  }

  const filtered = useMemo(() => {
    return occurrences
      .filter((o) => {
        if (focusedOccurrenceId && o.id === focusedOccurrenceId) return true;
        if (!showFuture && o.class_date > todayDateStr) return false;
        if (statusFilter !== 'all' && o.status !== statusFilter) return false;
        if (subjectFilter !== 'all' && o.subject_id !== subjectFilter) return false;
        return true;
      })
      .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  }, [occurrences, focusedOccurrenceId, showFuture, todayDateStr, statusFilter, subjectFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">Attendance Log</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Mark or correct Present, Absent, or Cancelled status for each class occurrence.
          </p>
        </div>

        <a
          href="/api/attendance?format=csv"
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#14213D] hover:bg-slate-50"
        >
          <Download className="h-4 w-4 text-[#2563EB]" />
          <span>Export CSV</span>
        </a>
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-medium text-[#2563EB]"
        >
          {banner}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4">
        <select
          aria-label="Filter by subject"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm text-[#14213D]"
        >
          <option value="all">All subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm text-[#14213D]"
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="present">Present</option>
          <option value="absent">Absent</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#64748B]">
          <input
            type="checkbox"
            checked={showFuture}
            onChange={(e) => setShowFuture(e.target.checked)}
            className="h-4 w-4 rounded border-[#E2E8F0] text-[#2563EB]"
          />
          <span>Include upcoming semester dates</span>
        </label>
      </div>

      {/* Occurrence cards */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
          No class occurrences match the selected filters.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.slice(0, 60).map((occ) => {
            const isHighlighted = focusedOccurrenceId === occ.id;
            return (
              <div
                key={occ.id}
                className={`rounded-xl border bg-white p-4 transition-shadow ${
                  isHighlighted ? 'border-[#2563EB] ring-2 ring-blue-100' : 'border-[#E2E8F0]'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span
                      className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: occ.subject_color }}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-[#14213D]">
                          {occ.subject_name}
                        </p>
                        <StatusBadge status={occ.status} />
                        {occ.attendance_units > 1 && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-[#64748B]">
                            {occ.attendance_units} units
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {formatDateInTimeZone(occ.class_date, timeZone)} ·{' '}
                        {formatTimeInTimeZone(occ.starts_at, timeZone)} –{' '}
                        {formatTimeInTimeZone(occ.ends_at, timeZone)}
                        {occ.room ? ` · ${occ.room}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <AttendanceActionGroup
                      compact
                      currentStatus={occ.status}
                      disabled={savingId === occ.id}
                      onSelect={(status) => handleMark(occ.id, status)}
                    />
                    <button
                      type="button"
                      onClick={() => toggleAudit(occ.id)}
                      title="View change history"
                      aria-label="View change history"
                      className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-slate-50 hover:text-[#14213D]"
                    >
                      <History className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {auditOpenFor === occ.id && (
                  <div className="mt-3 rounded-lg bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
                    <p className="font-medium text-[#14213D]">Audit history</p>
                    {auditList.length === 0 ? (
                      <p className="mt-1">No edits recorded yet.</p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {auditList.map((a) => (
                          <li key={a.id}>
                            {a.old_status} → <strong>{a.new_status}</strong> via {a.source} at{' '}
                            {new Date(a.changed_at).toLocaleString()}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
