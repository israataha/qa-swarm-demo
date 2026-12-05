import { addDays, dateKey } from '@/lib/dates';

export function isScheduled(days: string, d: Date): boolean {
  return days.includes(String(d.getDay()));
}

/**
 * Consecutive scheduled days completed, counting back from today.
 * An unfinished today does not break the streak until the day is over.
 */
export function currentStreak(days: string, done: Set<string>, today: Date = new Date()): number {
  let streak = 0;
  for (let i = 0; i < 366; i++) {
    const d = addDays(today, -i);
    if (!isScheduled(days, d)) continue;
    if (done.has(dateKey(d))) streak++;
    else if (i === 0) continue;
    else break;
  }
  return streak;
}

/** Longest run of consecutive scheduled days completed, ever. */
export function bestStreak(days: string, done: Set<string>, today: Date = new Date()): number {
  if (done.size === 0) return 0;
  const earliest = [...done].sort()[0];
  const todayKey = dateKey(today);
  let best = 0;
  let run = 0;
  for (let d = new Date(`${earliest}T12:00:00`); dateKey(d) <= todayKey; d = addDays(d, 1)) {
    if (!isScheduled(days, d)) continue;
    if (done.has(dateKey(d))) {
      run++;
      best = Math.max(best, run);
    } else if (dateKey(d) !== todayKey) {
      run = 0;
    }
  }
  return best;
}

export type WeekSummary = { scheduled: number; completed: number };

/** Scheduled vs completed check-ins over the last 7 days, including today. */
export function weekSummary(days: string, done: Set<string>, today: Date = new Date()): WeekSummary {
  let scheduled = 0;
  let completed = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, -i);
    if (!isScheduled(days, d)) continue;
    scheduled++;
    if (done.has(dateKey(d))) completed++;
  }
  return { scheduled, completed };
}
