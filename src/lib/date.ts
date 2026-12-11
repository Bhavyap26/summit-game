/** Day #1 of SUMMIT. Puzzle numbers count from here. */
export const LAUNCH_DATE = '2026-01-01';
const DAY_MS = 86_400_000;

/**
 * The player's OWN calendar date (YYYY-MM-DD) in their device's time zone. The daily puzzle, weekday twist, streaks and
 * free plays all turn over at the player's local midnight. The same date string always yields the same puzzle worldwide.
 */
export function todayLocal(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Milliseconds until the player's next local midnight (correct on 23h/25h daylight-saving days). */
export function msUntilNextDay(now = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();
}

export function parseDay(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}

export function addDays(day: string, delta: number): string {
  return new Date(parseDay(day) + delta * DAY_MS).toISOString().slice(0, 10);
}

export function isValidDay(day: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(parseDay(day)) && addDays(day, 0) === day;
}

/** Puzzle number shown in share cards (#1 = launch day). */
export function puzzleNumber(day: string): number {
  return Math.round((parseDay(day) - parseDay(LAUNCH_DATE)) / DAY_MS) + 1;
}

/** All past daily puzzles (newest first), excluding today. */
export function archiveDays(today = todayLocal()): string[] {
  const out: string[] = [];
  for (let d = addDays(today, -1); d >= LAUNCH_DATE; d = addDays(d, -1)) out.push(d);
  return out;
}

export function msUntilNextUTCDay(now = Date.now()): number {
  return DAY_MS - (now % DAY_MS);
}

export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [h, m, sec].map((n) => String(n).padStart(2, '0')).join(':');
}

export function formatDayLabel(day: string): string {
  return new Date(parseDay(day)).toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
  });
}
