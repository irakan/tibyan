// Reader settings, kept in localStorage so they apply before the first paint (see the inline script in
// app.html, which reads the same key). Progress and bookmarks live in IndexedDB (user/db.ts).
import { themeColors } from '#lib/config.ts';

export type Theme = 'system' | 'light' | 'dark';
export type View = 'flow' | 'page';

export type Settings = {
  theme: Theme;
  /** multiplies the size of the explanation and the interface's reading text (--r): 1 = default, up to 3 (300 %) */
  scale: number;
  /** multiplies the size of the Quran text (--q), on the same steps */
  quranScale: number;
  view: View;
  reciter: number;
  speed: number;
  /** follow the recitation: auto-scroll and auto-turn pages */
  follow: boolean;
  /** long explanations open with every point unfolded («افتح الكل دائمًا») */
  openAll: boolean;
  /** the mushaf pages in the tajweed colours; off: one ink, like the King Fahd Complex's standard print */
  tajweed: boolean;
  /** on a wide screen the mushaf shows two facing pages; off: one page, as wide as it reads well (larger text) */
  spread: boolean;
};

export const SCALES = [0.85, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5, 3] as const;
export const SPEEDS = [0.75, 1, 1.25, 1.5] as const;
export const DEFAULT_RECITER = 7;
export const STORAGE_KEY = 'tibyan:settings';

export const defaults: Settings = {
  theme: 'system',
  scale: 1,
  quranScale: 1,
  view: 'flow',
  reciter: DEFAULT_RECITER,
  speed: 1,
  follow: true,
  openAll: false,
  tajweed: false,
  spread: true,
};

const allowed: Record<string, readonly unknown[]> = {
  theme: ['system', 'light', 'dark'],
  scale: SCALES,
  quranScale: SCALES,
  view: ['flow', 'page'],
  speed: SPEEDS,
  follow: [true, false],
  openAll: [true, false],
  tajweed: [true, false],
  spread: [true, false],
};

/** The valid settings in `raw` (from storage or an imported file); anything else is dropped, never applied. */
export function validSettings(raw: unknown): Partial<Settings> {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k in allowed) if (allowed[k]!.includes(r[k])) out[k] = r[k];
  if (Number.isInteger(r['reciter']) && (r['reciter'] as number) > 0) out['reciter'] = r['reciter'];
  // settings saved before the Quran had its own size: the one size the reader chose applied to both
  if (out['scale'] !== undefined && out['quranScale'] === undefined) out['quranScale'] = out['scale'];
  return out as Partial<Settings>;
}

function read(): Settings {
  if (typeof localStorage === 'undefined') return { ...defaults };
  try {
    return { ...defaults, ...validSettings(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')) };
  } catch {
    return { ...defaults };
  }
}

export const settings: Settings = $state(read());

/** Resolves «system» against the OS preference. */
export function resolvedTheme(theme: Theme): 'light' | 'dark' {
  if (theme !== 'system') return theme;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * The page's colour scheme, and the browser bar's colour, for the theme shown. A theme chosen by hand is declared
 * «only» that one: Android browsers that darken websites by themselves (Samsung Internet, Chrome's «darken websites»)
 * leave a page alone that says «only light», and darken one that says «light». app.html does the same before the first
 * paint.
 */
function applyScheme(theme: Theme, shown: 'light' | 'dark'): void {
  const root = document.documentElement;
  root.toggleAttribute('data-theme-chosen', theme !== 'system');
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme === 'system' ? 'light dark' : `only ${shown}`);
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
    const own = m.getAttribute('media')?.includes('dark') ? themeColors.dark : themeColors.light;
    m.setAttribute('content', theme === 'system' ? own : themeColors[shown]);
  }
}

/** Applies the settings to <html> and saves them. Called from an effect in the root layout. */
export function applySettings(s: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme(s.theme);
  applyScheme(s.theme, root.dataset.theme as 'light' | 'dark');
  root.style.setProperty('--r', String(s.scale));
  root.style.setProperty('--q', String(s.quranScale));
  // from 200 %, short runs that never break (references, quoted Quran words) may break, so nothing scrolls sideways
  root.classList.toggle('big-text', s.scale >= 2 || s.quranScale >= 2);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // storage full or blocked: the settings still apply for this visit
  }
}
