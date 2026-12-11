import type { GameRecord } from './game';
import { bool, isObj, num, nums, parseJSON, str } from './sanitize';
import { MAX_ATTEMPTS } from './puzzle';
import { addDays, todayLocal } from './date';

const KEY = 'summit:v1';

export interface DailyStats {
  played: number;
  wins: number;
  currentStreak: number;
  maxStreak: number;
  lastWinDay: string | null;
  /** index 0..4 = won in N+1 guesses, index 5 = loss */
  distribution: number[];
  totalWinGuesses: number;
}

export interface EndlessStats {
  played: number;
  solved: number;
  currentRun: number;
  bestRun: number;
}

export interface SaveData {
  isPro: boolean;
  trialsUsed: number;
  /** Local day trialsUsed refers to — free Endless plays reset at the player's midnight. */
  trialDay: string;
  muted: boolean;
  showTimer: boolean;
  seenHowTo: boolean;
  stats: DailyStats;
  endless: EndlessStats;
  /** Daily + archive boards keyed by YYYY-MM-DD. */
  daily: Record<string, GameRecord>;
}

export const defaultSave = (): SaveData => ({
  isPro: false,
  trialsUsed: 0,
  trialDay: '',
  muted: false,
  showTimer: true,
  seenHowTo: false,
  stats: {
    played: 0, wins: 0, currentStreak: 0, maxStreak: 0, lastWinDay: null,
    distribution: Array(MAX_ATTEMPTS + 1).fill(0), totalWinGuesses: 0,
  },
  endless: { played: 0, solved: 0, currentRun: 0, bestRun: 0 },
  daily: {},
});

const cleanRecord = (r: unknown): GameRecord | null => {
  if (!isObj(r) || !Array.isArray(r.guesses) || !['playing', 'won', 'lost'].includes(r.status as string)) return null;
  const guesses = r.guesses.filter((g) => isObj(g) && Array.isArray(g.cols) && Array.isArray(g.marks) && typeof g.sum === 'number') as GameRecord['guesses'];
  const hinted = Array.isArray(r.hinted) ? r.hinted.filter((x): x is number => typeof x === 'number') : undefined;
  return { guesses, status: r.status as GameRecord['status'], startedAt: typeof r.startedAt === 'number' ? r.startedAt : null, elapsedMs: typeof r.elapsedMs === 'number' ? r.elapsedMs : null, hinted };
};

/** Reads saved data defensively: any wrong-typed field falls back to its default instead of crashing the app. */
export function loadSave(): SaveData {
  const d = defaultSave();
  let raw: unknown = null;
  try { raw = parseJSON(localStorage.getItem(KEY)); } catch { /* storage blocked */ }
  if (!isObj(raw)) return d;
  const st = isObj(raw.stats) ? raw.stats : {}, en = isObj(raw.endless) ? raw.endless : {}, dailyRaw = isObj(raw.daily) ? raw.daily : {};
  const daily: Record<string, GameRecord> = {};
  for (const [k, v] of Object.entries(dailyRaw)) { const c = cleanRecord(v); if (c && /^\d{4}-\d{2}-\d{2}$/.test(k)) daily[k] = c; }
  return {
    isPro: raw.isPro === true, trialsUsed: num(raw.trialsUsed), trialDay: str(raw.trialDay), muted: bool(raw.muted), showTimer: bool(raw.showTimer, true), seenHowTo: bool(raw.seenHowTo),
    stats: { played: num(st.played), wins: num(st.wins), currentStreak: num(st.currentStreak), maxStreak: num(st.maxStreak), lastWinDay: typeof st.lastWinDay === 'string' ? st.lastWinDay : null, distribution: nums(st.distribution, MAX_ATTEMPTS + 1), totalWinGuesses: num(st.totalWinGuesses) },
    endless: { played: num(en.played), solved: num(en.solved), currentRun: num(en.currentRun), bestRun: num(en.bestRun) },
    daily,
  };
}

export function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage full / private mode — game still works in-memory */
  }
}

/** Streak shown to the player: broken if last win was before yesterday. */
export function effectiveStreak(stats: DailyStats, today = todayLocal()): number {
  if (!stats.lastWinDay) return 0;
  return stats.lastWinDay >= addDays(today, -1) ? stats.currentStreak : 0; // today, yesterday, or (older saves keyed by UTC date) a day ahead
}

/** Record a finished *today's* daily into stats (archive games don't affect streaks). */
export function recordDailyResult(stats: DailyStats, day: string, rec: GameRecord): DailyStats {
  const next: DailyStats = { ...stats, distribution: stats.distribution.slice() };
  next.played += 1;
  if (rec.status === 'won') {
    const n = rec.guesses.length;
    next.wins += 1;
    next.totalWinGuesses += n;
    next.distribution[n - 1] += 1;
    next.currentStreak = stats.lastWinDay === addDays(day, -1) ? effectiveStreak(stats, day) + 1 : 1;
    next.maxStreak = Math.max(next.maxStreak, next.currentStreak);
    next.lastWinDay = day;
  } else {
    next.distribution[MAX_ATTEMPTS] += 1;
    next.currentStreak = 0;
  }
  return next;
}
