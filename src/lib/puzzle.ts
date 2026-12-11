import { seededRng } from './rng';

export type Difficulty = 'chill' | 'classic' | 'expert';

export interface DifficultyInfo { id: Difficulty; label: string; size: number; maxValue: number; speedBonusSec: number }

export const DIFFICULTIES: Record<Difficulty, DifficultyInfo> = {
  chill: { id: 'chill', label: 'Chill', size: 4, maxValue: 20, speedBonusSec: 30 },
  classic: { id: 'classic', label: 'Classic', size: 5, maxValue: 40, speedBonusSec: 60 },
  expert: { id: 'expert', label: 'Expert', size: 6, maxValue: 60, speedBonusSec: 90 },
};

export const MAX_ATTEMPTS = 5;

export interface Puzzle {
  seed: string; difficulty: Difficulty; size: number; grid: number[][];
  /** solution[row] = column index. Exactly one permutation hits the target. */
  solution: number[]; target: number; lo: number; hi: number;
}
export interface Opts { min?: number; max?: number }

const permCache = new Map<number, number[][]>();
export function permutations(n: number): number[][] {
  const cached = permCache.get(n);
  if (cached) return cached;
  const out: number[][] = [];
  const arr = Array.from({ length: n }, (_, i) => i);
  const rec = (k: number) => {
    if (k === n) { out.push(arr.slice()); return; }
    for (let i = k; i < n; i++) { [arr[k], arr[i]] = [arr[i], arr[k]]; rec(k + 1); [arr[k], arr[i]] = [arr[i], arr[k]]; }
  };
  rec(0);
  permCache.set(n, out);
  return out;
}

export const sumOf = (grid: number[][], cols: number[]) => cols.reduce((acc, c, r) => acc + grid[r][c], 0);

/** Deterministic board whose target is hit by EXACTLY ONE row/column permutation. */
export function generatePuzzle(seed: string, difficulty: Difficulty, opts: Opts = {}): Puzzle {
  const { size, maxValue } = DIFFICULTIES[difficulty];
  const lo = opts.min ?? 1, hi = opts.max ?? maxValue;
  const rng = seededRng(`summit:${difficulty}:${lo}:${hi}:${seed}`);
  const int = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
  const perms = permutations(size);
  let fallback: Puzzle | null = null;
  for (let attempt = 0; attempt < 2000; attempt++) {
    const grid = Array.from({ length: size }, () => Array.from({ length: size }, () => int(lo, hi)));
    const counts = new Map<number, number>();
    let min = Infinity, max = -Infinity;
    const sums = perms.map((p) => { const s = sumOf(grid, p); counts.set(s, (counts.get(s) ?? 0) + 1); if (s < min) min = s; if (s > max) max = s; return s; });
    const span = max - min, good: number[] = [], any: number[] = [];
    sums.forEach((s, i) => {
      if (counts.get(s) !== 1) return;
      any.push(i);
      if (s > min + span * 0.15 && s < max - span * 0.15 && !perms[i].every((c, r) => grid[r][c] === Math.max(...grid[r]))) good.push(i);
    });
    const mk = (idx: number): Puzzle => ({ seed, difficulty, size, grid, solution: perms[idx].slice(), target: sums[idx], lo, hi });
    if (good.length) return mk(good[Math.floor(rng() * good.length)]);
    if (!fallback && any.length) fallback = mk(any[Math.floor(rng() * any.length)]);
  }
  if (fallback) return fallback;
  throw new Error('Puzzle generation failed');
}

export const dailySeed = (day: string) => `daily-${day}`;

export interface Twist { name: string; difficulty: Difficulty; min?: number; max?: number }
/** Index = weekday of the calendar date (0 = Sunday), so it matches the player's own day. A different board every day of the week. */
export const TWISTS: Twist[] = [
  { name: 'Sunday Sprint', difficulty: 'chill', max: 9 },
  { name: 'Classic Monday', difficulty: 'chill' },
  { name: 'Frosty Tuesday', difficulty: 'chill', min: -9, max: 20 },
  { name: 'Wide Wednesday', difficulty: 'classic' },
  { name: 'Classic Thursday', difficulty: 'chill' },
  { name: 'Frozen Friday', difficulty: 'classic', min: -15, max: 40 },
  { name: 'Summit Saturday', difficulty: 'expert' },
];
export const twistFor = (day: string) => TWISTS[new Date(`${day}T00:00:00Z`).getUTCDay()] // weekday of a calendar DATE string: independent of any time zone;
export const dailyPuzzle = (day: string) => { const t = twistFor(day); return generatePuzzle(dailySeed(day), t.difficulty, { min: t.min, max: t.max }); };
