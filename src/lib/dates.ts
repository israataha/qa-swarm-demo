/** Local calendar date as YYYY-MM-DD. */
export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

/** Index matches Date#getDay(): 0 = Sunday. */
export const WEEKDAYS = [
  { short: 'S', abbr: 'Sun', long: 'Sunday' },
  { short: 'M', abbr: 'Mon', long: 'Monday' },
  { short: 'T', abbr: 'Tue', long: 'Tuesday' },
  { short: 'W', abbr: 'Wed', long: 'Wednesday' },
  { short: 'T', abbr: 'Thu', long: 'Thursday' },
  { short: 'F', abbr: 'Fri', long: 'Friday' },
  { short: 'S', abbr: 'Sat', long: 'Saturday' },
] as const;

export const ALL_DAYS = '0123456';

export function describeDays(days: string): string {
  if (days.length === 7) return 'Every day';
  return [...days]
    .sort()
    .map((d) => WEEKDAYS[Number(d)].abbr)
    .join(', ');
}
