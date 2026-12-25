// Export and import of progress (D10): one JSON file, validated on import, merged record by record
// (the newer `updatedAt` wins), so importing an older file never loses newer marks. Each record is checked on its
// own: a bad one (a verse that does not exist, an impossible time) is dropped and counted, never applied, and
// never makes the rest of the file unusable.
import * as v from 'valibot';
import { VerseKey } from '../content/schema.ts';
import { isVerse, parseKey } from '../quran/surahs.ts';
import { defaults, validSettings, type Settings } from '../settings.svelte.ts';
import type { Mark } from './db.ts';
import type { Position } from './position.ts';

const DAY = 86_400_000;
/** a time in ms since 1970, no later than tomorrow (a far-future time would win every later merge) */
const Stamp = v.pipe(
  v.number(),
  v.integer(),
  v.minValue(0),
  v.check((t) => t <= Date.now() + DAY),
);
const RealKey = v.pipe(
  VerseKey,
  v.check((k) => isVerse(parseKey(k).s, parseKey(k).a)),
);
const Entry = v.object({ key: RealKey, updatedAt: Stamp, deleted: v.optional(v.picklist([0, 1])) });
const Place = v.pipe(
  v.object({ s: v.number(), a: v.number(), view: v.picklist(['flow', 'page']), at: Stamp }),
  v.check((p) => isVerse(p.s, p.a)),
);

/** The file's frame; its records are checked one by one (parseBackup). */
const Frame = v.object({
  app: v.literal('tibyan'),
  schemaVersion: v.literal(1),
  exportedAt: v.string(),
  done: v.array(v.unknown()),
  bookmarks: v.array(v.unknown()),
  position: v.optional(v.unknown()),
  settings: v.optional(v.unknown()),
});

export type Entry = v.InferOutput<typeof Entry>;
export type Backup = {
  app: 'tibyan';
  schemaVersion: 1;
  exportedAt: string;
  done: Entry[];
  bookmarks: Entry[];
  position: Position | null;
  settings?: Partial<Settings>;
};

const entry = (m: Mark): Entry => ({ key: m.key, updatedAt: m.updatedAt, deleted: m.deleted });

export function makeBackup(done: Mark[], bookmarks: Mark[], position: Position | null, settings: Settings): Backup {
  return { app: 'tibyan', schemaVersion: 1, exportedAt: new Date().toISOString(), done: done.map(entry), bookmarks: bookmarks.map(entry), position, settings };
}

/**
 * Parses an imported file: its valid records, and how many were dropped. Throws a readable Arabic message if
 * it is not a Tibyan backup at all.
 */
export function parseBackup(json: unknown): Backup & { skipped: number } {
  const frame = v.safeParse(Frame, json);
  if (!frame.success) throw new Error('هذا الملف ليس ملف تقدّم حفظه التطبيق.');
  const f = frame.output;
  let skipped = 0;
  const records = (list: unknown[]) =>
    list.flatMap((x) => {
      const r = v.safeParse(Entry, x);
      if (!r.success) skipped++;
      return r.success ? [r.output] : [];
    });
  const done = records(f.done);
  const bookmarks = records(f.bookmarks);
  const place = f.position == null ? null : v.safeParse(Place, f.position);
  if (place && !place.success) skipped++;
  const settings = validSettings(f.settings);
  return { app: 'tibyan', schemaVersion: 1, exportedAt: f.exportedAt, done, bookmarks, position: place?.success ? place.output : null, settings, skipped };
}

/** The records of `incoming` that are newer than what is stored. */
export function newer(existing: Mark[], incoming: Entry[]): Mark[] {
  const have = new Map(existing.map((m) => [m.key, Number.isFinite(m.updatedAt) ? m.updatedAt : -1]));
  return incoming
    .filter((e) => (have.get(e.key) ?? -1) < e.updatedAt)
    .map((e) => {
      const { s, a } = parseKey(e.key);
      return { key: e.key, s, a, updatedAt: e.updatedAt, deleted: e.deleted ?? 0 };
    });
}

export function mergedSettings(current: Settings, incoming: Partial<Settings> | undefined): Settings {
  return { ...defaults, ...current, ...validSettings(incoming) };
}
