/**
 * Anonymous, first-party usage counting. OFF unless the build sets VITE_TELEMETRY_URL.
 * Sends only: event name, game mode, an optional campaign tag (from ?c=), and "days since this browser's first visit".
 * No user ID, cookie, IP storage or fingerprinting. Honors Do-Not-Track and Global Privacy Control.
 */
const BASE = (import.meta.env.VITE_TELEMETRY_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const CAMPAIGN = /^[a-z0-9]{3,20}$/;
const K_CAMP = 'summit:c', K_FIRST = 'summit:first', DAY = 86400000;

const optedOut = () => {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  return !BASE || n.doNotTrack === '1' || n.msDoNotTrack === '1' || (window as { doNotTrack?: string }).doNotTrack === '1' || n.globalPrivacyControl === true;
};

function context(): { c: string | null; d: number } {
  try {
    const now = Date.now(), today = new Date(now).toISOString().slice(0, 10);
    let first = localStorage.getItem(K_FIRST);
    if (!first) { first = today; localStorage.setItem(K_FIRST, first); }
    const fromUrl = new URLSearchParams(location.search).get('c');
    if (fromUrl && CAMPAIGN.test(fromUrl)) localStorage.setItem(K_CAMP, JSON.stringify({ c: fromUrl, t: now })); // first touch within 30 days wins
    let c: string | null = null;
    const saved = JSON.parse(localStorage.getItem(K_CAMP) ?? 'null');
    if (saved && typeof saved.c === 'string' && now - saved.t < 30 * DAY && CAMPAIGN.test(saved.c)) c = saved.c;
    const d = Math.max(0, Math.round((Date.parse(today) - Date.parse(first)) / DAY));
    return { c, d: Number.isFinite(d) ? d : 0 };
  } catch { return { c: null, d: 0 }; }
}

export type TrackEvent = 'visit' | 'start' | 'complete' | 'share';
export function track(e: TrackEvent, extra: { m?: 'grid' | 'crux'; k?: string; w?: 0 | 1 } = {}) {
  if (optedOut()) return;
  try {
    const { c, d } = context();
    const body = JSON.stringify({ e, c, d, v: (import.meta.env.VITE_BUILD as string | undefined) ?? '', ...extra });
    if (!(navigator.sendBeacon && navigator.sendBeacon(`${BASE}/e`, new Blob([body], { type: 'text/plain' })))) void fetch(`${BASE}/e`, { method: 'POST', body, keepalive: true, mode: 'no-cors' }).catch(() => {});
  } catch { /* analytics must never break the game */ }
}
