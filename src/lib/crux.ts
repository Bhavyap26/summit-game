import { seededRng } from './rng';
import { addDays, puzzleNumber, todayLocal } from './date';
import { siteUrl } from './share';
import { isObj, num, nums, parseJSON, str } from './sanitize';

export const START_MS = 45000, CAP_MS = 60000, PENALTY_MS = 4000, FAST_MS = 1000;
const BUCKETS = 8;

export type Kind = 'sum' | 'diff' | 'prod' | 'odd' | 'order' | 'boss';
export interface Stone { v: number; x: number; y: number; s: number; r: string }
export interface Pitch { kind: Kind; k: number; target: number; desc: string; big: string; sol: number[]; cols: number; rows: number; stones: Stone[]; pts: number; bonus: number }
export interface Result { score: number; pitches: number; bestFlow: number; mistakes: number; bosses: number; profile: number[] }
export interface CruxSave { runs: Record<string, Result>; streak: number; maxStreak: number; lastDay: string | null; endlessDay: string; endlessUsed: number; best: number }

const KEY = 'summit:crux:v2';
export const loadCrux = (): CruxSave => {
  const base: CruxSave = { runs: {}, streak: 0, maxStreak: 0, lastDay: null, endlessDay: '', endlessUsed: 0, best: 0 };
  let raw: unknown = null;
  try { raw = parseJSON(localStorage.getItem(KEY)); } catch { /* storage blocked */ }
  if (!isObj(raw)) return base;
  const runs: Record<string, Result> = {};
  if (isObj(raw.runs)) for (const [k, v] of Object.entries(raw.runs)) if (isObj(v) && /^\d{4}-\d{2}-\d{2}$/.test(k)) runs[k] = { score: num(v.score), pitches: num(v.pitches), bestFlow: Math.max(1, num(v.bestFlow, 1)), mistakes: num(v.mistakes), bosses: num(v.bosses), profile: nums(v.profile, BUCKETS) };
  return { runs, streak: num(raw.streak), maxStreak: num(raw.maxStreak), lastDay: typeof raw.lastDay === 'string' ? raw.lastDay : null, endlessDay: str(raw.endlessDay), endlessUsed: num(raw.endlessUsed), best: num(raw.best) };
};
export const persistCrux = (c: CruxSave) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* ignore */ } };
export const cruxStreak = (c: CruxSave, today = todayLocal()) => (c.lastDay && c.lastDay >= addDays(today, -1) ? c.streak : 0);

export interface Gear { id: string; name: string; desc: string }
export const GEAR: Gear[] = [
  { id: 'rope', name: 'Extra Rope', desc: '+8 seconds right now.' },
  { id: 'axe', name: 'Ice Axe', desc: 'Your next slip is free.' },
  { id: 'chalk', name: 'Chalk Bag', desc: 'Slips only halve your streak.' },
  { id: 'cramp', name: 'Crampons', desc: '+1 second on every clear.' },
  { id: 'lantern', name: 'Lantern', desc: '2 charges: light up the answer.' },
  { id: 'cairn', name: 'Cairn', desc: '+25% points for the run.' },
  { id: 'glass', name: 'Hourglass', desc: '1 charge: +7 seconds on demand.' },
];
export const gearName = (id: string) => GEAR.find((g) => g.id === id)?.name ?? id;
export function draftOptions(key: string, n: number): Gear[] {
  const rng = seededRng(`gear:${key}:${n}`);
  return GEAR.map((g) => [rng(), g] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
}

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53];
const SQUARES = [4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144];

/** Pitch i of a seed — identical for every player. Every pitch has exactly one answer. */
export function genPitch(seed: string, i: number): Pitch {
  const rng = seededRng(`crux2:${seed}:${i}`);
  const int = (a: number, b: number) => a + Math.floor(rng() * (b - a + 1));
  const shuffle = <T,>(a: T[]) => a.map((x) => [rng(), x] as const).sort((p, q) => p[0] - q[0]).map((x) => x[1]);
  const boss = i % 8 === 7;
  let kind: Kind = 'sum';
  if (boss) kind = 'boss';
  else if (i >= 3) { const r = rng(), t = i < 9 ? [.4, .6, .75, .9] : [.25, .45, .6, .8]; kind = r < t[0] ? 'sum' : r < t[1] ? 'diff' : r < t[2] ? 'prod' : r < t[3] ? 'odd' : 'order'; }

  let vals: number[] = [], sol: number[] = [], target = 0, k = 2, desc = '', big = '', pts = 20, bonus = 3000;
  const distinct = (n: number, lo: number, hi: number) => { const s = new Set<number>(); while (s.size < n) s.add(int(lo, hi)); return shuffle([...s]); };

  if (kind === 'sum' || kind === 'boss') {
    k = boss ? 4 : i < 6 ? 2 : i < 14 ? 3 : 4;
    const n = k === 2 ? 6 : k === 3 ? 8 : 9, max = boss ? 30 : Math.min(12 + i * 2, 45);
    const count = (v: number[], t: number) => { let c = 0; const rec = (s: number, l: number, sum: number) => { if (!l) { if (sum === t) c++; return; } for (let a = s; a <= v.length - l; a++) rec(a + 1, l - 1, sum + v[a]); }; rec(0, k, 0); return c; };
    for (let t = 0; t < 80; t++) {
      vals = Array.from({ length: n }, () => int(2, max));
      sol = shuffle(vals.map((_, j) => j)).slice(0, k);
      target = sol.reduce((a, j) => a + vals[j], 0);
      if (count(vals, target) === 1) break;
    }
    desc = `Pick ${k} stones that add to`; big = String(target); pts = boss ? 120 : 10 * k; bonus = boss ? 8000 : 3000;
  } else if (kind === 'diff' || kind === 'prod') {
    k = 2;
    const max = kind === 'diff' ? Math.min(15 + i * 2, 60) : Math.min(9 + Math.floor(i / 2), 15);
    const f = (a: number, b: number) => (kind === 'diff' ? Math.abs(a - b) : a * b);
    for (let t = 0; t < 80; t++) {
      vals = distinct(6, 2, max); sol = [0, 1];
      target = f(vals[0], vals[1]);
      let c = 0; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) if (f(vals[a], vals[b]) === target) c++;
      if (c === 1) break;
    }
    desc = kind === 'diff' ? 'Pick 2 stones that differ by' : 'Pick 2 stones that multiply to'; big = String(target); pts = 25; bonus = 3000;
  } else if (kind === 'odd') {
    k = 1; const n = 7;
    const rule = int(0, 4), m = int(3, 7);
    let fits: (v: number) => boolean, pool: number[];
    if (rule === 0) { fits = (v) => v % m === 0; big = `a multiple of ${m}`; pool = Array.from({ length: 12 }, (_, j) => (j + 1) * m); }
    else if (rule === 1) { fits = (v) => v % 2 === 0; big = 'even'; pool = Array.from({ length: 25 }, (_, j) => 2 * j + 2); }
    else if (rule === 2) { fits = (v) => SQUARES.includes(v); big = 'a perfect square'; pool = SQUARES; }
    else { fits = (v) => PRIMES.includes(v); big = 'prime'; pool = PRIMES; }
    let bad = int(4, 60);
    while (fits(bad)) bad = int(4, 60);
    const good = shuffle(pool).slice(0, n - 1);
    vals = shuffle([...good, bad]); sol = [vals.indexOf(bad)];
    desc = 'Tap the one stone that is NOT'; pts = 18; bonus = 2000;
  } else {
    k = 5; const dir = rng() < 0.5 ? 1 : -1;
    vals = distinct(5, 1, Math.min(20 + i * 2, 60));
    sol = vals.map((_, j) => j).sort((a, b) => dir * (vals[a] - vals[b]));
    desc = 'Tap them in order'; big = dir > 0 ? 'low → high' : 'high → low'; pts = 40; bonus = 4000;
  }

  const n = vals.length, cols = 3, rows = Math.ceil(n / 3);
  const cells = shuffle(Array.from({ length: cols * rows }, (_, c) => c));
  const blob = () => { const p = () => int(44, 56); const a = p(), b = p(), c = p(), d = p(); return `${a}% ${100 - a}% ${b}% ${100 - b}% / ${c}% ${d}% ${100 - d}% ${100 - c}%`; };
  const stones = vals.map((v, j) => ({ v, x: ((cells[j] % cols) + 0.5 + (rng() - 0.5) * 0.22) / cols, y: (Math.floor(cells[j] / cols) + 0.5 + (rng() - 0.5) * 0.22) / rows, s: 0.62 + rng() * 0.16, r: blob() }));
  return { kind, k, target, desc, big, sol, cols, rows, stones, pts, bonus };
}

export function checkPitch(p: Pitch, sel: number[]): 'wait' | 'ok' | 'bad' {
  const v = (i: number) => p.stones[i].v;
  switch (p.kind) {
    case 'sum': case 'boss': return sel.length < p.k ? 'wait' : sel.reduce((a, i) => a + v(i), 0) === p.target ? 'ok' : 'bad';
    case 'diff': return sel.length < 2 ? 'wait' : Math.abs(v(sel[0]) - v(sel[1])) === p.target ? 'ok' : 'bad';
    case 'prod': return sel.length < 2 ? 'wait' : v(sel[0]) * v(sel[1]) === p.target ? 'ok' : 'bad';
    case 'odd': return sel[0] === p.sol[0] ? 'ok' : 'bad';
    case 'order': { const j = sel.length - 1; return sel[j] !== p.sol[j] ? 'bad' : sel.length === p.k ? 'ok' : 'wait'; }
  }
}

export const flowOf = (streak: number) => Math.min(5, 1 + Math.floor(streak / 3));
export function makeProfile(events: { t: number; p: number }[], duration: number): number[] {
  const b = Array(BUCKETS).fill(0);
  for (const e of events) b[Math.min(BUCKETS - 1, Math.floor((e.t / Math.max(1, duration)) * BUCKETS))] += e.p;
  return b;
}
const BARS = '▁▂▃▄▅▆▇█';
export const profileText = (p: number[]) => { const m = Math.max(1, ...p); return p.map((v) => BARS[Math.min(7, Math.round((v / m) * 7))]).join(''); };
export const fmtM = (n: number) => n.toLocaleString('en-US');

export const MEDALS = [{ name: 'Bronze', at: 300, e: '🥉' }, { name: 'Silver', at: 800, e: '🥈' }, { name: 'Gold', at: 1500, e: '🥇' }, { name: 'Summit', at: 2500, e: '🏔️' }];
export function medalOf(score: number) {
  const idx = MEDALS.reduce((r, m, i) => (score >= m.at ? i : r), -1);
  return { medal: idx >= 0 ? MEDALS[idx] : null, next: MEDALS[idx + 1] ?? null };
}
export function cruxShare(r: Result, day: string | null): string {
  const m = medalOf(r.score).medal;
  return `CRUX ${day ? `#${puzzleNumber(day)}` : '∞'} ${m ? m.e : '⛰️'} ${fmtM(r.score)} m | ${r.pitches} pitches | Flow ×${r.bestFlow}\n${profileText(r.profile)}\n\n${siteUrl()}?mode=blitz`;
}
