import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { AdSlot } from './AdSlot';
import { Icon } from './Icons';
import { track } from '../lib/telemetry';
import { buildShareText, challengeUrl, shareText, type ShareContext } from '../lib/share';
import { formatCountdown, msUntilNextDay, puzzleNumber } from '../lib/date';
import { DIFFICULTIES, MAX_ATTEMPTS, type Puzzle } from '../lib/puzzle';
import { starsOf, type GameRecord } from '../lib/game';
import type { DailyStats, EndlessStats } from '../lib/storage';

interface Props {
  open: boolean; onClose: () => void; puzzle: Puzzle; rec: GameRecord; ctx: ShareContext; pro: boolean;
  stats: DailyStats; endless: EndlessStats; onMore: () => void; moreLabel: string;
}

export function GridResult({ open, onClose, puzzle, rec, ctx, pro, stats, endless, onMore, moreLabel }: Props) {
  const [msg, setMsg] = useState('');
  const [left, setLeft] = useState(msUntilNextDay());
  useEffect(() => { if (!open) return; const t = setInterval(() => setLeft(msUntilNextDay()), 1000); return () => clearInterval(t); }, [open]);
  const won = rec.status === 'won';
  const text = buildShareText(puzzle, rec, ctx);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2000); };
  const share = async (t: string, ok: string) => { const r = await shareText(t); if (r !== 'failed') track('share', { m: 'grid' }); if (r !== 'failed') flash(r === 'copied' ? ok : 'Shared!'); };
  const maxD = Math.max(1, ...stats.distribution);
  const time = rec.elapsedMs != null ? `${(rec.elapsedMs / 1000).toFixed(1)}s${ctx.speedBonus ? ' · fast' : ''}` : '';
  return (
    <Modal open={open} onClose={onClose} title="Result">
      <p className="label pr-10">{ctx.kind === 'daily' && ctx.day ? `Daily Nº ${puzzleNumber(ctx.day)}` : `${DIFFICULTIES[puzzle.difficulty].label} ${puzzle.size}×${puzzle.size}`} · target {puzzle.target}</p>
      <div className="mt-3 flex items-center gap-3">
        <span className={`stamp font-display text-2xl uppercase ${won ? '!border-pos !text-pos' : ''}`}>{won ? 'Summit!' : 'Turned back'}</span>
        {won && <span className="flex" aria-label={`${starsOf(rec)} of 3 stars`}>{[1, 2, 3].map((i) => <Icon key={i} n="star" className={`size-6 ${i <= starsOf(rec) ? 'fill-pick text-ink' : 'text-mute/50'}`} />)}</span>}
        <p className="mono text-sm leading-snug">{won ? <>{rec.guesses.length}/{MAX_ATTEMPTS} attempts<br />{time}</> : <>Out of attempts.<br />Tomorrow's a new climb.</>}</p>
      </div>
      <div className="perf" />
      <pre className="mono hatch whitespace-pre-wrap rounded-lg border-2 border-dashed border-mute p-3 text-center text-[13px] leading-snug">{text}</pre>
      <button onClick={() => share(text, 'Copied to clipboard')} className="btn btn-accent mt-3 h-12 w-full text-base"><Icon n="share" />Copy & share score</button>
      <button onClick={() => share(challengeUrl(puzzle), 'Challenge link copied')} className="btn btn-ghost mt-2.5 h-11 w-full text-sm"><Icon n="link" />Challenge a friend · same board</button>
      <p role="status" className="mono h-5 pt-1.5 text-center text-xs text-pos">{msg}</p>
      <div className="perf !mt-1" />
      {ctx.kind === 'daily' ? (
        <div>
          <div className="grid grid-cols-4 text-center">
            {[[stats.played, 'Played'], [stats.played ? Math.round((stats.wins / stats.played) * 100) : 0, 'Win %'], [ctx.streak ?? 0, 'Streak'], [stats.wins ? (stats.totalWinGuesses / stats.wins).toFixed(1) : '–', 'Avg tries']].map(([v, l]) => (
              <div key={l as string}><div className="font-display text-3xl font-black leading-none tabular-nums">{v}</div><div className="label mt-1 !text-[9px]">{l}</div></div>))}
          </div>
          <div className="mt-4 space-y-1">{stats.distribution.map((c, i) => (
            <div key={i} className="mono flex items-center gap-2 text-[11px]"><span className="w-3 text-mute">{i < MAX_ATTEMPTS ? i + 1 : '×'}</span>
              <div className={`h-4 border-2 border-ink px-1 text-right leading-[12px] ${i === (won ? rec.guesses.length - 1 : MAX_ATTEMPTS) ? 'bg-accent text-onaccent' : 'bg-soft'}`} style={{ width: `${Math.max(9, (c / maxD) * 100)}%` }}>{c}</div></div>))}</div>
          <p className="label mt-4 text-center">Next daily in <b className="mono text-sm font-medium tracking-normal text-ink">{formatCountdown(left)}</b></p>
        </div>
      ) : (
        <p className="mono text-center text-sm">Endless: <b>{endless.solved}</b> solved of {endless.played} · run <b>{endless.currentRun}</b> · best <b>{endless.bestRun}</b></p>
      )}
      <AdSlot pro={pro} className="mt-4" />
      <button onClick={onMore} className="btn btn-ink mt-3 h-12 w-full">{moreLabel}<Icon n="arrow" /></button>
    </Modal>
  );
}
