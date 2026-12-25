// QUL's verses-with-words API pages for mushaf 19 (QCF V4, 1441H layout), checked and turned into a surah of the
// app's Quran data (content/quran/surah-{s}.json). A malformed, truncated or incomplete download fails here, before
// anything is written. The Quran text is only ever read from this source data (D37).
import * as v from 'valibot';
import type { Verse, Word } from '../../src/lib/quran/types.ts';
import { PAGES } from '../../src/lib/quran/types.ts';

const int = (min: number, max = Number.MAX_SAFE_INTEGER) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const Text = v.pipe(v.string(), v.nonEmpty());

// loose: QUL sends more fields than these, and the app keeps only these
const QulWord = v.looseObject({
  location: v.pipe(v.string(), v.regex(/^\d{1,3}:\d{1,3}:\d{1,3}$/)),
  position: int(1),
  line_number: int(1, 15),
  page_number: int(1, PAGES),
  text_digital_khatt: Text,
  code_v2: Text,
  text_qpc_hafs: Text,
});
const QulVerse = v.looseObject({ id: int(1), verse_key: v.pipe(v.string(), v.regex(/^\d{1,3}:\d{1,3}$/)), words: v.pipe(v.array(QulWord), v.minLength(2)) });
/** One API page (a chunk file ch{s}-p{n}.json) */
const QulChunk = v.looseObject({ verses: v.pipe(v.array(QulVerse), v.minLength(1)), pagination: v.looseObject({ total_pages: int(1), total_count: int(1) }) });

/**
 * The verses of surah `s` from its chunk files (API page number → parsed JSON): every chunk there, well formed, and
 * together exactly `count` verses, in order, each word where its location says. Throws on the first problem.
 * A verse's page is the page its first word is on in this layout (QUL's verse-level page_number follows another
 * layout: 56 verses differ).
 */
export function surahFromQul(s: number, chunks: ReadonlyMap<number, unknown>, count: number): Verse[] {
  const file = (n: number) => `ch${s}-p${n}.json`;
  const parsed = [...chunks.keys()]
    .toSorted((x, y) => x - y)
    .map((n) => {
      const r = v.safeParse(QulChunk, chunks.get(n), { abortEarly: true });
      if (!r.success) throw new Error(`${file(n)}: ${v.getDotPath(r.issues[0]) ?? '(top level)'}: ${r.issues[0].message}`);
      return Object.assign(r.output, { n });
    });
  const pages = parsed[0]?.pagination.total_pages ?? 0;
  if (parsed.length === 0) throw new Error(`surah ${s}: no chunk files`);
  for (const [i, c] of parsed.entries()) {
    if (c.n !== i + 1) throw new Error(`surah ${s}: ${file(i + 1)} is missing`);
    if (c.pagination.total_pages !== pages || c.pagination.total_count !== count)
      throw new Error(
        `${file(c.n)}: says ${c.pagination.total_pages} pages of ${c.pagination.total_count} verses; surah ${s} has ${count} verses in ${pages} pages`,
      );
  }
  if (parsed.length !== pages) throw new Error(`surah ${s}: ${parsed.length} of ${pages} chunk files`);

  const verses: Verse[] = [];
  let id = 0;
  for (const c of parsed)
    for (const q of c.verses) {
      const a = verses.length + 1;
      const key = `${s}:${a}`;
      if (q.verse_key !== key) throw new Error(`${file(c.n)}: verse ${q.verse_key} where ${key} should be`);
      if (id && q.id !== id + 1) throw new Error(`${file(c.n)}: ${key} has id ${q.id}, expected ${id + 1}`);
      id = q.id;
      const words = q.words.map((w, j): Word => {
        if (w.position !== j + 1 || w.location !== `${key}:${j + 1}`)
          throw new Error(`${file(c.n)}: word ${j + 1} of ${key} is at ${w.location} (position ${w.position})`);
        const word: Word = { p: w.position, dk: w.text_digital_khatt, t: w.text_qpc_hafs, g: w.code_v2, page: w.page_number, line: w.line_number };
        if (j === q.words.length - 1) word.end = true;
        return word;
      });
      verses.push({ key, s, a, id: q.id, page: words[0]!.page, words });
    }
  if (verses.length !== count) throw new Error(`surah ${s}: ${verses.length} verses, expected ${count}`);
  return verses;
}
