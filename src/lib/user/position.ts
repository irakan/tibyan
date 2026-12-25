// The reading position (D11), saved as the reader moves. localStorage: small, and readable synchronously.
import { isVerse } from '../quran/surahs.ts';
import type { View } from '../settings.svelte.ts';

/** `ex`: the place is in the verse's explanation (opened last and not closed), so «تابع القراءة» opens it again */
export type Position = { s: number; a: number; view: View; at: number; ex?: true };
const KEY = 'tibyan:position';

/** The saved position, if it names a real verse (storage can hold anything: an old version's, an import's). */
export function readPosition(): Position | null {
  flushPosition();
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Position | null;
    if (!p || !isVerse(p.s, p.a)) return null;
    return { s: p.s, a: p.a, view: p.view === 'page' ? 'page' : 'flow', at: Number.isFinite(p.at) ? p.at : 0, ...(p.ex === true ? { ex: true as const } : {}) };
  } catch {
    return null;
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
let pending: Position | null = null;

/**
 * Saves the position at most every 500 ms while reading. One not yet written is written before it is read, and
 * when the page is left or hidden, so a reader who moves and leaves at once keeps the place.
 */
export function savePosition(p: Omit<Position, 'at'>): void {
  clearTimeout(timer);
  pending = { ...p, at: Date.now() };
  timer = setTimeout(flushPosition, 500);
}

function flushPosition(): void {
  clearTimeout(timer);
  if (pending) writePosition(pending);
  pending = null;
}

if (typeof window !== 'undefined') {
  addEventListener('pagehide', flushPosition);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPosition();
  });
}

export function writePosition(p: Position): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // storage full or blocked: reading goes on, only the place is not kept
  }
}

const EXPLAINED = 'tibyan:explained';

/** The last verse whose explanation was read: the reader marks it, so the reader finds where they were. */
export function readExplained(): { s: number; a: number } | null {
  try {
    const p = JSON.parse(localStorage.getItem(EXPLAINED) ?? 'null') as { s: number; a: number } | null;
    return p && isVerse(p.s, p.a) ? { s: p.s, a: p.a } : null;
  } catch {
    return null;
  }
}

/** Reading through explanations moves the reading place too (D11, red-team U1-1), and marks the verse. */
export function saveExplained(s: number, a: number, view: View): void {
  savePosition({ s, a, view, ex: true });
  try {
    localStorage.setItem(EXPLAINED, JSON.stringify({ s, a }));
  } catch {
    // storage full or blocked: only the mark is lost
  }
}
