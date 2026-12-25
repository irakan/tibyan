// QCF V4 page fonts (1441H): one font per mushaf page, loaded on demand with the FontFace API.
// font-display: block, and the page is drawn only once its font is ready, so wrong glyphs never show.
// The files are COLR v0 + CPAL with six palettes of 16 entries: 0 (tajweed, light), 1 (tajweed, dark), 3 and 4 (one
// ink, light and dark; entries 10–12 keep the ornaments' colours). The page is drawn in one ink by default, like the
// King Fahd Complex's standard print: palettes 3/4 with every entry set to the theme's ink and the ornaments' pale
// fill (12) to the paper. The setting «ألوان التجويد» turns on palettes 0/1, with their black or white text entries
// (0, 13, 14) set to the theme's ink.
import { pageFamily } from './render.ts';
import { PAGES } from './types.ts';

const loads = new Map<number, Promise<void>>();

export function loadPageFont(p: number): Promise<void> {
  let job = loads.get(p);
  if (!job) {
    const face = new FontFace(pageFamily(p), `url(/fonts/qcf/p${p}.woff2) format('woff2')`, { display: 'block' });
    document.fonts.add(face);
    job = face.load().then(
      () => undefined,
      (e: unknown) => {
        loads.delete(p);
        document.fonts.delete(face);
        throw e;
      },
    );
    loads.set(p, job);
  }
  return job;
}

export const isPageFontReady = (p: number) => document.fonts.check(`16px ${pageFamily(p)}`) && loads.has(p);

/** Warms the neighbours of page p (the next two when reading forward), ignoring failures. */
export function warmNeighbours(p: number): void {
  for (const n of [p + 1, p - 1, p + 2]) if (n >= 1 && n <= PAGES) loadPageFont(n).catch(() => {});
}

let palettesInstalled = false;

// the two themes' paper and ink (app.css --paper and --ink): font palettes take literal colours only
const PAPER = { day: '#f5f5f5', night: '#161616' };
const INK = { day: '#1e1e1e', night: '#d4d4d4' };

type PagePalette = 'qcf-ink-day' | 'qcf-ink-night' | 'qcf-tj-day' | 'qcf-tj-night';
/** every palette entry in ink, but the page's paper entry (12) */
const all = (ink: string, paper: string) => Array.from({ length: 16 }, (_, i) => `${i} ${i === 12 ? paper : ink}`).join(', ');

/** The four @font-palette-values rules naming every page family, added once (no CSS bytes shipped for them). PageView
 *  picks one by theme and the tajweed setting. */
export function installPagePalettes(): void {
  if (palettesInstalled) return;
  palettesInstalled = true;
  const families = Array.from({ length: PAGES }, (_, i) => pageFamily(i + 1)).join(', ');
  const rule = (name: PagePalette, base: number, overrides: string) =>
    `@font-palette-values --${name} { font-family: ${families}; base-palette: ${base}; override-colors: ${overrides}; }`;
  const style = document.createElement('style');
  style.textContent = [
    rule('qcf-ink-day', 3, all(INK.day, PAPER.day)),
    rule('qcf-ink-night', 4, all(INK.night, PAPER.night)),
    rule('qcf-tj-day', 0, `0 ${INK.day}, 13 ${INK.day}, 14 ${INK.day}`),
    rule('qcf-tj-night', 1, `0 ${INK.night}, 13 ${INK.night}, 14 ${INK.night}`),
  ].join('\n');
  document.head.append(style);
}
