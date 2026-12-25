// Verses marked «فهمتُها» and bookmarks, mirrored in memory so every screen reads them synchronously.
// IndexedDB (db.ts) is the store of record; it is imported on first use so it never delays the first paint.
import { isVerse, parseKey } from '../quran/surahs.ts';
import type { Mark } from './db.ts';

/**
 * Verse key → time marked, with reactive reads: one version counter, bumped on every write. The collections are
 * small and rarely written, so this is all that svelte/reactivity's SvelteMap would do here, in far less code.
 */
class Marks {
  #map = new Map<string, number>();
  #version = $state(0);
  has(key: string): boolean {
    void this.#version;
    return this.#map.has(key);
  }
  get size(): number {
    void this.#version;
    return this.#map.size;
  }
  entries(): IterableIterator<[string, number]> {
    void this.#version;
    return this.#map.entries();
  }
  keys(): IterableIterator<string> {
    void this.#version;
    return this.#map.keys();
  }
  set(key: string, at: number): void {
    this.#map.set(key, at);
    this.#version++;
  }
  delete(key: string): void {
    if (this.#map.delete(key)) this.#version++;
  }
}

/** verses marked «فهمتُها» */
export const done = new Marks();
export const bookmarks = new Marks();

let loading: Promise<void> | null = null;

/** Reads the marks into memory. Never fails: without storage the marks are simply empty. */
export function loadUser(): Promise<void> {
  loading ??= (async () => {
    try {
      const { db } = await import('./db.ts');
      const [d, b] = await Promise.all([db.done.toArray(), db.bookmarks.toArray()]);
      // records from before imports were checked may name verses that do not exist: leave them out
      const fine = (m: Mark) => !m.deleted && typeof m.key === 'string' && isKey(m.key);
      for (const m of d) if (fine(m)) done.set(m.key, m.updatedAt);
      for (const m of b) if (fine(m)) bookmarks.set(m.key, m.updatedAt);
    } catch {
      loading = null;
    }
  })();
  return loading;
}

const isKey = (key: string) => /^\d{1,3}:\d{1,3}$/.test(key) && isVerse(parseKey(key).s, parseKey(key).a);

function mark(key: string, on: boolean): Mark {
  const { s, a } = parseKey(key);
  return { key, s, a, updatedAt: Date.now(), deleted: on ? 0 : 1 };
}

let persisted = false;

/**
 * Saves a mark, then shows it: the screen never says «saved» for a mark the device did not keep. Throws a
 * StorageError (db.ts), whose message says why, for the caller to show.
 */
async function save(list: Marks, store: 'done' | 'bookmarks', key: string, on: boolean): Promise<void> {
  await loadUser();
  const m = mark(key, on);
  const { db } = await import('./db.ts');
  await db[store].put(m);
  if (on) list.set(key, m.updatedAt);
  else list.delete(key);
  // ask once that the browser not clear the user's marks when space runs low
  if (on && !persisted) {
    persisted = true;
    void navigator.storage?.persist?.().catch(() => {});
  }
}

export const setDone = (key: string, on: boolean) => save(done, 'done', key, on);

/**
 * «امسح التقدّم» (settings): unmarks every verse understood. Each is kept as an unmarked record dated now, as one
 * unmarked by hand is, so a file of progress saved before it does not bring the marks back as newer. Bookmarks and
 * settings stay.
 */
export async function clearDone(): Promise<void> {
  await loadUser();
  const marks = [...done.keys()].map((key) => mark(key, false));
  const { db } = await import('./db.ts');
  await db.done.bulkPut(marks);
  for (const m of marks) done.delete(m.key);
}
export const setBookmark = (key: string, on: boolean) => save(bookmarks, 'bookmarks', key, on);

/** Verses understood per surah. */
export function doneBySurah(keys: Iterable<string>): Map<number, number> {
  const counts = new Map<number, number>();
  for (const k of keys) {
    const s = parseKey(k).s;
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  return counts;
}
