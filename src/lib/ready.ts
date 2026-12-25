// The first screen. "The main content is on screen": deferred work (prefetching code, drawing what is hidden)
// waits for this, then for an idle moment, so it never competes with the first paint for the network or the main
// thread. And the Quran font against the first paint (quranFont, below).

let resolve: () => void = () => {};
const ready = new Promise<void>((r) => (resolve = r));

/** Called by whatever draws the screen's main content: the reader's text, a mushaf page, an explanation. */
export function contentReady(): void {
  resolve();
}

/** Runs `work` once the main content is drawn and the browser is idle. */
export function afterContent(work: () => void): void {
  void ready.then(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(work, { timeout: 3000 });
    else setTimeout(work, 300);
  });
}

/**
 * Resolves after the next frame is painted. A tap that leads to heavy work awaits this first, so its visual
 * response (a pressed state) reaches the screen within a frame (INP), and the work follows.
 */
export function afterPaint(): Promise<void> {
  return new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
}

// Digital Khatt, the font of the flowing text (161 KB), against the first paint and layout stability (app.css).
// The first Quran text drawn waits for the font a moment; if it is still on its way, the text is drawn in the
// metric-matched stand-in (html.dk-late) and the font takes over when the screen changes anyway: at the next
// navigation, or while the app is in the background. Never under the reader's eyes, so the text never jumps.
// With the service worker's cache (every visit after the first) the font is in at once: no stand-in.

/** how long the first Quran text waits for the font before the stand-in is used */
const FONT_GRACE = 150;

let font: 'unknown' | 'ready' | 'late' = 'unknown';
let fontArrived = false;

/** At a navigation (the screen changes anyway): the font replaces the stand-in if it has arrived. */
export function quranFontSwap(): void {
  if (font !== 'late' || !fontArrived) return;
  font = 'ready';
  document.documentElement.classList.remove('dk-late');
}

/** Awaited before Quran text is first drawn: resolves when it can be drawn, in the font or in the stand-in. */
export async function quranFont(): Promise<void> {
  if (font !== 'unknown') return;
  const loading = document.fonts.load('1em DK').then(
    () => void (fontArrived = true),
    () => {},
  );
  await Promise.race([loading, new Promise((r) => setTimeout(r, FONT_GRACE))]);
  if (font !== 'unknown') return;
  if (fontArrived) {
    font = 'ready';
    return;
  }
  font = 'late';
  document.documentElement.classList.add('dk-late');
  document.addEventListener('visibilitychange', () => document.hidden && quranFontSwap());
}
