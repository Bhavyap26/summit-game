import type { GameRecord } from './game';
import { DIFFICULTIES, MAX_ATTEMPTS, type Puzzle } from './puzzle';
import { puzzleNumber } from './date';

export function siteUrl(): string {
  return `${location.origin}${location.pathname}`;
}

export function challengeUrl(p: Puzzle): string {
  const u = new URL(siteUrl());
  u.searchParams.set('seed', p.seed);
  if (p.difficulty !== 'chill') u.searchParams.set('d', p.difficulty);
  if (p.lo !== 1 || p.hi !== DIFFICULTIES[p.difficulty].maxValue) { u.searchParams.set('min', String(p.lo)); u.searchParams.set('max', String(p.hi)); }
  return u.toString();
}

export interface ShareContext {
  kind: 'daily' | 'endless' | 'challenge';
  day?: string;
  streak?: number;
  speedBonus?: boolean;
}

/** Spoiler-free summary: only per-row hit/miss + higher/lower arrows. */
export function buildShareText(puzzle: Puzzle, rec: GameRecord, ctx: ShareContext): string {
  const score = rec.status === 'won' ? `${rec.guesses.length}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;
  const time = rec.elapsedMs != null ? `${(rec.elapsedMs / 1000).toFixed(1)}s` : '';
  const diff = DIFFICULTIES[puzzle.difficulty];
  const title =
    ctx.kind === 'daily' && ctx.day
      ? `SUMMIT #${puzzleNumber(ctx.day)}${puzzle.size === 4 ? '' : ` ${puzzle.size}x${puzzle.size}`}`
      : `SUMMIT ${ctx.kind === 'challenge' ? 'Challenge' : '∞'} ${diff.label} ${diff.size}x${diff.size}`;
  const parts = [`${title} 🎯 ${score}`];
  if (ctx.kind === 'daily' && ctx.streak !== undefined) parts.push(`Streak: ${ctx.streak}🔥`);
  if (time) parts.push(`${time}${ctx.speedBonus ? '⚡' : ''}`);

  const rows = rec.guesses.map((g) => {
    const tiles = g.marks.map((m) => (m ? '🟩' : '⬜')).join('');
    const hint = g.sum === puzzle.target ? '🎯' : g.sum < puzzle.target ? '⬆️' : '⬇️';
    return `${tiles} ${hint}`;
  });
  const link = ctx.kind === 'daily' ? siteUrl() : challengeUrl(puzzle);
  return [parts.join(' | '), '', ...rows, '', link].join('\n');
}

export type ShareOutcome = 'shared' | 'copied' | 'failed';

/** Web Share API on mobile, clipboard everywhere else. */
export async function shareText(text: string, preferNative = true): Promise<ShareOutcome> {
  const isTouch = matchMedia('(pointer: coarse)').matches;
  if (preferNative && isTouch && navigator.share) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'failed';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    // Legacy fallback (iframes on some portals block the async clipboard).
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok ? 'copied' : 'failed';
  }
}
