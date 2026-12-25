// Folding (D68, spec §5) and the reader's place in a verse (spec §7), and going to a question or a section
// («في هذه الآية», the contents, a deep link, a disputed hard word). Loaded with the sections drawn after the first
// frame (Rest.svelte), so none of it is first-load code.
// A long verse starts with every question closed, a short one with every question open; «افتح الكل» makes every
// verse start open on this device (settings.openAll), «أغلق الكل» undoes it. A verse the reader has been in opens as
// they left it: the questions they had open, kept per verse on the device, with the question they were at.
import { tick } from 'svelte';
import { settings } from '../settings.svelte.ts';
import type { Explain } from './state.svelte.ts';
import { bringIntoView } from './view.ts';

const PLACES = 'tibyan:places';
/** the verses whose place is kept: the most recent ones */
const KEEP = 300;
export type Place = { at: string | null; open: string[] };

function places(): Record<string, Place> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PLACES) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, Place>) : {};
  } catch {
    return {};
  }
}

/** Where the reader was in a verse: the question nearest the top, and the questions open. */
export function readPlace(key: string): Place | null {
  const p = places()[key];
  return p && Array.isArray(p.open) && (p.at === null || typeof p.at === 'string') ? p : null;
}

/** Keeps the reader's place in this verse (the most recent verses only). */
export function savePlace(key: string, place: Place): void {
  const all = places();
  delete all[key];
  all[key] = place;
  const keys = Object.keys(all);
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP))) delete all[k];
  try {
    localStorage.setItem(PLACES, JSON.stringify(all));
  } catch {
    // storage blocked or full: the place is simply not kept
  }
}

/** Every question id of the content: `p3`, `l0`, `e1`. */
export function questionIds(ex: Explain): string[] {
  const c = ex.content;
  if (!c) return [];
  return [...c.points.map((_, i) => `p${i}`), ...c.lessons.map((_, i) => `l${i}`), ...c.eloquence.map((_, i) => `e${i}`)];
}

/** Which questions start open: as the reader left them, else all with «افتح الكل», else none on a long verse. */
export function initFolds(ex: Explain): void {
  const all = questionIds(ex);
  const kept = readPlace(ex.key);
  const open = new Set(kept ? kept.open : settings.openAll || !ex.long ? all : []);
  ex.opened = Object.fromEntries(all.map((id) => [id, open.has(id)]));
}

const keep = (ex: Explain, at?: string | null) =>
  savePlace(ex.key, { at: at === undefined ? (readPlace(ex.key)?.at ?? null) : at, open: Object.keys(ex.opened).filter((id) => ex.opened[id]) });

/** Opens or folds questions, kept as this verse's place. */
export function setOpen(ex: Explain, ids: string[], open: boolean): void {
  for (const id of ids) ex.opened[id] = open;
  keep(ex);
}

/** «افتح الكل» / «أغلق الكل»: every question of the verse, and how every verse starts from now on (this device). */
export function setAll(ex: Explain, open: boolean): void {
  settings.openAll = open;
  setOpen(ex, questionIds(ex), open);
}

/** The question nearest the top, as the reader scrolls (the scroll code calls it, at most every 400 ms). */
export const keepAt = (ex: Explain, at: string | null) => keep(ex, at);

/**
 * Goes to a section heading, a question or a view; a closed question opens first. The sections after the first
 * frame may still be on their way: they are waited for. Focus moves to the heading there (spec §7), so keyboard
 * and screen-reader users land where the eye does.
 */
export async function jump(ex: Explain, id: string): Promise<void> {
  if (!document.getElementById(id)) await ex.restCode;
  await tick();
  const pid = id.split('-v')[0]!;
  if (ex.opened[pid] === false) ex.opened[pid] = true;
  await tick();
  const el = document.getElementById(id);
  if (!el) return;
  // a view inside a fold of its own (the identifications of someone unnamed): the fold opens too
  for (let d = el.parentElement?.closest('details'); d; d = d.parentElement?.closest('details')) if (!d.open && !d.matches('.pt')) d.open = true;
  const heading = el.matches('h2, li') ? el : (el.querySelector<HTMLElement>('.q') ?? el);
  if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
  await bringIntoView(el, 'start');
  if (el.matches('.pt')) {
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1400);
  }
}
