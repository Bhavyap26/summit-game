import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { AdSlot } from './AdSlot';
import { Confetti } from './Confetti';
import { Icon } from './Icons';
import { sfx } from '../lib/audio';
import { addDays, formatCountdown, formatDayLabel, msUntilNextDay, puzzleNumber } from '../lib/date';
import { FREE_TRIAL_PLAYS } from '../config/monetization';
import { randomSeed } from '../lib/rng';
import { shareText } from '../lib/share';
import { startGear, type GameEvent } from '../lib/meta';
import { track } from '../lib/telemetry';
import { useToday } from '../lib/today';
import { CAP_MS, FAST_MS, GEAR, PENALTY_MS, START_MS, checkPitch, cruxShare, draftOptions, flowOf, fmtM, gearName, genPitch, makeProfile, medalOf, type CruxSave, type Gear, type Result } from '../lib/crux';

interface Props { crux: CruxSave; setCrux: (f: (c: CruxSave) => CruxSave) => void; pro: boolean; openPro: (reason: string) => void; rank: number; pity: number; onEvent: (e: GameEvent) => void }
type Phase = 'intro' | 'ready' | 'play' | 'draft' | 'done';
interface Run { key: string; day: string | null }

export function CruxMode({ crux, setCrux, pro, openPro, rank, pity, onEvent }: Props) {
  const today = useToday(); // updates at the player's local midnight
  const [phase, setPhase] = useState<Phase>('intro');
  const [run, setRun] = useState<Run | null>(null);
  const [ready, setReady] = useState(3);
  const [idx, setIdx] = useState(0);
  const [sel, setSel] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [flow, setFlow] = useState(1);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [shaking, setShaking] = useState(false);
  const [left, setLeft] = useState(START_MS);
  const [pop, setPop] = useState<{ n: number; t: string; good: boolean } | null>(null);
  const [gear, setGear] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState<Gear[]>([]);
  const [lit, setLit] = useState(-1);
  const [result, setResult] = useState<Result | null>(null);
  const [msg, setMsg] = useState('');
  const [countdown, setCountdown] = useState(msUntilNextDay());
  const g = useRef({ endsAt: 0, streak: 0, best: 1, cleared: 0, miss: 0, bosses: 0, pitchAt: 0, t0: 0, score: 0, lock: false, done: false, lastSec: 99, pausedAt: 0, draftN: 0, ev: [] as { t: number; p: number }[], gear: {} as Record<string, number> });
  const popN = useRef(0);

  const pitch = useMemo(() => (run ? genPitch(run.key, idx) : null), [run, idx]);
  const used = crux.endlessDay === today ? crux.endlessUsed : 0;
  const freeLeft = Math.max(0, FREE_TRIAL_PLAYS - used);
  const showPop = (t: string, good: boolean) => setPop({ n: ++popN.current, t, good });
  const setG = (k: string, d: number) => { g.current.gear[k] = (g.current.gear[k] ?? 0) + d; setGear({ ...g.current.gear }); };

  const begin = (r: Run) => {
    Object.assign(g.current, { streak: 0, best: 1, cleared: 0, miss: 0, bosses: 0, score: 0, lock: false, done: false, lastSec: 99, draftN: 0, ev: [], gear: startGear(rank) });
    setGear({ ...g.current.gear }); track('start', { m: 'crux', k: r.day ? 'daily' : 'endless' }); setRun(r); setIdx(0); setSel([]); setScore(0); setFlow(1); setFlash(null); setLeft(START_MS); setPop(null); setLit(-1); setReady(3); setPhase('ready');
  };
  const playDaily = () => { const done = crux.runs[today]; if (done) { setRun({ key: today, day: today }); setResult(done); setPhase('done'); } else begin({ key: today, day: today }); };
  const playEndless = () => {
    if (!pro) {
      if (freeLeft <= 0) return openPro(`You've used your ${FREE_TRIAL_PLAYS} free Endless climbs today. They refill at midnight.`);
      setCrux((c) => ({ ...c, endlessDay: today, endlessUsed: used + 1 }));
    }
    begin({ key: randomSeed(), day: null });
  };

  const finish = () => {
    const x = g.current;
    if (phase !== 'play' || !run || x.done) return;
    x.done = true;
    const r: Result = { score: x.score, pitches: x.cleared, bestFlow: x.best, mistakes: x.miss, bosses: x.bosses, profile: makeProfile(x.ev, Date.now() - x.t0) };
    track('complete', { m: 'crux', k: run.day ? 'daily' : 'endless' });
    setResult(r); setPhase('done');
    if (medalOf(r.score).medal) sfx.win(); else sfx.lose();
    const streak = run.day ? (crux.lastDay === addDays(run.day, -1) ? crux.streak + 1 : 1) : 0;
    setCrux((c) => {
      const n = { ...c, best: Math.max(c.best, r.score) };
      if (run.day) { n.runs = { ...c.runs, [run.day]: r }; n.streak = streak; n.maxStreak = Math.max(c.maxStreak, streak); n.lastDay = run.day; }
      return n;
    });
    onEvent({ kind: 'crux', score: r.score, pitches: r.pitches, bestFlow: r.bestFlow, mistakes: r.mistakes, bosses: r.bosses, daily: !!run.day, streak });
  };

  const pick = (i: number) => {
    const x = g.current;
    if (phase !== 'play' || x.lock || !pitch) return;
    const ordered = pitch.kind === 'order' || pitch.kind === 'odd';
    if (sel.includes(i)) { if (!ordered) setSel(sel.filter((s) => s !== i)); return; }
    const next = [...sel, i];
    sfx.click(next.length * 2);
    setSel(next);
    const res = checkPitch(pitch, next);
    if (res === 'wait') return;
    const now = Date.now();
    x.lock = true;
    if (res === 'ok') {
      const f = flowOf(x.streak), pts = Math.round(pitch.pts * f * (1 + 0.25 * (x.gear.cairn ?? 0)));
      x.streak++; x.cleared++; x.score += pts; x.ev.push({ t: now - x.t0, p: pts });
      if (pitch.kind === 'boss') x.bosses++;
      const nf = flowOf(x.streak); x.best = Math.max(x.best, nf);
      const bonus = pitch.bonus + (now - x.pitchAt < 3000 ? FAST_MS : 0) + (x.gear.cramp ?? 0) * 1000;
      x.endsAt = Math.min(x.endsAt + bonus, now + CAP_MS);
      setScore(x.score); setFlow(nf); setFlash('ok'); showPop(`+${bonus / 1000}s`, true); sfx.lock(Math.min(x.streak, 8));
      setTimeout(() => {
        x.pitchAt = Date.now(); x.lock = false; setIdx((n) => n + 1); setSel([]); setFlash(null); setLit(-1);
        if (x.cleared % 4 === 0 && run) { x.pausedAt = Date.now(); setDraft(draftOptions(run.key, x.draftN++)); setPhase('draft'); sfx.unlock(); }
      }, 190);
    } else {
      x.miss++; setFlash('bad'); setShaking(true); sfx.thud();
      if ((x.gear.axe ?? 0) > 0) { setG('axe', -1); showPop('Ice Axe!', true); }
      else { x.endsAt -= PENALTY_MS; x.streak = (x.gear.chalk ?? 0) > 0 ? Math.floor(x.streak / 2) : 0; setFlow(flowOf(x.streak)); showPop(`−${PENALTY_MS / 1000}s`, false); }
      setTimeout(() => { x.lock = false; setSel([]); setFlash(null); setShaking(false); }, 300);
    }
  };

  const take = (gr: Gear) => {
    const x = g.current, now = Date.now();
    x.endsAt += now - x.pausedAt; x.pitchAt = now;
    if (gr.id === 'rope') x.endsAt = Math.min(x.endsAt + 8000, now + CAP_MS);
    else setG(gr.id, gr.id === 'lantern' ? 2 : 1);
    sfx.lock(5); setPhase('play');
  };
  const useLantern = () => { if (phase === 'play' && (gear.lantern ?? 0) > 0 && lit !== idx) { setG('lantern', -1); setLit(idx); sfx.unlock(); } };
  const useGlass = () => { const x = g.current; if (phase === 'play' && (gear.glass ?? 0) > 0) { setG('glass', -1); x.endsAt = Math.min(x.endsAt + 7000, Date.now() + CAP_MS); showPop('+7s', true); sfx.unlock(); } };

  useEffect(() => {
    if (phase !== 'ready') return;
    sfx.click(ready * 3);
    const t = setTimeout(() => {
      if (ready > 1) return setReady(ready - 1);
      const now = Date.now();
      Object.assign(g.current, { t0: now, pitchAt: now, endsAt: now + START_MS });
      setPhase('play');
    }, 700);
    return () => clearTimeout(t);
  }, [phase, ready]);

  useEffect(() => {
    if (phase !== 'play') return;
    const t = setInterval(() => {
      const l = Math.max(0, g.current.endsAt - Date.now());
      setLeft(l);
      const s = Math.ceil(l / 1000);
      if (s <= 10 && s > 0 && s !== g.current.lastSec) sfx.countdown(Math.min(s, 5));
      g.current.lastSec = s;
      if (l <= 0) finish();
    }, 80);
    return () => clearInterval(t);
  });
  useEffect(() => { import('../lib/crux').then((m) => m.persistCrux(crux)); }, [crux]);
  useEffect(() => { if (phase !== 'done') return; const t = setInterval(() => setCountdown(msUntilNextDay()), 1000); return () => clearInterval(t); }, [phase]);

  const share = async () => {
    if (!result || !run) return;
    const r = await shareText(cruxShare(result, run.day));
    if (r !== 'failed') track('share', { m: 'crux' });
    if (r !== 'failed') { setMsg(r === 'copied' ? 'Copied to clipboard' : 'Shared!'); setTimeout(() => setMsg(''), 2000); }
  };

  const wrap = 'mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col gap-3 px-3 pb-3';
  const gearChips = (gr: Record<string, number>) => GEAR.filter((x) => (gr[x.id] ?? 0) > 0 && x.id !== 'rope').map((x) => <span key={x.id} className="mono rounded border-2 border-ink bg-card px-1.5 py-0.5 text-[10px] uppercase tracking-wider">{x.name} {(gr[x.id] ?? 0) > 1 || x.id === 'lantern' ? `×${gr[x.id]}` : ''}</span>);
  const sg = startGear(rank);

  if (phase === 'intro' || !run) return (
    <div className={`${wrap} overflow-y-auto`}>
      <div className="pt-1">
        <p className="label">Daily number sprint · Nº {puzzleNumber(today)}</p>
        <h2 className="mt-1 font-display text-[38px] font-black italic leading-[.95] tracking-tight">Every pitch is a different puzzle.</h2>
      </div>
      <div className="card p-4">
        <div className="grid grid-cols-5 gap-1.5 text-center">
          {[['Add', '+'], ['Differ', '−'], ['Multiply', '×'], ['Odd one', '?'], ['Sort', '↕']].map(([n, s]) => (
            <div key={n} className="rounded-lg border-2 border-ink bg-soft py-1.5"><div className="font-display text-2xl font-black leading-none">{s}</div><div className="label mt-1 !text-[8px] !tracking-wider">{n}</div></div>))}
        </div>
        {[['01', 'Right: +time and climb. Wrong: −4s.'], ['02', 'Chain clears to raise flow up to ×5.'], ['03', 'Every 4 pitches, draft gear. Every 8th is a boss.']].map(([n, t]) => (
          <div key={n} className="flex gap-3 pt-2 text-[15px] font-semibold leading-snug"><span className="mono text-accent">{n}</span>{t}</div>))}
        {gearChips(sg).length > 0 && <div className="mt-3 flex flex-wrap items-center gap-1.5"><span className="label !text-ink">Rank gear</span>{gearChips(sg)}</div>}
      </div>
      <p className="mono rounded-lg border-2 border-dashed border-accent px-3 py-2 text-center text-[11px] leading-snug"><b className="font-medium text-accent">SUMMIT DRAW</b> · finish a daily climb for a free 2% shot at the legendary <b className="font-medium">Aurora</b> skin. Guaranteed within {pity} draws.</p>
      <button onClick={playDaily} className="btn btn-accent h-16 text-xl"><Icon n="play" className="size-5" />{crux.runs[today] ? "View today's climb" : 'Start daily climb'}</button>
      <button onClick={playEndless} className="btn btn-ghost h-12">
        <Icon n={pro || freeLeft > 0 ? 'infinity' : 'lock'} className="size-5" />Endless climb
        {!pro && <span className="mono rounded border-2 border-ink bg-pick px-1.5 text-[10px] font-medium text-[#1e1b16]">{freeLeft} FREE TODAY</span>}</button>
      <p className="label text-center">Best {fmtM(crux.best)} m · streak {crux.streak} · {formatDayLabel(today)}</p>
      <div className="flex-1" />
      <AdSlot pro={pro} />
    </div>
  );

  if (phase === 'done' && result) {
    const pm = Math.max(1, ...result.profile), md = medalOf(result.score);
    return (
      <div className={`${wrap} overflow-y-auto`}>
        <Confetti key={`${run.key}${result.score}`} active={!!md.medal && md.medal.at >= 800} />
        <div className="card px-4 py-4">
          <div className="flex items-baseline justify-between"><p className="label !text-ink">Crux {run.day ? `Nº ${puzzleNumber(run.day)}` : '∞'}</p><p className="label">{run.day ? formatDayLabel(run.day) : 'Endless'}</p></div>
          <div className="mt-2 flex items-end justify-between">
            <div><p className="label">You climbed</p><div className="font-display text-7xl font-black leading-[.9] tabular-nums">{fmtM(result.score)}<span className="ml-1 text-2xl font-medium text-mute">m</span></div></div>
            <div className="stamp mb-1 text-center text-lg uppercase leading-tight"><span className="mono block text-[9px] font-medium tracking-widest">Medal</span>{md.medal ? md.medal.name : 'None'}</div>
          </div>
          <p className="mono mt-2 text-xs text-mute">{md.next ? `${fmtM(md.next.at - result.score)} m to ${md.next.name}. One more run?` : 'Top medal. You reached the summit.'}</p>
          <div className="perf" />
          <div className="grid grid-cols-4 text-center">
            {[[result.pitches, 'Pitches'], [`×${result.bestFlow}`, 'Best flow'], [result.bosses, 'Bosses'], [result.mistakes, 'Slips']].map(([v, l]) => (
              <div key={l as string}><div className="font-display text-3xl font-black leading-none tabular-nums">{v}</div><div className="label mt-1 !text-[9px]">{l}</div></div>))}
          </div>
          <p className="label mt-4">Pace</p>
          <div className="mt-1 flex h-12 items-end gap-1">{result.profile.map((v, i) => <div key={i} className="flex-1 border-2 border-ink bg-accent" style={{ height: `${Math.max(8, (v / pm) * 100)}%` }} />)}</div>
        </div>
        <pre className="mono hatch whitespace-pre-wrap rounded-lg border-2 border-dashed border-mute p-3 text-center text-[13px] leading-snug">{cruxShare(result, run.day)}</pre>
        <button onClick={share} className="btn btn-accent h-12 text-base"><Icon n="share" />Copy & share score</button>
        <p role="status" className="mono -mt-1.5 h-4 text-center text-xs text-pos">{msg}</p>
        <button onClick={playEndless} className="btn btn-ghost h-11 text-sm"><Icon n={pro || freeLeft > 0 ? 'infinity' : 'lock'} className="size-4" />Climb again{!pro && ` · ${freeLeft} free today`}</button>
        {run.day && run.day !== today && <p className="mono text-center text-sm font-medium text-accent">A new daily climb is ready. Tap Back.</p>}
        {run.day && <p className="label text-center">New route in <b className="mono text-sm font-medium tracking-normal text-ink">{formatCountdown(countdown)}</b></p>}
        <AdSlot pro={pro} />
        <button onClick={() => setPhase('intro')} className="label underline">Back</button>
      </div>
    );
  }

  if (phase === 'ready') return (
    <div className={`${wrap} items-center justify-center text-center`}>
      <p className="label">Get ready</p>
      <div key={ready} className="animate-pop font-display text-[140px] font-black italic leading-none text-accent">{ready}</div>
      <div className="flex flex-wrap justify-center gap-1.5">{gearChips(gear)}</div>
    </div>
  );

  if (phase === 'draft') return (
    <div className={`${wrap} animate-fade`}>
      <div className="pt-1 text-center"><p className="label">Pitch {g.current.cleared} cleared · rope paused</p><h2 className="mt-1 font-display text-4xl font-black italic leading-none">Choose your gear</h2></div>
      <div className="flex flex-1 flex-col justify-center gap-3">
        {draft.map((d, i) => (
          <button key={d.id} onClick={() => take(d)} className="card flex items-center gap-4 p-4 text-left transition-transform active:translate-y-0.5" style={{ animation: `drop .35s ${i * 80}ms cubic-bezier(.3,1.4,.5,1) both` }}>
            <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-ink bg-pick font-display text-2xl font-black text-[#1e1b16]">{d.name[0]}</span>
            <span><span className="block font-display text-xl font-black italic leading-tight">{d.name}</span><span className="block text-sm font-semibold text-mute">{d.desc}</span></span>
          </button>))}
      </div>
    </div>
  );

  const secs = left / 1000, urgent = secs <= 10;
  const box = pitch!;
  const size = (s: number) => `calc(min(100cqw / ${box.cols}, 100cqh / ${box.rows}) * ${s})`;
  return (
    <div className={wrap}>
      <div className="flex items-end justify-between">
        <div><p className="label">Elevation</p><div className="font-display text-4xl font-black leading-none tabular-nums">{fmtM(score)}<span className="ml-1 text-base font-medium text-mute">m</span></div></div>
        <div className="text-right"><p className="label">Flow</p>
          <div className="flex items-center justify-end gap-1.5"><span className="flex gap-0.5">{[0, 1, 2, 3, 4].map((i) => <i key={i} className="h-3 w-2 border-2 border-ink" style={{ background: i < flow ? 'var(--accent)' : 'transparent' }} />)}</span>
            <b className="font-display text-2xl font-black leading-none">×{flow}</b></div></div>
      </div>

      <div className="relative flex items-center gap-3">
        <div className="relative h-5 flex-1 overflow-hidden rounded-full border-2 border-ink bg-card">
          <div className="h-full" style={{ width: `${Math.min(100, (left / CAP_MS) * 100)}%`, background: urgent ? 'var(--accent)' : 'var(--pick)', transition: 'width 80ms linear' }} />
          <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(90deg, transparent 0 calc(16.66% - 2px), var(--ink) calc(16.66% - 2px) 16.66%)', opacity: .35 }} />
        </div>
        <span className={`mono w-16 text-right text-xl font-medium tabular-nums ${urgent ? 'animate-pulse text-accent' : ''}`}>{secs.toFixed(1)}</span>
        {pop && <span key={pop.n} className={`mono pointer-events-none absolute left-3 top-0 animate-[floatup_.9s_ease-out_both] text-sm font-medium ${pop.good ? 'text-ink' : 'text-bad'}`}>{pop.t}</span>}
      </div>

      <div className={`card px-4 py-2 text-center ${box.kind === 'boss' ? '!border-accent !shadow-[3px_3px_0_var(--accent)]' : ''}`}>
        <p className="label">{box.kind === 'boss' ? 'Boss pitch · ' : ''}{box.desc}{box.kind === 'order' ? ` · ${sel.length}/${box.k}` : ''}</p>
        <div key={idx} className={`animate-pop font-display font-black leading-[1.05] tabular-nums ${box.big.length > 4 ? 'py-1.5 text-[34px] italic' : 'text-[64px]'}`}>{box.big}</div>
        <div className="mono h-5 text-sm text-mute">{box.kind === 'sum' || box.kind === 'boss' ? (sel.length ? <>{sel.map((i) => box.stones[i].v).join(' + ')}{sel.length > 1 && <b className="text-ink"> = {sel.reduce((a, i) => a + box.stones[i].v, 0)}</b>}</> : 'tap stones') : box.kind === 'order' ? sel.map((i) => box.stones[i].v).join(' → ') || 'tap in order' : sel.length ? sel.map((i) => box.stones[i].v).join(' · ') : 'tap stones'}</div>
      </div>

      <div className="flex h-9 items-center gap-1.5 overflow-hidden">
        {(gear.lantern ?? 0) > 0 && <button onClick={useLantern} disabled={lit === idx} className="btn btn-ghost h-8 px-2.5 text-xs"><Icon n="eye" />Lantern ×{gear.lantern}</button>}
        {(gear.glass ?? 0) > 0 && <button onClick={useGlass} className="btn btn-ghost h-8 px-2.5 text-xs"><Icon n="clock" />+7s ×{gear.glass}</button>}
        {gearChips({ axe: gear.axe, chalk: gear.chalk, cramp: gear.cramp, cairn: gear.cairn })}
        {!Object.values(gear).some((v) => v > 0) && <span className="label !text-[9px]">gear drops every 4 pitches</span>}
      </div>

      <div className="min-h-0 flex-1 [container-type:size]">
        <div key={idx} className={`relative size-full ${shaking ? 'animate-shake' : ''}`}>
          {box.stones.map((s, i) => {
            const on = sel.includes(i), hinted = lit === idx && box.sol.includes(i);
            return (
              <button key={i} onClick={() => pick(i)} data-s={on ? (flash ?? 'sel') : ''} data-h={hinted ? 1 : 0} aria-pressed={on} aria-label={`Stone ${s.v}`}
                className="stone absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, '--sz': size(s.s), borderRadius: s.r, animationDelay: `${i * 28}ms` } as CSSProperties}>
                {s.v}
                {box.kind === 'order' && (on || hinted) && <span className="mono absolute -right-1 -top-1 grid size-5 place-items-center rounded-full border-2 border-ink bg-accent text-[11px] font-medium text-onaccent">{on ? sel.indexOf(i) + 1 : box.sol.indexOf(i) + 1}</span>}
              </button>);
          })}
        </div>
      </div>
      <span className="sr-only">{gearName('rope')}</span>
    </div>
  );
}
