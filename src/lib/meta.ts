export interface Rank { name: string; xp: number; perk: string }
export const RANKS: Rank[] = [
  { name: 'Trailhead', xp: 0, perk: 'Welcome to the mountain' },
  { name: 'Hiker', xp: 150, perk: 'Skin: Glacier' },
  { name: 'Scrambler', xp: 400, perk: 'Crux starts with an Ice Axe' },
  { name: 'Climber', xp: 800, perk: 'Skin: Alpenglow' },
  { name: 'Alpinist', xp: 1400, perk: 'Crux starts with a Lantern' },
  { name: 'Guide', xp: 2200, perk: 'Skin: Moss' },
  { name: 'Sherpa', xp: 3200, perk: 'Crux starts with Crampons' },
  { name: 'Summiteer', xp: 4500, perk: 'Skin: Obsidian' },
  { name: 'Legend', xp: 6500, perk: 'Crux starts with a Cairn' },
];
export const rankOf = (xp: number) => RANKS.reduce((r, k, i) => (xp >= k.xp ? i : r), 0);

export const SKINS = [
  { id: 'field', name: 'Field Guide', rank: 0, legend: false }, { id: 'glacier', name: 'Glacier', rank: 1, legend: false }, { id: 'alpenglow', name: 'Alpenglow', rank: 3, legend: false },
  { id: 'moss', name: 'Moss', rank: 5, legend: false }, { id: 'obsidian', name: 'Obsidian', rank: 7, legend: false }, { id: 'aurora', name: 'Aurora', rank: 0, legend: true },
];

/** Summit Draw: one free roll per completed daily climb. Odds are public. Cosmetic + currency rewards only; rolls cannot be bought. */
export const PITY = 50;
export const DRAW_ODDS = [
  { tier: 'common', p: 0.70, label: '+1 piton' }, { tier: 'uncommon', p: 0.22, label: '+3 pitons' },
  { tier: 'rare', p: 0.06, label: '+150 XP' }, { tier: 'legendary', p: 0.02, label: 'Aurora skin' },
] as const;
export interface Draw { tier: 'common' | 'uncommon' | 'rare' | 'legendary'; title: string; detail: string; fresh: boolean }
export const secureRand = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296; };

/** Gear every Crux run starts with, by rank. */
export const startGear = (rank: number): Record<string, number> => ({
  axe: rank >= 2 ? 1 : 0, lantern: rank >= 4 ? 1 : 0, cramp: rank >= 6 ? 1 : 0, cairn: rank >= 8 ? 1 : 0,
});

export interface Badge { id: string; name: string; desc: string }
export const BADGES: Badge[] = [
  { id: 'first', name: 'First Steps', desc: 'Solve your first Grid.' },
  { id: 'sharp', name: 'Sharp Eye', desc: 'Solve a Grid in 2 guesses or fewer.' },
  { id: 'fast', name: 'Lightning', desc: 'Solve a Grid in under 15 seconds.' },
  { id: 'wall', name: 'Big Wall', desc: 'Solve a 5×5 or 6×6 Grid.' },
  { id: 's3', name: 'Three-Day Trek', desc: '3-day Grid streak.' },
  { id: 's7', name: 'Week on the Wall', desc: '7-day Grid streak.' },
  { id: 'k1', name: 'Thousand Metres', desc: 'Climb 1,000 m in one Crux run.' },
  { id: 'k2', name: 'High Camp', desc: 'Climb 2,500 m in one Crux run.' },
  { id: 'zone', name: 'In the Zone', desc: 'Reach flow ×5.' },
  { id: 'boss', name: 'Summit Push', desc: 'Clear a boss pitch.' },
  { id: 'clean', name: 'Flawless Run', desc: '10+ pitches with zero slips.' },
  { id: 'double', name: 'Double Day', desc: 'Finish both daily climbs on the same day.' },
];

export interface MetaSave {
  xp: number; pitons: number; skin: string; aurora: boolean; draws: { n: number; since: number }; badges: Record<string, string>;
  dailyDone: { grid: string; crux: string };
  stats: { gridWins: number; gridPlayed: number; cruxRuns: number; cruxBest: number; bosses: number };
}
import { isObj, num, parseJSON, str } from './sanitize';
const KEY = 'summit:meta:v1';
export const defaultMeta = (): MetaSave => ({ xp: 0, pitons: 2, skin: 'field', aurora: false, draws: { n: 0, since: 0 }, badges: {}, dailyDone: { grid: '', crux: '' }, stats: { gridWins: 0, gridPlayed: 0, cruxRuns: 0, cruxBest: 0, bosses: 0 } });
export const loadMeta = (): MetaSave => {
  const d = defaultMeta();
  let raw: unknown = null;
  try { raw = parseJSON(localStorage.getItem(KEY)); } catch { /* storage blocked */ }
  if (!isObj(raw)) return d;
  const dr = isObj(raw.draws) ? raw.draws : {}, dd = isObj(raw.dailyDone) ? raw.dailyDone : {}, st = isObj(raw.stats) ? raw.stats : {}, bg = isObj(raw.badges) ? raw.badges : {};
  const badges: Record<string, string> = {};
  for (const b of BADGES) if (typeof bg[b.id] === 'string') badges[b.id] = bg[b.id] as string;
  const aurora = raw.aurora === true, skin = SKINS.find((s) => s.id === raw.skin && (!s.legend || aurora))?.id ?? 'field';
  return {
    xp: Math.max(0, num(raw.xp)), pitons: Math.max(0, num(raw.pitons, d.pitons)), skin, aurora, draws: { n: num(dr.n), since: num(dr.since) }, badges,
    dailyDone: { grid: str(dd.grid), crux: str(dd.crux) },
    stats: { gridWins: num(st.gridWins), gridPlayed: num(st.gridPlayed), cruxRuns: num(st.cruxRuns), cruxBest: num(st.cruxBest), bosses: num(st.bosses) },
  };
};
export const persistMeta = (m: MetaSave) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ignore */ } };

export type GameEvent =
  | { kind: 'grid'; won: boolean; attempts: number; ms: number; size: number; daily: boolean; stars: number; streak: number }
  | { kind: 'crux'; score: number; pitches: number; bestFlow: number; mistakes: number; bosses: number; daily: boolean; streak: number };

export interface Gain { xp: number; pitons: number; badges: Badge[]; rankUp: number | null; bonus: string | null; draw: Draw | null }

export function applyEvent(m: MetaSave, ev: GameEvent, today: string, rand: () => number = secureRand): { meta: MetaSave; gain: Gain } {
  const meta: MetaSave = { ...m, draws: { ...m.draws }, badges: { ...m.badges }, dailyDone: { ...m.dailyDone }, stats: { ...m.stats } };
  let xp = 0, pitons = 0, bonus: string | null = null;
  const got: string[] = [];
  const award = (id: string) => { if (!meta.badges[id]) { meta.badges[id] = today; got.push(id); } };

  if (ev.kind === 'grid') {
    meta.stats.gridPlayed++;
    if (ev.won) {
      meta.stats.gridWins++;
      xp += 40 + (5 - ev.attempts) * 15 + ev.stars * 10 + (ev.ms < 30000 ? 15 : 0);
      pitons += ev.daily ? (ev.stars === 3 ? 3 : 2) : 1;
      award('first');
      if (ev.attempts <= 2) award('sharp');
      if (ev.ms < 15000) award('fast');
      if (ev.size >= 5) award('wall');
      if (ev.daily && ev.streak >= 3) award('s3');
      if (ev.daily && ev.streak >= 7) award('s7');
    } else xp += 10;
    if (ev.daily) { xp += 30; meta.dailyDone.grid = today; }
  } else {
    meta.stats.cruxRuns++; meta.stats.bosses += ev.bosses; meta.stats.cruxBest = Math.max(meta.stats.cruxBest, ev.score);
    xp += Math.round(ev.score / 8) + ev.pitches * 2;
    pitons += Math.max(ev.pitches >= 5 ? 1 : 0, Math.floor(ev.score / 500)) + (ev.daily ? 1 : 0);
    if (ev.score >= 1000) award('k1');
    if (ev.score >= 2500) award('k2');
    if (ev.bestFlow >= 5) award('zone');
    if (ev.bosses > 0) award('boss');
    if (ev.mistakes === 0 && ev.pitches >= 10) award('clean');
    if (ev.daily) { xp += 30; meta.dailyDone.crux = today; }
  }
  if (meta.dailyDone.grid === today && meta.dailyDone.crux === today && (ev as { daily: boolean }).daily) { xp += 50; pitons += 2; bonus = 'Both daily climbs done: +50 XP, +2 pitons'; award('double'); }
  let draw: Draw | null = null;
  if ((ev as { daily: boolean }).daily) {
    meta.draws.n++; meta.draws.since++;
    let tier: Draw['tier'] = 'common';
    if (meta.draws.since >= PITY) tier = 'legendary';
    else { let r = rand(); for (const o of DRAW_ODDS) { if (r < o.p) { tier = o.tier; break; } r -= o.p; } }
    if (tier === 'legendary') {
      meta.draws.since = 0;
      if (meta.aurora) { xp += 500; draw = { tier, title: 'Aurora Shard', detail: 'You already own Aurora, so it turned into +500 XP.', fresh: false }; }
      else { meta.aurora = true; draw = { tier, title: 'AURORA', detail: 'Legendary animated skin unlocked. Equip it in Basecamp.', fresh: true }; }
    } else if (tier === 'rare') { xp += 150; draw = { tier, title: '+150 XP', detail: 'A rare find.', fresh: false }; }
    else if (tier === 'uncommon') { pitons += 3; draw = { tier, title: '+3 Pitons', detail: 'Nice haul.', fresh: false }; }
    else { pitons += 1; draw = { tier, title: '+1 Piton', detail: 'Every draw counts toward the guaranteed Aurora.', fresh: false }; }
  }
  const before = rankOf(m.xp);
  meta.xp += xp; meta.pitons += pitons;
  const after = rankOf(meta.xp);
  return { meta, gain: { xp, pitons, badges: BADGES.filter((b) => got.includes(b.id)), rankUp: after > before ? after : null, bonus, draw } };
}
