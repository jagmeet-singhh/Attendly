import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const SUBJECT_PALETTE = [
  '#2563EB',
  '#0D9488',
  '#7C3AED',
  '#D97706',
  '#4F46E5',
  '#0284C7',
  '#DB2777',
  '#059669',
];

export function pickSubjectColor(index: number): string {
  return SUBJECT_PALETTE[index % SUBJECT_PALETTE.length];
}
