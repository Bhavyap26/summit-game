import { useState } from 'react';
import { Modal } from './Modal';
import { Icon } from './Icons';

const Mini = ({ v, s = '' }: { v: number | string; s?: string }) => <div data-s={s} className="tile size-12 text-xl">{v}</div>;
const STEPS = [
  { h: 'One tile per row, one per column', p: 'Tap exactly one number in every row. No two picks may share a column.',
    v: <div className="grid grid-cols-3 gap-1.5">{[7, 3, 9, 4, 8, 2, 6, 1, 5].map((n, i) => <Mini key={i} v={n} s={[0, 4, 8].includes(i) ? 'sel' : ''} />)}</div> },
  { h: 'Reach the target sum', p: 'Your picks must add up to the TARGET. You get 5 attempts, and every miss tells you whether the sum was too high or too low.',
    v: <div className="flex items-center gap-3 font-display text-5xl font-black"><span>7 + 8 + 5</span><span className="text-accent">= 20</span></div> },
  { h: 'Green locks, hatched is out', p: 'After a wrong guess, tiles in the right spot lock green and stay. Hatched tiles are ruled out. Deduce the rest, faster is better.',
    v: <div className="flex gap-2"><Mini v={7} s="locked" /><Mini v={3} s="out" /><Mini v={9} s="sel" /></div> },
];

export function HelpModal({ open, onClose, onPrivacy }: { open: boolean; onClose: () => void; onPrivacy: () => void }) {
  const [i, setI] = useState(0);
  const s = STEPS[i], last = i === STEPS.length - 1;
  return (
    <Modal open={open} onClose={onClose} title="How to play">
      <p className="label">How to play · 0{i + 1} / 0{STEPS.length}</p>
      <div className="hatch my-4 grid h-36 place-items-center rounded-xl border-2 border-ink">{s.v}</div>
      <h2 className="font-display text-2xl font-black italic leading-tight">{s.h}</h2>
      <p className="mt-2 min-h-[66px] text-[15px] leading-snug text-ink/80">{s.p}</p>
      <div className="mt-2 flex gap-2">
        {i > 0 && <button onClick={() => setI(i - 1)} className="btn btn-ghost px-5 py-3">Back</button>}
        <button onClick={() => (last ? (setI(0), onClose()) : setI(i + 1))} className="btn btn-accent flex-1 py-3 text-lg">{last ? "Let's climb" : 'Next'}<Icon n="arrow" /></button>
      </div>
      <p className="label mt-4 text-center">Blitz (Crux): pick stones that add to the target before the rope runs out.</p>
      <button onClick={onPrivacy} className="label mt-2 w-full text-center underline">Privacy policy</button>
    </Modal>
  );
}
