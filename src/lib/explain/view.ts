// Moving about inside an explanation: to a place below (a jump, «إلى آخر الشرح»), from a quote in the sheet to
// its words in the book's text («اعرضه في الكتاب»), and back to the sentence («العودة إلى الجملة»). Loaded with
// the parts that do these, not with the first frame.
import { tick } from 'svelte';
import type { Sentence } from '../content/schema.ts';
import type { Explain } from './state.svelte.ts';

/**
 * Scrolls to an element in the explanation. Sections below the first screen are laid out only near the viewport
 * (.defer-layout), so their heights are estimates: lay everything out for the jump (.laid-out), then go back to
 * deferred layout, which keeps the real sizes.
 */
export async function bringIntoView(el: HTMLElement, block: ScrollLogicalPosition = 'center'): Promise<void> {
  const root = el.closest<HTMLElement>('article') ?? document.body;
  root.classList.add('laid-out');
  el.scrollIntoView({ block });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  root.classList.remove('laid-out');
}

/** Selects the sentence, opens the source block of one of its citations, and scrolls the span into view. */
export async function reveal(ex: Explain, id: string, sentence: Sentence, seg: string, from: HTMLElement): Promise<void> {
  if (ex.active !== id) ex.select(id, sentence);
  await ex.showOriginals();
  ex.open[seg] = true;
  ex.returnTo = from;
  await tick();
  const target =
    document.querySelector<HTMLElement>(`[data-seg="${CSS.escape(seg)}"] .cite.strong`) ??
    document.querySelector<HTMLElement>(`[data-seg="${CSS.escape(seg)}"]`);
  if (target) await bringIntoView(target);
}

/** Back to the sentence a quote was revealed from, with focus on it. */
export function back(ex: Explain): void {
  const el = ex.returnTo;
  ex.returnTo = null;
  if (!el) return;
  if (!el.hasAttribute('tabindex')) el.tabIndex = -1; // a sentence is not a tab stop, but takes focus back
  el.focus({ preventScroll: true });
  void bringIntoView(el);
}
