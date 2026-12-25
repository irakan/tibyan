// Moving between the reader and the explanation (research §4: Back closes what a tap opened;
// verse-to-verse moves replace the history entry instead of piling it up).
import { goto } from '$app/navigation';
import { afterPaint } from '../ready.ts';

export const readerHref = (s: number, a?: number | null) => (a && a > 1 ? `/${s}?a=${a}` : `/${s}`);

/** A tap on a verse: a new history entry, so Back returns to the same spot in the mushaf. `point`: open there. */
export async function openExplanation(s: number, a: number, point?: string): Promise<void> {
  await afterPaint();
  return goto(`/${s}/${a}${point ? `#${point}` : ''}`, { reset: false, state: { fromReader: true } });
}

/** The previous/next verse, or following the recitation: replaces the entry. */
export function moveExplanation(s: number, a: number, state: App.PageState): Promise<void> {
  return goto(`/${s}/${a}`, { replace: true, reset: false, state });
}

/**
 * Back to the reader. Going Back returns to the reader's history entry, which still names the verse first
 * opened: the reader then moves to the last verse explained (Reader.svelte, red-team U1-1).
 */
export function closeExplanation(s: number, a: number, state: App.PageState): void {
  if (state.fromReader && !state.from) history.back();
  else void goto(readerHref(s, a), { replace: true, reset: false });
}

/** The reader's own position as the user reads or turns pages (no new history entry). */
export function moveReader(s: number, a: number): Promise<void> {
  return goto(readerHref(s, a), { replace: true, reset: false });
}
