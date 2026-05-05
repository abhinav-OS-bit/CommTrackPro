import { format, parseISO, isWithinInterval, addDays } from 'date-fns';

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'MMM d, yyyy');
}

export function formatPeriod(period: string): string {
  // "2024-03" → "March 2024"
  const [year, month] = period.split('-');
  return format(new Date(parseInt(year), parseInt(month) - 1), 'MMMM yyyy');
}

export function getCurrentPeriod(): string {
  return format(new Date(), 'yyyy-MM');
}

export function isRenewingWithin(
  renewalDate: Date | string | null,
  days: number
): boolean {
  if (!renewalDate) return false;
  const d = typeof renewalDate === 'string' ? parseISO(renewalDate) : renewalDate;
  const today = new Date();
  return isWithinInterval(d, { start: today, end: addDays(today, days) });
}
