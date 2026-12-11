export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
export const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
export const bool = (v: unknown, d = false) => (typeof v === 'boolean' ? v : d);
export const nums = (v: unknown, len: number) => Array.from({ length: len }, (_, i) => num(Array.isArray(v) ? v[i] : 0));
export const parseJSON = (raw: string | null): unknown => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };
