export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const nf = new Intl.NumberFormat('en-US');
export const num = (n: number | null | undefined) => nf.format(Math.round(n ?? 0));

export const serial = (n: number, year: number) => `No. ${String(n).padStart(5, '0')}-${year}`;

export function shortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/** Percent rank (0..1, higher is better) -> "Top N%". */
export function topPercent(p: number, cohort: number): string {
  if (cohort < 2) return 'First on the manifest';
  // Small cohorts: an exact position is more honest than a percentage.
  if (cohort < 20) return `#${Math.round((1 - p) * (cohort - 1)) + 1} of ${num(cohort)} shippers`;
  const top = Math.max(1, Math.round((1 - p) * 100));
  return `Top ${top}% of ${num(cohort)} shippers`;
}

export function hourLabel(h: number | null): string {
  if (h === null) return '—';
  const suffix = h < 12 ? 'AM' : 'PM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr} ${suffix} UTC`;
}

export function shiftName(h: number | null): string {
  if (h === null) return 'Unknown shift';
  if (h >= 22 || h < 5) return 'Night shift';
  if (h < 9) return 'Dawn watch';
  if (h < 13) return 'Morning shift';
  if (h < 18) return 'Afternoon shift';
  return 'Evening shift';
}
