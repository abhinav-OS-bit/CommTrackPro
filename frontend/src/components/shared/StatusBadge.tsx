'use client';

import { cn } from '@/lib/utils';

type BadgeVariant =
  | 'paymentType'
  | 'policyStatus'
  | 'missingStatus'
  | 'parseStatus';

const COLOR_MAP: Record<string, Record<string, string>> = {
  paymentType: {
    NEW_BUSINESS: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    RENEWAL: 'bg-blue-100 text-blue-700 border-blue-200',
    BONUS: 'bg-purple-100 text-purple-700 border-purple-200',
    OVERRIDE: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    CHARGEBACK: 'bg-red-100 text-red-700 border-red-200',
    ADJUSTMENT: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  policyStatus: {
    ACTIVE: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    LAPSED: 'bg-orange-100 text-orange-700 border-orange-200',
    CANCELLED: 'bg-red-100 text-red-700 border-red-200',
    PENDING_RENEWAL: 'bg-amber-100 text-amber-700 border-amber-200',
    TERMED: 'bg-slate-100 text-slate-500 border-slate-200',
  },
  missingStatus: {
    OPEN: 'bg-red-100 text-red-700 border-red-200',
    INVESTIGATING: 'bg-orange-100 text-orange-700 border-orange-200',
    DISPUTED_WITH_CARRIER: 'bg-amber-100 text-amber-700 border-amber-200',
    RESOLVED_PAID: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    RESOLVED_WAIVED: 'bg-slate-100 text-slate-500 border-slate-200',
    FALSE_POSITIVE: 'bg-slate-100 text-slate-500 border-slate-200',
  },
  parseStatus: {
    PENDING: 'bg-slate-100 text-slate-500 border-slate-200',
    PROCESSING: 'bg-blue-100 text-blue-700 border-blue-200 animate-pulse',
    NEEDS_REVIEW: 'bg-amber-100 text-amber-700 border-amber-200',
    CONFIRMED: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    FAILED: 'bg-red-100 text-red-700 border-red-200',
  },
};

/** Convert UPPER_SNAKE to Title Case */
function humanize(str: string): string {
  return str
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

interface StatusBadgeProps {
  status: string;
  variant: BadgeVariant;
  className?: string;
}

export function StatusBadge({ status, variant, className }: StatusBadgeProps) {
  const colors =
    COLOR_MAP[variant]?.[status] ??
    'bg-slate-100 text-slate-500 border-slate-200';

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        colors,
        className
      )}
    >
      {humanize(status)}
    </span>
  );
}
