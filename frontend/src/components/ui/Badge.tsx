import type { ReactNode } from 'react';

export type BadgeVariant = 'neutral' | 'emerald' | 'amber' | 'red' | 'blue' | 'slate';

const variantStyles: Record<BadgeVariant, string> = {
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  blue: 'bg-sky-50 text-sky-700 border-sky-200',
  slate: 'bg-slate-900 text-white border-slate-900',
};

interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

export function Badge({ children, variant = 'neutral', className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${variantStyles[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function getStatusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'Active':
    case 'In Progress':
    case 'Issued':
    case 'Paid':
      return 'emerald';
    case 'Expiring Soon':
    case 'On Hold':
    case 'Partial':
      return 'amber';
    case 'Upcoming':
    case 'Planning':
      return 'blue';
    case 'Completed':
    case 'No Fee':
      return 'neutral';
    case 'Cancelled':
    case 'Not Issued':
    case 'Unpaid':
      return 'red';
    default:
      return 'neutral';
  }
}
