import { Ban, CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { AttendanceStatus } from '@/types/attendly';
import { cn } from '@/lib/utils';

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  present: {
    label: 'Present',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },
  absent: {
    label: 'Absent',
    classes: 'bg-red-50 text-[#DC2626] border-red-200',
    Icon: XCircle,
  },
  cancelled: {
    label: 'Cancelled',
    classes: 'bg-amber-50 text-[#D97706] border-amber-200',
    Icon: Ban,
  },
  pending: {
    label: 'Pending',
    classes: 'bg-slate-100 text-[#64748B] border-slate-200',
    Icon: Clock,
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: AttendanceStatus;
  className?: string;
}) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const Icon = cfg.Icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        cfg.classes,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
