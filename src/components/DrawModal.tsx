import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Confetti } from './Confetti';
import { Icon } from './Icons';
import { sfx } from '../lib/audio';
import { DRAW_ODDS, PITY, type Draw } from '../lib/meta';

const TONE = { common: 'text-mute', uncommon: 'text-pos', rare: 'text-accent', legendary: 'text-accent' } as const;

export function DrawModal({ draw, since, onClose }: { draw: Draw | null; since: number; onClose: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!draw) { setOpen(false); return; } sfx.click(2); const t = setTimeout(() => { setOpen(true); if (draw.tier === 'legendary') sfx.win(); else sfx.unlock(); }, 1300); return () => clearTimeout(t); }, [draw]);
  return (
    <Modal open={!!draw} onClose={onClose} title="Summit Draw">
      {draw && <>
        <Confetti key={open ? 'o' : 'c'} active={open && draw.tier === 'legendary'} />
        <p className="label pr-10">Daily Summit Draw</p>
        {!open ? (
          <div className="grid h-52 place-items-center text-center">
            <div><div className="mx-auto flex w-20 flex-col items-center gap-1" style={{ animation: 'wobble .5s ease-in-out infinite' }}>
              {[44, 58, 72].map((w) => <div key={w} className="h-5 rounded-[50%] border-2 border-ink bg-soft" style={{ width: w }} />)}</div>
              <p className="label mt-4">Opening your cairn…</p></div>
          </div>
        ) : (
          <div className="animate-fade py-4 text-center">
            <div className={`stamp animate-stamp font-display text-4xl uppercase ${draw.tier === 'legendary' ? '!border-pick !text-pick' : ''}`}>{draw.title}</div>
            <p className={`label mt-4 ${TONE[draw.tier]}`}>{draw.tier}</p>
            <p className="mx-auto mt-1 max-w-[280px] text-[15px] font-semibold leading-snug">{draw.detail}</p>
          </div>)}
        <div className="perf" />
        <p className="label !text-ink">Published odds (free roll per daily climb)</p>
        <div className="mt-2 space-y-1">{DRAW_ODDS.map((o) => (
          <div key={o.tier} className="flex items-baseline gap-2 text-sm font-semibold"><span className="capitalize">{o.tier}</span><i className="flex-1 -translate-y-1 border-b-2 border-dotted border-mute/70" /><span className="mono text-xs text-mute">{o.label}</span><b className="mono w-10 text-right text-sm font-medium">{Math.round(o.p * 100)}%</b></div>))}</div>
        <p className="label mt-3 flex items-center gap-1.5"><Icon n="star" className="size-3" />Aurora guaranteed within {Math.max(0, PITY - since)} more draws</p>
        <button onClick={onClose} className="btn btn-accent mt-4 h-12 w-full">{open ? 'Nice' : 'Skip'}</button>
      </>}
    </Modal>
  );
}
