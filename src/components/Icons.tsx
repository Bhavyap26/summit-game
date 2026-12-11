const D = {
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.4a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1 .9-1 1.6M12 16.8v.01',
  sound: 'M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  mute: 'M4 9v6h4l5 4V5L8 9H4zM17 9.5l5 5M22 9.5l-5 5',
  flame: 'M12 3c.8 3.2 5 5 5 10a5 5 0 0 1-10 0c0-2 .8-3.2 2-4.2 0 2 .9 3 2 3-.4-3-.6-6 1-8.8z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  close: 'M6 6l12 12M18 6L6 18',
  share: 'M12 15V3m0 0L8 7m4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  check: 'M5 12.5l4.5 4.5L19 7',
  up: 'M12 19V5m0 0-6 6m6-6 6 6',
  down: 'M12 5v14m0 0 6-6m-6 6-6-6',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  play: 'M7 4l13 8-13 8z',
  infinity: 'M6.5 8.5c-2.5 0-4 1.6-4 3.5s1.5 3.5 4 3.5c4 0 7-7 11-7 2.5 0 4 1.6 4 3.500s-1.5 3.5-4 3.500c-4 0-7-3.5-11-3.500z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  arrow: 'M5 12h14m0 0-6-6m6 6-6 6',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 20h8',
} as const;

export type IconName = keyof typeof D;

export function Icon({ n, className = 'size-4' }: { n: IconName; className?: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden><path d={D[n]} /></svg>;
}

export function Logo({ className = 'size-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <path d="M2 35 15 11l7 11 4-6 12 19z" fill="var(--ink)" />
      <path d="M15 11l-4.6 8.5 4.1 2.5 3.5-3.200z" fill="var(--card)" />
      <path d="M26 16V4l8 3.500L26 11" fill="var(--accent)" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M26 16V4" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Trig-point survey marker: triangle in a circle. */
export function Survey({ className = 'size-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="16" cy="16" r="12" /><path d="M16 8l7 12H9z" /><circle cx="16" cy="17" r="1.2" fill="currentColor" />
    </svg>
  );
}
