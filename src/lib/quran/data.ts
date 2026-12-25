// Loads the static JSON under /content/ once per session. The service worker caches it for offline use.
// - A missing file (404, or a host's HTML page where JSON was expected) is `null`: content not prepared yet.
// - A failed request is an OfflineError; one turned away by the host's sign-in (expired session) a SignInError.
// - A file that does not parse is dropped from the caches and fetched once more (a bad copy must not stick).
import type { Meta, PageLayout, Surah, Verse } from './types.ts';
import type { HardWord, SurahIntro, SurahSources, VerseContent, VerseSources } from '../content/schema.ts';

export class OfflineError extends Error {
  readonly url: string;
  constructor(url: string) {
    super(`unavailable offline: ${url}`);
    this.url = url;
  }
}

/** The site's sign-in (e.g. Cloudflare Access) has expired: a reload leads to it. */
export class SignInError extends Error {}

const pending = new Map<string, Promise<unknown>>();
const ready = new Map<string, unknown>();

const turnedAway = (r: Response) => r.type === 'opaqueredirect' || r.status === 401 || r.status === 403;

async function request<T>(url: string, parse: (r: Response) => Promise<T>, json: boolean): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    // offline, or a redirect to the sign-in page on another origin (which fetch refuses): ask once more without
    // following redirects to tell them apart
    const again = navigator.onLine ? await fetch(url, { redirect: 'manual', cache: 'no-store' }).catch(() => null) : null;
    throw again && turnedAway(again) ? new SignInError(url) : new OfflineError(url);
  }
  if (turnedAway(res) || (res.redirected && new URL(res.url).origin !== location.origin)) throw new SignInError(url);
  if (res.status === 404 || (json && !res.headers.get('content-type')?.includes('json'))) return null;
  if (!res.ok) throw new OfflineError(url);
  return parse(res);
}

/** Drops a copy that does not parse from every cache, so the next request goes to the network. */
async function forget(url: string): Promise<void> {
  if (typeof caches === 'undefined') return;
  await Promise.all((await caches.keys()).map(async (name) => (await caches.open(name)).delete(url)));
}

async function fetchParsed<T>(url: string, parse: (r: Response) => Promise<T>, json: boolean): Promise<T | null> {
  try {
    return await request(url, parse, json);
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
    await forget(url);
    return request(url, parse, json);
  }
}

function load<T>(url: string, parse?: (r: Response) => Promise<T>): Promise<T | null> {
  let p = pending.get(url) as Promise<T | null> | undefined;
  if (!p) {
    p = fetchParsed(url, parse ?? ((r) => r.json() as Promise<T>), !parse).then(
      (v) => {
        ready.set(url, v);
        return v;
      },
      (e: unknown) => {
        pending.delete(url);
        throw e;
      },
    );
    pending.set(url, p);
  }
  return p;
}

async function required<T>(url: string): Promise<T> {
  const v = await load<T>(url);
  if (v === null) throw new Error(`missing ${url}`);
  return v;
}

const surahUrl = (s: number) => `/content/quran/surah-${s}.json`;

export const loadSurah = (s: number) => required<Surah>(surahUrl(s));
export const loadPage = (p: number) => required<PageLayout>(`/content/quran/page-${p}.json`);
export const loadMeta = () => required<Meta>('/content/quran/meta.json');
export const loadContent = (s: number, a: number) => load<VerseContent>(`/content/verses/${s}/${a}.json`);
export const loadSources = (s: number, a: number) => load<VerseSources>(`/content/sources/${s}/${a}.json`);
export const loadIntro = (s: number) => load<SurahIntro>(`/content/surahs/${s}.json`);
export const loadIntroSources = (s: number) => load<SurahSources>(`/content/sources/${s}/intro.json`);
/** Glosses of a surah's hard words by verse key (content/hardwords/{s}.json); {} when there are none. */
export const loadHardWords = async (s: number) => (await load<Record<string, HardWord[]>>(`/content/hardwords/${s}.json`)) ?? {};
/**
 * A file under /content/ by name, null when it is not there: the card files (people, communities, places, stories),
 * which the explanation loads once it is on screen (explain/names.ts), and a verse's lists (fihris/verse-lists/…)
 */
export const loadFile = <T>(name: string) => load<T>(`/content/${name}.json`);
export const loadText = (url: string) => load<string>(url, (r) => r.text());
/** A file of the browse index (content/fihris.ts): fihris/index.json, fihris/tag/reason.json, … */
export const loadFihris = <T>(rel: string) => required<T>(`/content/fihris/${rel}`);
/** A file the search builds with the app (search/explained.ts): search/ex.json, search/ex-2-4.json, search/dk-2.json */
export const loadSearch = <T>(rel: string) => required<T>(`/content/search/${rel}`);

/** A surah already loaded this session, for synchronous rendering. */
export const peekSurah = (s: number) => ready.get(surahUrl(s)) as Surah | undefined;

export async function loadVerse(s: number, a: number): Promise<Verse> {
  const verse = (await loadSurah(s)).verses[a - 1];
  if (!verse) throw new RangeError(`no verse ${s}:${a}`);
  return verse;
}
