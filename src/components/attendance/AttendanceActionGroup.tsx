'use client';

import { Ban, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AttendanceStatus } from '@/types/attendly';

interface AttendanceActionGroupProps {
  currentStatus: AttendanceStatus;
  disabled?: boolean;
  compact?: boolean;
  onSelect: (status: Exclude<AttendanceStatus, 'pending'>) => void;
}

export function AttendanceActionGroup({
  currentStatus,
  disabled = false,
  compact = false,
  onSelect,
}: AttendanceActionGroupProps) {
  const buttons: Array<{
    status: Exclude<AttendanceStatus, 'pending'>;
    label: string;
    Icon: typeof Check;
    activeClass: string;
    idleClass: string;
  }> = [
    {
      status: 'present',
      label: 'Present',
      Icon: Check,
      activeClass: 'bg-[#16A34A] text-white border-[#16A34A] shadow-sm',
      idleClass: 'bg-white text-[#14213D] border-[#E2E8F0] hover:border-[#16A34A] hover:text-[#16A34A]',
    },
    {
      status: 'absent',
      label: 'Absent',
      Icon: X,
      activeClass: 'bg-[#DC2626] text-white border-[#DC2626] shadow-sm',
      idleClass: 'bg-white text-[#14213D] border-[#E2E8F0] hover:border-[#DC2626] hover:text-[#DC2626]',
    },
    {
      status: 'cancelled',
      label: 'Cancelled',
      Icon: Ban,
      activeClass: 'bg-[#D97706] text-white border-[#D97706] shadow-sm',
      idleClass: 'bg-white text-[#14213D] border-[#E2E8F0] hover:border-[#D97706] hover:text-[#D97706]',
    },
  ];

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2',
        compact ? 'justify-start' : 'w-full sm:w-auto'
      )}
      role="group"
      aria-label="Mark attendance"
    >
      {buttons.map(({ status, label, Icon, activeClass, idleClass }) => {
        const isActive = currentStatus === status;
        return (
          <button
            key={status}
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            onClick={() => onSelect(status)}
            className={cn(
              'inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 disabled:opacity-50',
              compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm',
              isActive ? activeClass : idleClass
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
