// Back to a screen whose lists arrive after it (the index, search): the browser puts the page back where it was
// before the lists are drawn, when it is still too short, and it lands at the top. The screen keeps its place under
// its address, which says what it shows (the tab, the list, the open group, the words searched), and this scrolls
// there as soon as the page is long enough. It gives up when the reader moves first (a touch, the wheel, a key), when
// the screen changes, or after a few seconds, so it never pulls the page from under them, nor scrolls the next screen
// to this one's place. (Not SvelteKit's `snapshot()`: it names a screen from the call's stack, code that every first
// load would pay for.)
import { afterNavigate, beforeNavigate } from '$app/navigation';

const GIVE_UP = 4000;
const INPUT = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

export function restoreScroll(y: number): void {
  if (!(y > 0)) return;
  const root = document.documentElement;
  const here = location.pathname + location.search;
  const stop = () => {
    watch.disconnect();
    clearTimeout(timer);
    for (const t of INPUT) removeEventListener(t, stop, true);
  };
  const place = () => {
    if (location.pathname + location.search !== here) return stop();
    if (root.scrollHeight - innerHeight < y - 1) return;
    scrollTo({ top: y, behavior: 'instant' });
    stop();
  };
  const watch = new ResizeObserver(place);
  const timer = setTimeout(stop, GIVE_UP);
  for (const t of INPUT) addEventListener(t, stop, { capture: true, passive: true });
  watch.observe(document.body);
  place();
}

const key = () => `tibyan:y:${location.pathname}${location.search}`;
const reloaded = () => (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';

/** Called as a screen starts: keeps its place when the reader leaves it, and puts it back on Back, Forward or a reload
 *  (a screen opened afresh starts at its top). The address is the one the screen last arrived at: on Back and Forward
 *  the browser has already moved to the next address when the leaving is announced. */
export function keepScroll(): void {
  // set on arrival, in the browser (the page is also drawn ahead, on the server, where there is no address bar)
  let at = '';
  beforeNavigate(() => {
    if (!at) return;
    try {
      sessionStorage.setItem(at, String(Math.round(scrollY)));
    } catch {
      // storage refused (a private window's quota): the screen comes back at its top, as before
    }
  });
  afterNavigate(({ type }) => {
    at = key();
    if (type !== 'popstate' && !(type === 'enter' && reloaded())) return;
    let y = 0;
    try {
      y = Number(sessionStorage.getItem(at));
    } catch {
      return;
    }
    restoreScroll(y);
  });
}
