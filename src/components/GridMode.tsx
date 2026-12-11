import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from './Modal';
import { AdSlot } from './AdSlot';
import { Confetti } from './Confetti';
import { Icon, Survey } from './Icons';
import { GridResult } from './GridResult';
import { sfx } from '../lib/audio';
import { FREE_TRIAL_PLAYS } from '../config/monetization';
import { archiveDays, formatDayLabel, puzzleNumber, todayLocal } from '../lib/date';
import { useToday } from '../lib/today';
import { applyGuess, deriveKnowledge, emptyRecord, initialSelection, isComplete, starsOf, toggleTile, type GameRecord } from '../lib/game';
import type { GameEvent } from '../lib/meta';
import { track } from '../lib/telemetry';
import { DIFFICULTIES, MAX_ATTEMPTS, dailyPuzzle, generatePuzzle, twistFor, type Difficulty, type Puzzle } from '../lib/puzzle';
import { randomSeed } from '../lib/rng';
import { effectiveStreak, recordDailyResult, type SaveData } from '../lib/storage';

type Kind = 'daily' | 'archive' | 'endless' | 'challenge';
interface Session { kind: Kind; day?: string; puzzle: Puzzle }
interface Props {
  save: SaveData; setSave: (f: (s: SaveData) => SaveData) => void; pro: boolean;
  openPro: (reason: string) => void; challenge: { seed: string; d: Difficulty; min?: number; max?: number } | null;
  pitons: number; pity: number; spend: () => boolean; onEvent: (e: GameEvent) => void;
}

/** A hand-edited URL must never be able to crash the app: fall back to the default board for that seed. */
const safePuzzle = (c: { seed: string; d: Difficulty; min?: number; max?: number }) => { try { return generatePuzzle(c.seed, c.d, { min: c.min, max: c.max }); } catch { return generatePuzzle(c.seed, c.d); } };
const dailySession = (day: string): Session => ({ kind: 'daily', day, puzzle: dailyPuzzle(day) });

export function GridMode({ save, setSave, pro, openPro, challenge, pitons, pity, spend, onEvent }: Props) {
  const today = useToday(); // updates at the player's local midnight
  const [session, setSession] = useState<Session>(() =>
    challenge ? { kind: 'challenge', puzzle: safePuzzle(challenge) } : dailySession(todayLocal()));
  const { puzzle } = session;
  const recFor = (s: Session) => (s.day ? save.daily[s.day] ?? emptyRecord() : emptyRecord());
  const [rec, setRec] = useState<GameRecord>(() => recFor(session));
  const knowledge = useMemo(() => deriveKnowledge(puzzle, rec.guesses, rec.hinted), [puzzle, rec.guesses, rec.hinted]);
  const [sel, setSel] = useState<(number | null)[]>(() => initialSelection(knowledge));
  const [cursor, setCursor] = useState<[number, number] | null>(null);
  const [shake, setShake] = useState(0);
  const [resultOpen, setResultOpen] = useState(rec.status !== 'playing');
  const [menuOpen, setMenuOpen] = useState(false);
  const [confetti, setConfetti] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const savedRef = useRef(save); savedRef.current = save;

  const playing = rec.status === 'playing';
  useEffect(() => {
    if (!playing || !rec.startedAt) { setElapsed(rec.elapsedMs ?? 0); return; }
    const t = setInterval(() => setElapsed(Date.now() - rec.startedAt!), 200);
    return () => clearInterval(t);
  }, [playing, rec.startedAt, rec.elapsedMs]);

  const start = useCallback((s: Session, keepMenu = false) => {
    const r = s.day ? savedRef.current.daily[s.day] ?? emptyRecord() : emptyRecord();
    setSession(s); setRec(r); setSel(initialSelection(deriveKnowledge(s.puzzle, r.guesses, r.hinted)));
    setResultOpen(r.status !== 'playing'); if (!keepMenu) setMenuOpen(false); setCursor(null); setElapsed(r.elapsedMs ?? 0);
  }, []);

  const usedToday = save.trialDay === today ? save.trialsUsed : 0;
  // Midnight passes while the game is open: move a finished/untouched daily to the new day. A half-played puzzle is never taken away.
  useEffect(() => {
    if (session.kind === 'daily' && session.day !== today && (rec.status !== 'playing' || rec.guesses.length === 0)) start(dailySession(today), true); // keepMenu: don't close a menu the player has open
  }, [today]); // eslint-disable-line react-hooks/exhaustive-deps

  const startEndless = (d: Difficulty) => {
    if (!pro) {
      if (d !== 'chill') return openPro(`${DIFFICULTIES[d].label} ${DIFFICULTIES[d].size}x${DIFFICULTIES[d].size} grids are Pro-only.`);
      if (usedToday >= FREE_TRIAL_PLAYS) return openPro(`You've used your ${FREE_TRIAL_PLAYS} free Endless plays today. They refill at midnight.`);
      setSave((s) => ({ ...s, trialDay: today, trialsUsed: usedToday + 1 }));
    }
    const seed = randomSeed();
    start({ kind: 'endless', puzzle: generatePuzzle(seed, d) });
  };
  const startArchive = (day: string) => (pro ? start({ kind: 'archive', day, puzzle: dailyPuzzle(day) }) : openPro('The full Daily Archive is Pro-only.'));

  const select = (r: number, c: number) => {
    if (!playing) return;
    const next = toggleTile(sel, knowledge, r, c);
    if (!next) return sfx.tick();
    if (next[r] === null) sfx.tick(); else sfx.click(r * 2);
    setSel(next);
    if (!rec.startedAt) { setRec((x) => ({ ...x, startedAt: Date.now() })); track('start', { m: 'grid', k: session.kind }); }
  };

  const submit = () => {
    if (!playing) return;
    if (!isComplete(sel)) { sfx.error(); setShake((n) => n + 1); return; }
    const next = applyGuess(puzzle, rec, sel);
    const g = next.guesses[next.guesses.length - 1];
    const finished = next.status !== 'playing';
    setRec(next);
    setSel(initialSelection(deriveKnowledge(puzzle, next.guesses, next.hinted)));
    const newLocks = g.marks.filter((m, r) => m && knowledge.lockedCol[r] === null).length;
    if (next.status === 'won') { sfx.win(); setConfetti((n) => n + 1); }
    else {
      sfx.thud(); setShake((n) => n + 1);
      if (next.status === 'lost') setTimeout(sfx.lose, 350);
      else for (let i = 0; i < newLocks; i++) setTimeout(() => sfx.lock(i), 250 + i * 110);
    }
    setSave((s) => {
      const out = { ...s };
      if (session.day) out.daily = { ...s.daily, [session.day]: next };
      if (finished && session.kind === 'daily') out.stats = recordDailyResult(s.stats, session.day!, next);
      if (finished && session.kind === 'endless') {
        const e = s.endless, ok = next.status === 'won', run = ok ? e.currentRun + 1 : 0;
        out.endless = { played: e.played + 1, solved: e.solved + (ok ? 1 : 0), currentRun: run, bestRun: Math.max(e.bestRun, run) };
      }
      return out;
    });
    if (finished) {
      setTimeout(() => setResultOpen(true), next.status === 'won' ? 1100 : 800);
      track('complete', { m: 'grid', k: session.kind, w: next.status === 'won' ? 1 : 0 });
      const daily = session.kind === 'daily';
      const streak = daily ? recordDailyResult(save.stats, session.day!, next).currentStreak : 0;
      onEvent({ kind: 'grid', won: next.status === 'won', attempts: next.guesses.length, ms: next.elapsedMs ?? 0, size: puzzle.size, daily, stars: starsOf(next), streak });
    }
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (document.querySelector('[role=dialog]') || e.metaKey || e.ctrlKey) return;
      const n = puzzle.size, [r, c] = cursor ?? [0, 0];
      const mv = (dr: number, dc: number) => { e.preventDefault(); setCursor(cursor ? [(r + dr + n) % n, (c + dc + n) % n] : [0, 0]); };
      if (e.key === 'ArrowUp') mv(-1, 0); else if (e.key === 'ArrowDown') mv(1, 0);
      else if (e.key === 'ArrowLeft') mv(0, -1); else if (e.key === 'ArrowRight') mv(0, 1);
      else if (e.key === ' ') { e.preventDefault(); if (cursor) select(r, c); else setCursor([0, 0]); }
      else if (e.key === 'Enter') { e.preventDefault(); if (isComplete(sel)) submit(); else if (cursor) select(r, c); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { if (cursor && sel[r] !== null && knowledge.lockedCol[r] === null) select(r, sel[r]!); }
      else if (/^[1-6]$/.test(e.key) && +e.key <= n) { setCursor([r, +e.key - 1]); select(r, +e.key - 1); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const scout = () => {
    if (!playing) return;
    const open = puzzle.solution.map((_, r) => r).filter((r) => knowledge.lockedCol[r] === null);
    if (open.length <= 1) return sfx.tick();
    if (!spend()) return sfx.error();
    const r = open[Math.floor(Math.random() * open.length)];
    const next = { ...rec, hinted: [...(rec.hinted ?? []), r] };
    setRec(next);
    setSel(initialSelection(deriveKnowledge(puzzle, rec.guesses, next.hinted)));
    sfx.lock(r);
    if (session.day) setSave((s) => ({ ...s, daily: { ...s.daily, [session.day!]: next } }));
  };
  const picked = sel.filter((x) => x !== null).length;
  const curSum = sel.reduce<number>((a, c, r) => a + (c === null ? 0 : puzzle.grid[r][c]), 0);
  const lastG = rec.guesses[rec.guesses.length - 1];
  const label = session.kind === 'daily' ? twistFor(session.day!).name : session.kind === 'archive' ? `Archive #${puzzleNumber(session.day!)}` : session.kind === 'challenge' ? 'Friend Challenge' : `Endless · ${DIFFICULTIES[puzzle.difficulty].label}`;
  const fast = rec.status === 'won' && rec.elapsedMs !== null && rec.elapsedMs < DIFFICULTIES[puzzle.difficulty].speedBonusSec * 1000;
  const ctxKind = session.kind === 'daily' ? 'daily' : session.kind === 'challenge' ? 'challenge' : 'endless';
  const trialsLeft = Math.max(0, FREE_TRIAL_PLAYS - usedToday);
  const fmt = (ms: number) => (ms < 60000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);

  const n = puzzle.size;
  const ROWS = 'ABCDEF';
  return (
    <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-2.5 px-3 pb-3 lg:grid lg:max-w-4xl lg:grid-cols-[370px_minmax(0,1fr)] lg:grid-rows-2 lg:gap-x-10">
      <Confetti key={confetti} active={confetti > 0} />
      <div className="flex flex-col gap-2.5 lg:col-start-1 lg:row-start-1 lg:self-end">
      <div className="flex h-8 items-center justify-between gap-2">
        <span className="label min-w-0 flex-1 truncate !text-ink">{label}</span>
        <div className="flex shrink-0 items-end gap-1.5" role="img" aria-label={`Attempt ${Math.min(rec.guesses.length + 1, MAX_ATTEMPTS)} of ${MAX_ATTEMPTS}`}>
          {Array.from({ length: MAX_ATTEMPTS }, (_, i) => {
            const used = i < rec.guesses.length, win = used && rec.status === 'won' && i === rec.guesses.length - 1;
            return <svg key={i} viewBox="0 0 16 14" className="h-4 w-[18px]"><path d="M8 1.5 14.5 12.500H1.500z" fill={win ? 'var(--pos)' : used ? 'var(--accent)' : 'none'} stroke="var(--ink)" strokeWidth="1.7" strokeLinejoin="round" strokeDasharray={used ? '' : '2.5 2'} /></svg>;
          })}
        </div>
        <span className="mono w-11 shrink-0 text-right text-sm tabular-nums">{save.showTimer ? fmt(elapsed) : ''}</span>
        <button onClick={() => setMenuOpen(true)} className="btn btn-ghost h-8 shrink-0 px-2.5 text-xs"><Icon n="menu" />Modes</button>
      </div>

      <div className="card flex items-center gap-3 px-3 py-2">
        <Survey className="size-6 shrink-0 text-mute" />
        <div><p className="label !text-[9px]">Target sum</p><div key={puzzle.target} className="animate-pop font-display text-[46px] font-black leading-[.95] tabular-nums">{puzzle.target}</div></div>
        <div className="mono min-w-0 flex-1 space-y-0.5 text-right text-[11px] text-mute">
          <div>Picked <b className="text-lg font-medium text-ink">{curSum}</b> · {picked}/{n}</div>
          <div className="flex h-5 items-center justify-end gap-1">
            {rec.guesses.length === 0 && <span className="label !text-[9px]">no guesses yet</span>}
            {rec.guesses.map((g, i) => (
              <span key={i} className="flex items-center rounded border-[1.5px] border-ink bg-card px-1 text-[11px] font-medium text-ink">{g.sum}<Icon n={g.sum === puzzle.target ? 'check' : g.sum < puzzle.target ? 'up' : 'down'} className="size-2.5" /></span>))}
          </div>
        </div>
      </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center [container-type:size] lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div key={shake} className={`grid shrink-0 gap-1.5 ${shake ? 'animate-shake' : ''}`}
          style={{ width: 'min(100cqw,100cqh)', height: 'min(100cqw,100cqh)', gridTemplateColumns: `14px repeat(${n},minmax(0,1fr)) 14px`, gridTemplateRows: `12px repeat(${n},minmax(0,1fr)) 12px`, '--cell': `calc(min(100cqw,100cqh) / ${n + 0.6})` } as React.CSSProperties}>
          <span />
          {Array.from({ length: n }, (_, c) => <span key={c} className="label grid place-items-center !text-[9px]">{c + 1}</span>)}
          <span />
          {puzzle.grid.flatMap((row, r) => [
            <span key={`l${r}`} className="label grid place-items-center !text-[9px]">{ROWS[r]}</span>,
            ...row.map((v, c) => {
              const locked = knowledge.lockedCol[r] === c, rowLocked = knowledge.lockedCol[r] !== null;
              const out = knowledge.eliminated.has(`${r}-${c}`), on = sel[r] === c && !locked;
              const fresh = lastG && lastG.cols[r] === c && (lastG.marks[r] || out) ? 'animate-flip' : '';
              const st = locked ? 'locked' : on ? 'sel' : out ? 'out' : rowLocked ? 'dim' : '';
              return (
                <button key={`${r}-${c}`} onClick={() => { setCursor(null); select(r, c); }} data-s={st} data-cur={cursor && cursor[0] === r && cursor[1] === c ? 1 : 0}
                  aria-label={`Row ${ROWS[r]}, column ${c + 1}: ${v}${locked ? ', locked' : out ? ', eliminated' : on ? ', selected' : ''}`} aria-pressed={on || locked}
                  style={{ animationDelay: `${r * 70}ms` }} className={`tile ${fresh}`}>{v < 0 ? `−${-v}` : v}</button>);
            }),
            <span key={`e${r}`} />])}
          {Array.from({ length: n + 2 }, (_, i) => <span key={`b${i}`} />)}
        </div>
      </div>

      <div className="flex flex-col gap-2.5 lg:col-start-1 lg:row-start-2 lg:self-start">
      {playing ? (
        <div className="flex gap-2">
          <button onClick={scout} disabled={pitons < 1} aria-label={`Scout a row, costs 1 piton. You have ${pitons}.`} className="btn btn-ghost relative h-14 w-14 shrink-0 !border-solid"><Icon n="eye" className="size-5" /><span className="mono absolute -right-1 -top-2 grid min-w-5 place-items-center rounded-full border-2 border-ink bg-pick px-1 text-[10px] font-medium text-[#1e1b16]">{pitons}</span></button>
          <button onClick={submit} disabled={picked < n} className="btn btn-accent h-14 flex-1 text-lg">
            {picked < n ? `Pick ${n - picked} more` : `Submit  ${curSum}`}
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button onClick={() => setResultOpen(true)} className="btn btn-ink h-14 flex-1 text-lg"><Icon n="share" />Results & share</button>
          {session.kind !== 'daily' && <button onClick={() => (session.kind === 'endless' ? startEndless(puzzle.difficulty) : setMenuOpen(true))} className="btn btn-ghost h-14 px-5">Next<Icon n="arrow" /></button>}
        </div>
      )}
      <AdSlot pro={pro} className="[@media(max-height:690px)]:hidden" />
      </div>

      <GridResult open={resultOpen} onClose={() => setResultOpen(false)} puzzle={puzzle} rec={rec} pro={pro} stats={save.stats} endless={save.endless}
        ctx={{ kind: ctxKind, day: session.day, streak: effectiveStreak(save.stats), speedBonus: fast }}
        moreLabel={session.kind === 'endless' ? 'Next endless puzzle' : 'Play unlimited'}
        onMore={() => { setResultOpen(false); session.kind === 'endless' ? startEndless(puzzle.difficulty) : setMenuOpen(true); }} />

      <Modal open={menuOpen} onClose={() => setMenuOpen(false)} title="Game modes">
        <p className="label">Number grid</p>
        <h2 className="font-display text-2xl font-black italic leading-none">Choose your route</h2>
        <button onClick={() => start(dailySession(today))} className="btn btn-accent mt-4 w-full justify-between px-4 py-3 text-left">
          <span className="flex items-center gap-3"><Icon n="calendar" className="size-5" /><span>Daily challenge<span className="mono block text-[10px] font-normal uppercase tracking-widest opacity-80">Free · same board worldwide</span></span></span>
          {save.daily[today]?.status && save.daily[today].status !== 'playing' && <Icon n="check" className="size-5" />}
        </button>
        <p className="mono mt-3 rounded-lg border-2 border-dashed border-accent px-3 py-2 text-center text-[11px] leading-snug"><b className="font-medium text-accent">SUMMIT DRAW</b> · every daily climb earns a free 2% shot at the legendary <b className="font-medium">Aurora</b> skin. Guaranteed within {pity} draws.</p>
        <div className="mt-5 flex items-baseline justify-between"><h3 className="label !text-ink">Endless</h3>
          {!pro && <span className="label !text-accent">{trialsLeft} free {trialsLeft === 1 ? 'play' : 'plays'} left today</span>}</div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
            <button key={d} onClick={() => startEndless(d)} className="btn btn-ghost flex-col gap-0 py-2.5">
              <span className="flex items-center gap-1">{!pro && d !== 'chill' && <Icon n="lock" className="size-3.5" />}{DIFFICULTIES[d].label}</span>
              <span className="mono text-[10px] font-normal text-mute">{DIFFICULTIES[d].size}×{DIFFICULTIES[d].size}</span></button>))}
        </div>
        <h3 className="label mt-5 flex items-center gap-1.5 !text-ink">Archive {!pro && <Icon n="lock" className="size-3" />}</h3>
        {pro ? (
          <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto pr-1">{archiveDays(today).map((d) => { const r = save.daily[d]; return (
            <button key={d} onClick={() => startArchive(d)} className="mono flex w-full justify-between rounded-lg border-2 border-ink bg-card px-3 py-1.5 text-sm active:translate-y-0.5"><span>Nº {puzzleNumber(d)} · {formatDayLabel(d)}</span><span className={r?.status === 'won' ? 'text-pos' : 'text-bad'}>{r?.status === 'won' ? 'solved' : r?.status === 'lost' ? 'missed' : r ? 'started' : ''}</span></button>); })}</div>
        ) : <button onClick={() => openPro('The full Daily Archive is Pro-only.')} className="btn btn-ghost mt-2 w-full py-2.5"><Icon n="book" />Unlock every past puzzle</button>}
        <label className="mono mt-5 flex items-center justify-between rounded-lg border-2 border-ink bg-card px-3 py-2.5 text-sm">Show timer
          <input type="checkbox" checked={save.showTimer} onChange={(e) => setSave((s) => ({ ...s, showTimer: e.target.checked }))} className="size-5 accent-[var(--accent)]" /></label>
      </Modal>
    </div>
  );
}
