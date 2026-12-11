import { Component, type ReactNode } from 'react';

const KEYS = ['summit:v1', 'summit:crux:v2', 'summit:meta:v1'];

/** Last line of defence: a render crash shows a recovery screen instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error('SUMMIT crashed:', error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="app grid h-dvh place-items-center p-6 text-center">
        <div className="card max-w-sm p-6">
          <h1 className="font-display text-3xl font-black italic">Something slipped.</h1>
          <p className="mt-2 text-sm font-semibold text-ink/80">The game hit an unexpected error. Reloading usually fixes it. If it keeps happening, resetting clears your saved progress on this device.</p>
          <button onClick={() => location.reload()} className="btn btn-accent mt-4 h-12 w-full">Reload</button>
          <button onClick={() => { if (confirm('Erase all SUMMIT progress on this device?')) { try { KEYS.forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } location.reload(); } }} className="label mt-4 underline">Reset saved data</button>
        </div>
      </div>
    );
  }
}
