import { useSyncExternalStore } from 'react';
import { msUntilNextDay, todayLocal } from './date';

/**
 * Live "what is today's date for this player" that updates AT local midnight while the game is open,
 * and re-checks when the tab wakes up (timers are paused while a phone sleeps, and clocks/time zones can change).
 */
let current = todayLocal(), timer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
function check() { const n = todayLocal(); if (n !== current) { current = n; subs.forEach((f) => f()); } schedule(); }
function schedule() { clearTimeout(timer); timer = setTimeout(check, Math.max(1000, Math.min(msUntilNextDay() + 300, 30000))); } // exact midnight, but never sleep >30s (covers clock changes)
const wake = () => { if (document.visibilityState !== 'hidden') check(); };
function subscribe(f: () => void) {
  if (!subs.size) { schedule(); document.addEventListener('visibilitychange', wake); window.addEventListener('focus', wake); }
  subs.add(f);
  return () => { subs.delete(f); if (!subs.size) { clearTimeout(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake); } };
}
export const useToday = () => useSyncExternalStore(subscribe, todayLocal, todayLocal);
