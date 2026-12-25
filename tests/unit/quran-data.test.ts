// The Quran data checks (red-team finding 9): src/lib/quran/schema.ts, which the build runs on what it ships, and
// pipeline/lib/qul.ts, which reads the QUL source. The real data passes; corrupted copies of it fail, each with a
// line naming the file and what is wrong, and without a flood of follow-on lines. No Quran text is typed here:
// every fixture is the real data, changed.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkQuran } from '../../src/lib/quran/schema.ts';
import type { Meta, PageLayout, Surah } from '../../src/lib/quran/types.ts';
import { surahFromQul } from '../../pipeline/lib/qul.ts';
import { root } from './data.ts';

const texts = new Map<string, string | undefined>();
function text(rel: string): string | undefined {
  if (!texts.has(rel)) {
    const f = path.join(root, 'content', rel);
    texts.set(rel, existsSync(f) ? readFileSync(f, 'utf8') : undefined);
  }
  return texts.get(rel);
}
const parsed = new Map<string, unknown>();
function real(rel: string): unknown {
  if (!parsed.has(rel)) parsed.set(rel, text(rel) === undefined ? undefined : JSON.parse(text(rel)!));
  return parsed.get(rel);
}
const copy = <T>(rel: string) => structuredClone(real(rel)) as T;

/** The check over the real data, with some files replaced: by new text, by new data, or (null) by no file. */
function check(changes: Record<string, string | object | null> = {}): string[] {
  return checkQuran((rel) => {
    if (!(rel in changes)) return real(rel);
    const c = changes[rel];
    return c === null ? undefined : typeof c === 'string' ? JSON.parse(c) : c;
  });
}

describe('the Quran data check', () => {
  it('passes the real data', () => {
    expect(check()).toEqual([]);
  }, 30_000); // reads the whole mushaf: under load it can pass 5 s

  it('fails a truncated file (a partial write), and only for that file', () => {
    const half = text('quran/surah-2.json')!.slice(0, 50_000);
    const problems = check({ 'quran/surah-2.json': half });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^quran\/surah-2\.json: not valid JSON/);
  });

  it('fails a missing file', () => {
    expect(check({ 'quran/page-586.json': null })).toEqual(['quran/page-586.json: missing']);
  });

  it('fails a field that is not what the app expects (markup where a number goes)', () => {
    const surah = copy<Surah>('quran/surah-1.json');
    (surah.verses[2]!.words[0] as { p: unknown }).p = '1"><img src=x onerror=alert(1)>';
    expect(check({ 'quran/surah-1.json': surah })).toEqual([expect.stringMatching(/^quran\/surah-1\.json: verses\.2\.words\.0\.p: Invalid type/)]);
  });

  it('fails a field it does not know', () => {
    const surah = copy<Surah>('quran/surah-1.json');
    Object.assign(surah.verses[0]!.words[0]!, { x: 1 });
    expect(check({ 'quran/surah-1.json': surah })).toEqual([expect.stringMatching(/^quran\/surah-1\.json: verses\.0\.words\.0\.x: /)]);
  });

  it('fails a surah that lost a verse, at the surah, its page and the surah list', () => {
    const surah = copy<Surah>('quran/surah-1.json');
    surah.verses.pop();
    const problems = check({ 'quran/surah-1.json': surah });
    expect(problems).toContain('quran: 6235 verses in the surah files, expected 6236');
    expect(problems).toContain('quran/meta.json: surahs[0] has 7 verses, but its file has 6');
    expect(problems.some((p) => p.startsWith('quran/page-1.json: line '))).toBe(true);
  });

  it('fails verses out of order', () => {
    const surah = copy<Surah>('quran/surah-1.json');
    surah.verses.reverse();
    expect(check({ 'quran/surah-1.json': surah })[0]).toMatch(/^quran\/surah-1\.json: verses\[0\] is 1:7 \(s 1, a 7\), expected 1:1$/);
  });

  it('fails a verse without its end marker, or with one too soon', () => {
    const surah = copy<Surah>('quran/surah-1.json');
    delete surah.verses[0]!.words.at(-1)!.end;
    surah.verses[1]!.words[0]!.end = true;
    const problems = check({ 'quran/surah-1.json': surah });
    expect(problems).toContain(
      `quran/surah-1.json: verses[0].words[${surah.verses[0]!.words.length - 1}] (1:1:${surah.verses[0]!.words.length}): the last word is not the verse-end marker`,
    );
    expect(problems).toContain('quran/surah-1.json: verses[1].words[0] (1:2:1): a verse-end marker before the last word');
  });

  it("fails a verse whose page is not its words' page (another layout's page number)", () => {
    const surah = copy<Surah>('quran/surah-80.json');
    const verse = surah.verses.at(-1)!;
    verse.page -= 1;
    expect(check({ 'quran/surah-80.json': surah })).toEqual([
      `quran/surah-80.json: verses[${surah.verses.length - 1}] (${verse.key}) is on page ${verse.page}, but its first word is on page ${verse.page + 1}`,
    ]);
  });

  it('fails a page that lost a line (a verse missing from the page view)', () => {
    const layout = copy<PageLayout>('quran/page-586.json');
    const lost = layout.lines.shift()!;
    const problems = check({ 'quran/page-586.json': layout });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(
      new RegExp(`^quran/page-586\\.json: line ${lost.line} holds no words, but the surah files put ${lost.words.length} words, ${lost.words[0]!.key}:1 to `),
    );
  });

  it('fails a page whose words are in another order', () => {
    const layout = copy<PageLayout>('quran/page-3.json');
    layout.lines[4]!.words.reverse();
    expect(check({ 'quran/page-3.json': layout })).toEqual([expect.stringMatching(/^quran\/page-3\.json: line 5 holds /)]);
  });

  it('fails a surah list or starts that follow another layout', () => {
    const meta = copy<Meta>('quran/meta.json');
    const pageStart = copy<PageLayout>('quran/page-586.json').lines[1]!.words[0]!.key;
    const first = meta.pageStart['586'];
    meta.pageStart['586'] = pageStart;
    meta.surahs[79]!.pages[1] -= 1;
    meta.rub.at(-1)!.page -= 1;
    const problems = check({ 'quran/meta.json': meta });
    expect(problems).toContain(`quran/meta.json: pageStart[586] is ${pageStart}, but the page starts with ${first}`);
    expect(problems).toContain(
      `quran/meta.json: surahs[79] is on pages ${meta.surahs[79]!.pages.join('–')}, but its words are on pages ${meta.surahs[79]!.pages[0]}–${meta.surahs[79]!.pages[1] + 1}`,
    );
    expect(problems).toContain(
      `quran/meta.json: rub[239] (${meta.rub.at(-1)!.key}) is on page ${meta.rub.at(-1)!.page}, but the verse starts on page ${meta.rub.at(-1)!.page + 1}`,
    );
    expect(problems).toHaveLength(3);
  });

  it('fails a partial surah list', () => {
    const meta = copy<Meta>('quran/meta.json');
    meta.surahs.pop();
    meta.juz.pop();
    const problems = check({ 'quran/meta.json': meta });
    expect(problems).toContain('quran/meta.json: 113 surahs, expected 114');
    expect(problems).toContain('quran/meta.json: 29 juz starts, expected 30');
  });
});

/** QUL chunk files (API pages of `size` verses) rebuilt from a surah of the real data, as the download has them. */
function qul(s: number, size: number): Map<number, Record<string, any>> {
  const surah = copy<Surah>(`quran/surah-${s}.json`);
  const chunks = new Map<number, Record<string, any>>();
  const pages = Math.ceil(surah.verses.length / size);
  for (let n = 1; n <= pages; n++)
    chunks.set(n, {
      verses: surah.verses.slice((n - 1) * size, n * size).map((v) => ({
        id: v.id,
        verse_key: v.key,
        page_number: v.page + 1, // QUL's verse-level page follows another layout: it must not be used
        words: v.words.map((w, i) => ({
          id: v.id * 1000 + i,
          location: `${v.key}:${w.p}`,
          position: w.p,
          line_number: w.line,
          page_number: w.page,
          text_digital_khatt: w.dk,
          code_v2: w.g,
          text_qpc_hafs: w.t,
          text_uthmani: w.t,
        })),
      })),
      pagination: { next_page: n < pages ? n + 1 : null, previous_page: n > 1 ? n - 1 : null, total_pages: pages, total_count: surah.verses.length },
    });
  return chunks;
}

describe('the QUL source check', () => {
  const count = copy<Surah>('quran/surah-2.json').verses.length;

  it('turns the source into the surah data exactly', () => {
    expect(surahFromQul(2, qul(2, 58), count)).toEqual(copy<Surah>('quran/surah-2.json').verses);
  });

  it('fails a missing chunk file', () => {
    const chunks = qul(2, 58);
    chunks.delete(3);
    expect(() => surahFromQul(2, chunks, count)).toThrow('surah 2: ch2-p3.json is missing');
  });

  it('fails a chunk that lost verses', () => {
    const chunks = qul(2, 58);
    chunks.get(5)!.verses.pop();
    expect(() => surahFromQul(2, chunks, count)).toThrow(`surah 2: ${count - 1} verses, expected ${count}`);
  });

  it('fails a chunk from another surah or another count', () => {
    const chunks = qul(2, 58);
    chunks.get(2)!.pagination.total_count -= 1;
    expect(() => surahFromQul(2, chunks, count)).toThrow(/^ch2-p2\.json: says 5 pages of 285 verses/);
  });

  it('fails a field that is not what is expected', () => {
    const chunks = qul(2, 58);
    chunks.get(1)!.verses[0].words[0].position = '1';
    expect(() => surahFromQul(2, chunks, count)).toThrow(/^ch2-p1\.json: verses\.0\.words\.0\.position: Invalid type/);
    const other = qul(2, 58);
    other.get(1)!.verses[0].words[0].line_number = 16;
    expect(() => surahFromQul(2, other, count)).toThrow(/^ch2-p1\.json: verses\.0\.words\.0\.line_number: /);
  });

  it('fails a verse or word out of place', () => {
    const chunks = qul(2, 58);
    const [one, two] = chunks.get(1)!.verses;
    chunks.get(1)!.verses.splice(0, 2, two, one);
    expect(() => surahFromQul(2, chunks, count)).toThrow(`ch2-p1.json: verse ${two.verse_key} where ${one.verse_key} should be`);
    const other = qul(2, 58);
    other.get(1)!.verses[1].words[0].location = `${other.get(1)!.verses[0].verse_key}:1`;
    expect(() => surahFromQul(2, other, count)).toThrow(/^ch2-p1\.json: word 1 of 2:2 is at 2:1:1/);
  });

  it('fails a file that is not a chunk', () => {
    const chunks = qul(2, 58);
    chunks.set(1, '<!doctype html>' as unknown as Record<string, any>);
    expect(() => surahFromQul(2, chunks, count)).toThrow(/^ch2-p1\.json: \(top level\): Invalid type/);
  });
});
