import Link from 'next/link';
import { AttendanceSummaryCard } from '@/components/analytics/AttendanceSummaryCard';
import { calculateAttendanceSummary, calculateTargetProjection } from '@/features/attendance/calculations';
import { getAuthSession } from '@/lib/auth/session';
import { getRepository } from '@/lib/data';

export default async function AnalyticsPage() {
  const session = await getAuthSession();
  if (!session) return null;

  const repo = getRepository();
  const [occurrences, subjects] = await Promise.all([
    repo.listOccurrences(session.userId),
    repo.listSubjects(session.userId),
  ]);

  const analytics = calculateAttendanceSummary(occurrences, subjects);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#14213D]">
          Attendance Analytics
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Unit-based attendance breakdown. Pending and Cancelled classes are excluded from the denominator.
        </p>
      </div>

      <AttendanceSummaryCard summary={analytics.overall} />

      <section className="rounded-xl border border-[#E2E8F0] bg-white p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#14213D]">Subject-wise attendance</h2>
          <span className="text-xs text-[#64748B]">75% target benchmark</span>
        </div>

        {analytics.subjects.length === 0 ? (
          <div className="py-6 text-center text-sm text-[#64748B]">
            No subjects configured yet.{' '}
            <Link href="/timetable/import" className="font-medium text-[#2563EB] hover:underline">
              Import your timetable
            </Link>{' '}
            to begin tracking.
          </div>
        ) : (
          <div className="space-y-5">
            {analytics.subjects.map((sub) => {
              const pct = sub.percentage;
              const pctDisplay = pct === null ? '—' : `${pct.toFixed(1)}%`;
              const barWidth = pct === null ? 0 : Math.min(100, Math.max(0, pct));
              const belowTarget = pct !== null && pct < 75;
              const { classesNeeded, safeSkips } = calculateTargetProjection(
                sub.present_units,
                sub.absent_units,
                75
              );

              return (
                <div key={sub.subject_id} className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: sub.subject_color }}
                      />
                      <span className="text-sm font-semibold text-[#14213D]">
                        {sub.subject_name}
                      </span>
                      {sub.subject_code && (
                        <span className="text-xs text-[#64748B]">({sub.subject_code})</span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-[#64748B]">
                        {sub.present_units} present / {sub.counted_units} counted units
                      </span>
                      <span
                        className={`font-bold text-sm ${
                          pct === null
                            ? 'text-[#64748B]'
                            : belowTarget
                              ? 'text-[#DC2626]'
                              : 'text-[#16A34A]'
                        }`}
                      >
                        {pctDisplay}
                      </span>
                    </div>
                  </div>

                  {/* Simple accessible horizontal progress bar */}
                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-valuenow={pct ?? 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${sub.subject_name} attendance`}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor:
                          pct === null ? '#CBD5E1' : belowTarget ? '#DC2626' : '#16A34A',
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between text-[11px] text-[#64748B]">
                    <span>
                      Cancelled: {sub.cancelled_units} · Pending: {sub.pending_units}
                    </span>
                    <span>
                      {pct === null
                        ? 'No counted classes yet'
                        : belowTarget
                          ? `Attend next ${classesNeeded} unit${classesNeeded === 1 ? '' : 's'} to reach 75%`
                          : `Can skip ${safeSkips} unit${safeSkips === 1 ? '' : 's'} above 75%`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
