import { calculateTargetProjection } from '@/features/attendance/calculations';
import type { AttendanceAggregate } from '@/types/attendly';

export function AttendanceSummaryCard({
  summary,
  title = 'Overall Attendance',
  targetPct = 75,
}: {
  summary: AttendanceAggregate;
  title?: string;
  targetPct?: number;
}) {
  const { classesNeeded, safeSkips } = calculateTargetProjection(
    summary.present_units,
    summary.absent_units,
    targetPct
  );

  const pctDisplay = summary.percentage === null ? '—' : `${summary.percentage.toFixed(1)}%`;
  const isBelowTarget = summary.percentage !== null && summary.percentage < targetPct;

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#64748B]">{title}</p>
          <p className="mt-1 text-3xl font-bold tracking-tight text-[#14213D]">
            {pctDisplay}
          </p>
        </div>
        <div
          className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
            summary.percentage === null
              ? 'bg-slate-100 text-[#64748B]'
              : isBelowTarget
                ? 'bg-red-50 text-[#DC2626]'
                : 'bg-emerald-50 text-[#16A34A]'
          }`}
        >
          {summary.percentage === null
            ? 'No counted classes yet'
            : isBelowTarget
              ? `Need ${classesNeeded} more to hit ${targetPct}%`
              : `Can miss ${safeSkips} & stay >= ${targetPct}%`}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg bg-[#F8FAFC] px-3 py-2">
          <p className="text-xs text-[#64748B]">Present units</p>
          <p className="mt-0.5 text-base font-semibold text-[#16A34A]">
            {summary.present_units}
          </p>
        </div>
        <div className="rounded-lg bg-[#F8FAFC] px-3 py-2">
          <p className="text-xs text-[#64748B]">Absent units</p>
          <p className="mt-0.5 text-base font-semibold text-[#DC2626]">
            {summary.absent_units}
          </p>
        </div>
        <div className="rounded-lg bg-[#F8FAFC] px-3 py-2">
          <p className="text-xs text-[#64748B]">Cancelled</p>
          <p className="mt-0.5 text-base font-semibold text-[#D97706]">
            {summary.cancelled_units}
          </p>
        </div>
        <div className="rounded-lg bg-[#F8FAFC] px-3 py-2">
          <p className="text-xs text-[#64748B]">Pending</p>
          <p className="mt-0.5 text-base font-semibold text-[#64748B]">
            {summary.pending_units}
          </p>
        </div>
      </div>

      <p className="mt-3 text-xs text-[#64748B]">
        Formula: {summary.present_units} present / {summary.counted_units} counted units (Pending &amp; Cancelled excluded).
      </p>
    </div>
  );
}
