import { useCallback, useEffect, useRef, useState } from 'react';
import { GridMode } from './components/GridMode';
import { CruxMode } from './components/CruxMode';
import { ProModal } from './components/ProModal';
import { HelpModal } from './components/HelpModal';
import { PrivacyModal } from './components/PrivacyModal';
import { Basecamp } from './components/Basecamp';
import { DrawModal } from './components/DrawModal';
import { Confetti } from './components/Confetti';
import { Icon, Logo, type IconName } from './components/Icons';
import { IS_PORTAL_BUILD, isValidUnlockCode } from './config/monetization';
import { sfx, setMuted } from './lib/audio';
import { track } from './lib/telemetry';
import { cruxStreak, loadCrux, persistCrux, type CruxSave } from './lib/crux';
import { isValidDay, todayLocal } from './lib/date';
import { PITY, RANKS, applyEvent, loadMeta, persistMeta, rankOf, type Draw, type GameEvent, type Gain, type MetaSave } from './lib/meta';
import { DIFFICULTIES, type Difficulty } from './lib/puzzle';
import { effectiveStreak, loadSave, persistSave, type SaveData } from './lib/storage';

type Mode = 'grid' | 'blitz';
const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const dParam = params.get('d') as Difficulty | null;
const num = (k: string) => { const v = params.get(k); return v !== null && /^-?\d{1,3}$/.test(v) ? Number(v) : undefined; };
const CHALLENGE = (() => {
  if (!seedParam || !/^[\w-]{1,40}$/.test(seedParam) || (seedParam.startsWith('daily-') && !isValidDay(seedParam.slice(6)))) return null;
  const d: Difficulty = dParam && dParam in DIFFICULTIES ? dParam : 'chill';
  const lo = num('min'), hi = num('max');
  if (lo === undefined && hi === undefined) return { seed: seedParam, d };
  const min = lo ?? 1, max = hi ?? DIFFICULTIES[d].maxValue; // a lone min/max is completed from the defaults
  return max - min >= 8 ? { seed: seedParam, d, min, max } : { seed: seedParam, d }; // nonsense ranges fall back to the default board
})();

export default function App() {
  const [save, setSave] = useState<SaveData>(loadSave);
  const [crux, setCrux] = useState<CruxSave>(loadCrux);
  const [meta, setMeta] = useState<MetaSave>(loadMeta);
  const [mode, setMode] = useState<Mode>(params.get('mode') === 'blitz' && !CHALLENGE ? 'blitz' : 'grid');
  const [proReason, setProReason] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(() => !loadSave().seenHowTo);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [campOpen, setCampOpen] = useState(false);
  const [toast, setToast] = useState<Gain | null>(null);
  const [draw, setDraw] = useState<Draw | null>(null);
  const [confetti, setConfetti] = useState(0);
  const pro = save.isPro || IS_PORTAL_BUILD;
  const metaRef = useRef(meta); metaRef.current = meta;

  useEffect(() => { track('visit', { m: mode === 'blitz' ? 'crux' : 'grid' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => persistSave(save), [save]);
  useEffect(() => persistCrux(crux), [crux]);
  useEffect(() => persistMeta(meta), [meta]);
  useEffect(() => setMuted(save.muted), [save.muted]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 6500); return () => clearTimeout(t); }, [toast]);

  const unlock = useCallback((code: string) => {
    if (!isValidUnlockCode(code)) return false;
    setSave((s) => ({ ...s, isPro: true }));
    sfx.unlock(); setProReason(null);
    return true;
  }, []);
  useEffect(() => {
    const c = params.get('unlock');
    if (c && unlock(c)) { params.delete('unlock'); const q = params.toString(); history.replaceState(null, '', location.pathname + (q ? `?${q}` : '')); }
  }, [unlock]);

  const onEvent = useCallback((ev: GameEvent) => {
    const { meta: m, gain } = applyEvent(metaRef.current, ev, todayLocal());
    metaRef.current = m; setMeta(m); setToast(gain);
    if (gain.rankUp !== null) { sfx.win(); setConfetti((n) => n + 1); }
    if (gain.draw) setTimeout(() => setDraw(gain.draw), 1700);
  }, []);
  const spend = useCallback(() => {
    if (metaRef.current.pitons < 1) return false;
    const m = { ...metaRef.current, pitons: metaRef.current.pitons - 1 };
    metaRef.current = m; setMeta(m); return true;
  }, []);

  const rank = rankOf(meta.xp), cur = RANKS[rank], nxt = RANKS[rank + 1];
  const pct = nxt ? ((meta.xp - cur.xp) / (nxt.xp - cur.xp)) * 100 : 100;
  const closeHelp = () => { setHelpOpen(false); setSave((s) => ({ ...s, seenHowTo: true })); };
  const streak = mode === 'grid' ? effectiveStreak(save.stats) : cruxStreak(crux);
  const tab = (m: Mode, name: string, sub: string, i: number) => (
    <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
      className={`px-3.5 py-1.5 text-left transition-colors ${i ? 'border-l-2 border-ink' : ''} ${mode === m ? 'bg-ink text-bg' : 'text-ink'}`}>
      <span className="block font-display text-lg font-black italic leading-tight">{name}</span>
      <span className="mono block text-[9px] uppercase tracking-[.16em] opacity-70 [@media(max-height:680px)]:hidden">{sub}</span>
    </button>);
  const iconBtn = (label: string, icon: IconName, onClick: () => void) => (
    <button onClick={onClick} aria-label={label} className="btn btn-ghost size-9 !rounded-lg max-[359px]:size-8"><Icon n={icon} className="size-[18px]" /></button>);

  return (
    <div data-mode={mode} data-skin={meta.skin} className="app flex h-dvh flex-col overflow-hidden">
      <Confetti key={confetti} active={confetti > 0} />
      <header className="mx-auto flex w-full max-w-md items-center justify-between gap-2 px-3 pb-2 pt-3 lg:max-w-4xl">
        <button onClick={() => setCampOpen(true)} aria-label="Open Basecamp" className="flex min-w-0 items-center gap-2 text-left">
          <Logo className="size-9 max-[359px]:size-7" />
          <div className="min-w-0 leading-none">
            <h1 className="font-display text-[22px] max-[359px]:text-[19px] font-black italic leading-none tracking-tight">{mode === 'grid' ? 'Summit' : 'Crux'}</h1>
            <div className="mt-1 flex items-center gap-1.5"><span className="label whitespace-nowrap !text-[9px] !text-ink">{cur.name}</span><span className="h-1.5 w-12 border border-ink bg-card"><i className="block h-full bg-accent" style={{ width: `${pct}%` }} /></span></div>
          </div>
        </button>
        <div className="flex items-center gap-1.5 max-[359px]:gap-1">
          <span className="mono flex h-9 max-[359px]:h-8 items-center gap-0.5 rounded-lg border-2 border-ink bg-card px-1.5 text-sm font-medium" title="Streak"><Icon n="flame" className="size-4 text-accent" />{streak}</span>
          {iconBtn('How to play', 'help', () => setHelpOpen(true))}
          {iconBtn(save.muted ? 'Unmute' : 'Mute', save.muted ? 'mute' : 'sound', () => setSave((s) => ({ ...s, muted: !s.muted })))}
          {!IS_PORTAL_BUILD && (pro
            ? <span className="btn btn-accent h-9 px-2.5 text-xs !shadow-none">PRO</span>
            : <button onClick={() => setProReason('Remove ads and unlock everything.')} className="btn btn-accent h-9 whitespace-nowrap px-2.5 text-xs max-[359px]:h-8 max-[359px]:px-2">Go Pro</button>)}
        </div>
      </header>
      <nav className="mx-auto mb-3 w-full max-w-md px-3" aria-label="Game mode">
        <div role="tablist" className="card grid grid-cols-2 overflow-hidden !rounded-xl !shadow-[0_3px_0_var(--shadow)]">{tab('grid', 'Grid', 'Number puzzle', 0)}{tab('blitz', 'Blitz', 'Number sprint', 1)}</div>
      </nav>
      <main className="flex min-h-0 flex-1 flex-col">
        {mode === 'grid'
          ? <GridMode save={save} setSave={setSave} pro={pro} openPro={setProReason} challenge={CHALLENGE} pitons={meta.pitons} pity={PITY - meta.draws.since} spend={spend} onEvent={onEvent} />
          : <CruxMode crux={crux} setCrux={setCrux} pro={pro} openPro={setProReason} rank={rank} pity={PITY - meta.draws.since} onEvent={onEvent} />}
      </main>

      {toast && (
        <button onClick={() => { setToast(null); setCampOpen(true); }} className="card fixed left-1/2 top-2 z-[70] w-[min(92vw,400px)] -translate-x-1/2 animate-sheet p-3 text-left">
          <div className="flex items-baseline justify-between"><span className="font-display text-xl font-black italic">+{toast.xp} XP{toast.pitons ? ` · +${toast.pitons} pitons` : ''}</span><span className="label !text-[9px]">Basecamp</span></div>
          {toast.rankUp !== null && <p className="mt-0.5 text-sm font-black text-accent">Rank up: {RANKS[toast.rankUp].name}. {RANKS[toast.rankUp].perk}.</p>}
          {toast.badges.map((b) => <p key={b.id} className="mono mt-0.5 text-xs"><b className="font-medium">Badge:</b> {b.name} <span className="text-mute">· {b.desc}</span></p>)}
          {toast.bonus && <p className="mono mt-0.5 text-xs text-pos">{toast.bonus}</p>}
        </button>)}

      <ProModal reason={proReason} onClose={() => setProReason(null)} onUnlock={unlock} onPrivacy={() => setPrivacyOpen(true)} />
      <HelpModal open={helpOpen} onClose={closeHelp} onPrivacy={() => setPrivacyOpen(true)} />
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      <Basecamp open={campOpen} onClose={() => setCampOpen(false)} meta={meta} save={save} crux={crux} onSkin={(id) => setMeta((m) => ({ ...m, skin: id }))} />
      <DrawModal draw={draw} since={meta.draws.since} onClose={() => setDraw(null)} />
    </div>
  );
}
