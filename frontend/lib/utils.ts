import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { getWorkspacePrefs } from './workspace-prefs';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number, currency?: string): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency ?? getWorkspacePrefs().currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCompactNumber(value: number): string {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatDate(
  iso: string | Date,
  options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: '2-digit' },
  timezone?: string,
): string {
  const tz = timezone ?? getWorkspacePrefs().timezone;
  return new Intl.DateTimeFormat('en-US', { ...options, timeZone: tz }).format(
    typeof iso === 'string' ? new Date(iso) : iso,
  );
}
