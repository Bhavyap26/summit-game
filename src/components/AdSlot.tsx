import { useEffect, useRef } from 'react';
import { ADSENSE_CLIENT_ID, ADSENSE_SLOT_ID, ADS_CONFIGURED, IS_PORTAL_BUILD } from '../config/monetization';

declare global { interface Window { adsbygoogle?: unknown[] } }
let scriptAdded = false;

/** Hidden for Pro users and portal builds. Shows a placeholder until AdSense IDs are configured. */
export function AdSlot({ pro, slot = ADSENSE_SLOT_ID, className = '' }: { pro: boolean; slot?: string; className?: string }) {
  const pushed = useRef(false);
  const live = !pro && !IS_PORTAL_BUILD && ADS_CONFIGURED;
  useEffect(() => {
    if (!live) return;
    if (!scriptAdded) {
      scriptAdded = true;
      const s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous';
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`;
      document.head.appendChild(s);
    }
    if (!pushed.current) { pushed.current = true; try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* blocked */ } }
  }, [live]);
  if (pro || IS_PORTAL_BUILD) return null;
  if (!live) return <div data-testid="ad-slot" className={`hatch label grid h-[50px] shrink-0 place-items-center rounded-lg border-2 border-dashed border-mute/60 !text-[9px] ${className}`}>Advertisement</div>;
  return <div data-testid="ad-slot" className={`min-h-[50px] shrink-0 overflow-hidden ${className}`}>
    <ins className="adsbygoogle block" style={{ display: 'block' }} data-ad-client={ADSENSE_CLIENT_ID} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
  </div>;
}
