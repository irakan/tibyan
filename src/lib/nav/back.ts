// The way back (the owner's rule, 2027-01-02: going deep, «رجوع» must retrace every step). The arrow on a screen's bar
// does what the phone's Back does: every history entry the app opens remembers the screen it was opened from
// (`page.state.opener`, set by the root layout, kept through a reload), and the arrow goes Back to it, under that
// screen's name. Only a screen opened from outside the app (a shared link, a bookmark, a new tab) goes to its parent
// instead. An arrow that always led to its parent added an entry each time: «الفهرس» from a list, then the
// phone's Back, went forward to the list again; and a verse opened from the index led to its surah, a screen the
// reader had never seen.
import { page } from '$app/state';

export type Opener = { href: string; label: string };
export type Way = { href: string; label: string; aria?: string; onclick?: (e: MouseEvent) => void };

/** Back, for a click on the arrow: a click that opens a new tab keeps the link's own address */
export function goBack(e: MouseEvent): void {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  history.back();
}

/** the bar's way back: to the screen this one was opened from, named, else to `parent` */
export function wayBack(parent: Way): Way {
  const o = page.state.opener;
  return o ? { href: o.href, label: o.label, aria: `رجوع إلى ${o.label}`, onclick: goBack } : parent;
}

/** the state for a navigation that replaces this entry: it keeps the entry's opener, or marks that there is none, so
 *  the root layout does not take the replaced screen for one */
export const held = (state: App.PageState = page.state): App.PageState => ({ ...state, opener: state.opener ?? null });
