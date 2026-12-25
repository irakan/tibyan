// Word highlighting with the CSS Custom Highlight API: paint only, never layout (research §1.5).
// Every place that draws Quran words gives each word span the id `${display}${s}:${a}:${p}`, so finding a
// word is one getElementById per display: O(1) DOM work per word tick, whatever the length of the surah.
// Without the API, a data attribute is toggled instead (paint-only CSS, see app.css).

export type HighlightName = 'recite' | 'explain';
/** f = flowing view, m = mushaf page, x = the verse at the top of the explanation */
const DISPLAYS = ['f', 'm', 'x'] as const;

const api = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
const active = new Map<HighlightName, string[]>();
const marked = new Map<HighlightName, Element[]>();

export const wordId = (display: (typeof DISPLAYS)[number], key: string) => `${display}${key}`;

function elements(keys: string[]): Element[] {
  const out: Element[] = [];
  for (const key of keys) {
    for (const d of DISPLAYS) {
      const el = document.getElementById(d + key);
      if (el) out.push(el);
    }
  }
  return out;
}

function apply(name: HighlightName): void {
  const els = elements(active.get(name) ?? []);
  if (api) {
    let h = CSS.highlights.get(name);
    if (!h) {
      h = new Highlight();
      CSS.highlights.set(name, h);
    }
    h.clear();
    for (const el of els) h.add(new StaticRange({ startContainer: el, startOffset: 0, endContainer: el, endOffset: el.childNodes.length }));
    return;
  }
  for (const el of marked.get(name) ?? []) el.removeAttribute(`data-hl-${name}`);
  for (const el of els) el.setAttribute(`data-hl-${name}`, '');
  marked.set(name, els);
}

/** Highlights these word keys ("s:a:p") in every display that shows them. */
export function highlightWords(name: HighlightName, keys: string[]): void {
  if (typeof document === 'undefined') return;
  active.set(name, keys);
  apply(name);
}

/** Re-resolves the highlighted words after a display renders new words (a page turn, a new verse). */
export function refreshHighlights(): void {
  if (typeof document === 'undefined') return;
  for (const name of active.keys()) apply(name);
}
