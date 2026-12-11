import { MAX_ATTEMPTS, sumOf, type Puzzle } from './puzzle';

export interface Guess {
  cols: number[];
  sum: number;
  /** marks[row] — true when that row's tile is part of the solution. */
  marks: boolean[];
}

export type GameStatus = 'playing' | 'won' | 'lost';

export interface GameRecord {
  guesses: Guess[];
  status: GameStatus;
  /** Epoch ms of the first tile tap (timer start). */
  startedAt: number | null;
  /** Total solve time in ms once finished. */
  elapsedMs: number | null;
  /** Rows revealed with a hint. */
  hinted?: number[];
}

export const emptyRecord = (): GameRecord => ({ guesses: [], status: 'playing', startedAt: null, elapsedMs: null });

export function evaluateGuess(puzzle: Puzzle, cols: number[]): Guess {
  return {
    cols: cols.slice(),
    sum: sumOf(puzzle.grid, cols),
    marks: cols.map((c, r) => puzzle.solution[r] === c),
  };
}

export function applyGuess(puzzle: Puzzle, rec: GameRecord, cols: number[], now = Date.now()): GameRecord {
  const guess = evaluateGuess(puzzle, cols);
  const guesses = [...rec.guesses, guess];
  const won = guess.sum === puzzle.target;
  const status: GameStatus = won ? 'won' : guesses.length >= MAX_ATTEMPTS ? 'lost' : 'playing';
  const startedAt = rec.startedAt ?? now;
  return { guesses, status, startedAt, elapsedMs: status === 'playing' ? null : now - startedAt, hinted: rec.hinted };
}

/** Knowledge the player has earned from previous guesses. */
export interface Knowledge {
  /** lockedCol[row] = confirmed column, or null. */
  lockedCol: (number | null)[];
  /** "r-c" keys of tiles proven NOT to be in the solution. */
  eliminated: Set<string>;
}

export function deriveKnowledge(puzzle: Puzzle, guesses: Guess[], hinted: number[] = []): Knowledge {
  const lockedCol: (number | null)[] = Array(puzzle.size).fill(null);
  for (const r of hinted) lockedCol[r] = puzzle.solution[r];
  const eliminated = new Set<string>();
  for (const g of guesses) {
    g.cols.forEach((c, r) => {
      if (g.marks[r]) lockedCol[r] = c;
      else eliminated.add(`${r}-${c}`);
    });
  }
  return { lockedCol, eliminated };
}

/** Initial selection for a new attempt: carry over locked rows. */
export function initialSelection(k: Knowledge): (number | null)[] {
  return k.lockedCol.slice();
}

/**
 * Select tile (row, col). Replaces the row's previous pick and frees the
 * column from any other (unlocked) row so the one-per-column rule holds.
 */
export function toggleTile(sel: (number | null)[], k: Knowledge, row: number, col: number): (number | null)[] | null {
  if (k.lockedCol[row] !== null) return null; // row is locked
  const lockedElsewhere = k.lockedCol.some((c, r) => r !== row && c === col);
  if (lockedElsewhere) return null; // column owned by a locked row
  const next = sel.slice();
  if (next[row] === col) { next[row] = null; return next; }
  next.forEach((c, r) => { if (r !== row && c === col) next[r] = null; });
  next[row] = col;
  return next;
}

export function isComplete(sel: (number | null)[]): sel is number[] {
  return sel.every((c) => c !== null);
}

/** 3 stars: solved in ≤2 guesses. 2: ≤4. 1: anything else. A hint costs a star (min 1). */
export const starsOf = (rec: GameRecord) => (rec.status !== 'won' ? 0 : Math.max(1, (rec.guesses.length <= 2 ? 3 : rec.guesses.length <= 4 ? 2 : 1) - (rec.hinted?.length ? 1 : 0)));
