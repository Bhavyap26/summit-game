import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icons';

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      const all = document.querySelectorAll('[role=dialog]');
      if (e.key === 'Escape' && all[all.length - 1] === ref.current) onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex animate-fade items-end justify-center bg-black/60 sm:items-center sm:p-4" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="card relative max-h-[92dvh] w-full max-w-md animate-sheet overflow-y-auto !rounded-b-none p-5 pt-4 !shadow-[0_-4px_0_var(--shadow)] sm:!rounded-b-xl sm:!shadow-[5px_5px_0_var(--shadow)]">
        <button onClick={onClose} aria-label="Close" className="btn btn-ghost absolute right-3 top-3 size-9 !shadow-none"><Icon n="close" /></button>
        {children}
      </div>
    </div>
  );
}
