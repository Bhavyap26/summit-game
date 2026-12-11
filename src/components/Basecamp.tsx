import { Modal } from './Modal';
import { Icon } from './Icons';
import { BADGES, DRAW_ODDS, PITY, RANKS, SKINS, rankOf, type MetaSave } from '../lib/meta';
import { addDays } from '../lib/date';
import { useToday } from '../lib/today';
import type { SaveData } from '../lib/storage';
import type { CruxSave } from '../lib/crux';

export function Basecamp({ open, onClose, meta, save, crux, onSkin }: { open: boolean; onClose: () => void; meta: MetaSave; save: SaveData; crux: CruxSave; onSkin: (id: string) => void }) {
  const r = rankOf(meta.xp), cur = RANKS[r], nxt = RANKS[r + 1];
  const pct = nxt ? ((meta.xp - cur.xp) / (nxt.xp - cur.xp)) * 100 : 100;
  const today = useToday();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <Modal open={open} onClose={onClose} title="Basecamp">
      <p className="label pr-10">Basecamp</p>
      <h2 className="font-display text-3xl font-black italic leading-none">{cur.name}</h2>
      <div className="mt-3 h-4 border-2 border-ink bg-card"><div className="h-full bg-accent" style={{ width: `${pct}%` }} /></div>
      <p className="mono mt-1 flex justify-between text-xs text-mute"><span>{meta.xp} XP</span><span>{nxt ? `${nxt.xp - meta.xp} to ${nxt.name}` : 'Max rank'}</span></p>
      <p className="mono mt-2 text-sm"><b className="font-medium">{meta.pitons}</b> <span className="text-mute">pitons (spend one on a Grid hint)</span></p>

      <h3 className="label mt-5 !text-ink">This week</h3>
      <div className="mt-2 grid grid-cols-7 gap-1.5">{days.map((d) => { const gr = save.daily[d], g = !!gr && gr.status !== 'playing', c = !!crux.runs[d]; return (
        <div key={d} className={`rounded-md border-2 border-ink py-1 text-center ${d === today ? 'bg-pick text-[#1e1b16]' : 'bg-card'}`}>
          <div className="label !text-[8px] !text-current">{new Date(d + 'T00:00:00Z').toLocaleDateString(undefined, { weekday: 'narrow', timeZone: 'UTC' })}</div>
          <div className="mt-1 flex justify-center gap-0.5"><i className="size-2 border border-ink" style={{ background: g ? 'var(--pos)' : 'transparent' }} /><i className="size-2 border border-ink" style={{ background: c ? 'var(--accent)' : 'transparent' }} /></div></div>); })}</div>
      <p className="label mt-1 !text-[9px]">Green = Grid · Red = Crux</p>

      <h3 className="label mt-5 !text-ink">Summit Draw</h3>
      <p className="mt-1 text-sm font-semibold leading-snug">Finish a daily climb, get a free roll. Rolls can't be bought. Legendary <b className="text-accent">Aurora</b> (animated skin) is {Math.round(DRAW_ODDS[3].p * 100)}% per roll, guaranteed by draw {PITY}.</p>
      <p className="mono mt-1 text-xs text-mute">{meta.draws.n} {meta.draws.n === 1 ? 'draw' : 'draws'} so far · {Math.max(0, PITY - meta.draws.since)} until guaranteed{meta.aurora ? ' · Aurora owned' : ''}</p>

      <h3 className="label mt-5 !text-ink">Skins</h3>
      <div className="mt-2 grid grid-cols-3 gap-2">{SKINS.map((s) => { const ok = s.legend ? meta.aurora : r >= s.rank; return (
        <button key={s.id} disabled={!ok} onClick={() => onSkin(s.id)} className={`btn flex-col gap-0 py-2 text-sm ${meta.skin === s.id ? 'btn-ink' : 'btn-ghost'}`}>
          <span className="flex items-center gap-1">{!ok && <Icon n="lock" className="size-3" />}{s.name}</span>
          <span className="mono text-[9px] font-normal opacity-70">{ok ? (meta.skin === s.id ? 'equipped' : s.legend ? 'legendary' : 'unlocked') : s.legend ? '2% draw' : `rank ${s.rank + 1}`}</span></button>); })}</div>

      <h3 className="label mt-5 !text-ink">Badges · {Object.keys(meta.badges).length}/{BADGES.length}</h3>
      <div className="mt-2 grid grid-cols-2 gap-2">{BADGES.map((b) => { const got = !!meta.badges[b.id]; return (
        <div key={b.id} className={`flex items-start gap-2 rounded-lg border-2 p-2 ${got ? 'border-ink bg-card' : 'border-dashed border-mute opacity-60'}`}>
          <Icon n={got ? 'star' : 'lock'} className={`mt-0.5 size-4 ${got ? 'text-accent' : ''}`} />
          <div><div className="text-sm font-black leading-tight">{b.name}</div><div className="mono text-[10px] leading-tight text-mute">{b.desc}</div></div></div>); })}</div>

      <h3 className="label mt-5 !text-ink">Rank rewards</h3>
      <div className="mt-2 space-y-1">{RANKS.map((k, i) => <div key={k.name} className={`flex justify-between text-sm ${i <= r ? 'font-bold' : 'text-mute'}`}><span>{i + 1}. {k.name}</span><span className="mono text-xs">{k.perk}</span></div>)}</div>
      <p className="mono mt-5 text-xs text-mute">Grid {meta.stats.gridWins}/{meta.stats.gridPlayed} won · Crux best {meta.stats.cruxBest.toLocaleString('en-US')} m · {meta.stats.cruxRuns} runs · {meta.stats.bosses} bosses</p>
    </Modal>
  );
}
