import { useState } from 'react';
import { Modal } from './Modal';
import { Icon, Logo } from './Icons';
import { PRO_PRICE_LABEL, STRIPE_PAYMENT_LINK } from '../config/monetization';

const PERKS = ['Unlimited Endless Grid & Endless Crux', '5×5 and 6×6 Expert grids', 'Every past daily in the Archive', 'No ads. Ever.'];

export function ProModal({ reason, onClose, onUnlock, onPrivacy }: { reason: string | null; onClose: () => void; onUnlock: (c: string) => boolean; onPrivacy: () => void }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState(false);
  const submit = (e: React.FormEvent) => { e.preventDefault(); setErr(!onUnlock(code)); };
  return (
    <Modal open={reason !== null} onClose={onClose} title="Upgrade to Pro">
      <div className="flex items-center gap-3 pr-10">
        <Logo className="size-11" />
        <div><p className="label">Expedition pass</p><h2 className="font-display text-3xl font-black italic leading-none">Summit Pro</h2></div>
      </div>
      {reason && <p className="mt-3 border-l-4 border-accent pl-3 text-sm font-semibold">{reason}</p>}
      <ul className="mt-4 space-y-2">{PERKS.map((p) => <li key={p} className="flex items-center gap-2.5 text-[15px] font-semibold"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-pos text-card"><Icon n="check" className="size-3" /></span>{p}</li>)}</ul>
      <div className="perf" />
      <a href={STRIPE_PAYMENT_LINK} target="_blank" rel="noopener noreferrer" className="btn btn-accent h-14 justify-between px-5 text-lg">
        <span>Get Pro</span><span className="font-display text-2xl font-black">{PRO_PRICE_LABEL}<span className="label ml-1.5 !text-onaccent/70">once</span></span>
      </a>
      <form onSubmit={(e) => submit(e)} className="mt-4">
        <label htmlFor="unlock" className="label">Already bought? Enter your unlock code</label>
        <div className="mt-1.5 flex gap-2">
          <input id="unlock" value={code} onChange={(e) => { setCode(e.target.value); setErr(false); }} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="CODE"
            className={`mono min-w-0 flex-1 rounded-[10px] border-2 bg-card px-3 py-2.5 uppercase tracking-widest outline-none ${err ? 'animate-shake border-bad' : 'border-ink'}`} />
          <button className="btn btn-ink px-4">Unlock</button>
        </div>
        {err && <p role="alert" className="mt-1.5 text-xs font-semibold text-bad">That code isn't valid. Check your Stripe confirmation page.</p>}
      </form>
      <button onClick={onPrivacy} className="label mt-4 w-full text-center underline">Privacy policy</button>
    </Modal>
  );
}
