import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import * as v from 'valibot';
import { People, VerseContent, type Segment } from '../../src/lib/content/schema.ts';
import { quranTokens, parseTokens } from '../../src/lib/content/tokens.ts';
import { citedBooks, firstSurahs, foreignCites, orderSegments, quotedSurahs, segmentFile, sentences } from '../../src/lib/explain/model.ts';
import { glossesAt, groupHardWords } from '../../src/lib/explain/glosses.ts';
import { blockHeading } from '../../src/lib/explain/blocks.ts';
import { citeLabel, citeView, locateCites, segmentPages } from '../../src/lib/explain/locate.ts';
import { citePages, pagesLabel } from '../../src/lib/explain/pages.ts';
import { pagesAt, printed } from '../../src/lib/content/printed.ts';
import { additions, ADDITION_LABEL, pieces } from '../../src/lib/content/takhrij.ts';
import { locate } from '../../src/lib/content/cites.ts';
import { bookById } from '../../src/lib/content/books.ts';
import { holderLookup } from '../../src/lib/content/holders.ts';
import { library } from '../../src/lib/content/library.ts';
import { bookHolder, bookName, titles } from '../../src/lib/content/titles.ts';
import { releasedIntros, releasedVerses } from '../../vite.content.ts';
import { surahInfo } from '../../src/lib/quran/surahs.ts';
import { root, sources } from './data.ts';

const fixtureDir = path.join(root, 'tests/fixtures/content/verses');
const fixtures = readdirSync(fixtureDir).flatMap((s) =>
  readdirSync(path.join(fixtureDir, s)).map((f) => JSON.parse(readFileSync(path.join(fixtureDir, s, f), 'utf8')) as VerseContent),
);
/** The verse's own segments, plus those of other verses that it cites (by id: {book}:{s}:{a}). */
const segMap = (c: VerseContent) => {
  const [s, a] = c.key.split(':').map(Number) as [number, number];
  const own = new Map(sources(s, a).segments.map((x) => [x.id, x]));
  for (const id of foreignCites(c, own)) {
    const f = segmentFile(id)!;
    const seg = sources(f.s, f.a).segments.find((x) => x.id === id);
    if (seg) own.set(id, seg);
  }
  return own;
};

describe('fixtures', () => {
  it('are marked as test data and valid against the schema', () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(8);
    for (const f of fixtures) {
      expect(v.safeParse(VerseContent, f).success, f.key).toBe(true);
      expect(f.meta.writer).toBe('fixture');
    }
  });

  it('cite exact substrings of the real sources, so every citation is found', () => {
    // (a quote of Ibn Kathir's words across al-Yasir's takhrij is found too, and highlighted in two parts)
    for (const f of fixtures) {
      const segs = segMap(f);
      for (const { sentence } of sentences(f))
        for (const cite of sentence.cites) expect(locate(segs.get(cite.seg)!, cite.quote), `${f.key} ${cite.seg}`).not.toBeNull();
      const total = sentences(f).reduce((n, x) => n + x.sentence.cites.length, 0);
      expect(locateCites(f, segs).length, f.key).toBeGreaterThanOrEqual(total);
    }
  });

  it('refer to real verses and words only', () => {
    for (const f of fixtures) {
      for (const { sentence } of sentences(f)) {
        for (const q of quranTokens(parseTokens(sentence.text))) {
          expect(q.a).toBeLessThanOrEqual(surahInfo(q.s).verses);
          if (q.to) expect(q.to).toBeGreaterThanOrEqual(q.from!);
        }
      }
    }
  });
});

/** the surahs a list of sentences quotes, read from the tokens themselves */
const quoted = (list: { text: string }[]) => list.flatMap((x) => [...x.text.matchAll(/⟦(\d+):/g)].map((m) => Number(m[1])));

describe('the explanation model', () => {
  const c = fixtures.find((f) => f.key === '2:255')!;
  const segs = segMap(c);

  it('gives every sentence a unique id in reading order', () => {
    const ids = sentences(c).map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('s0');
  });

  it('names the cited books in library order', () => {
    const cited = citedBooks(c, segs).map((b) => b.id);
    expect(cited).toEqual(['tabari', 'ibn-kathir', 'saadi', 'muyassar', 'ibn-uthaymin']);
  });

  it('orders the original texts as the library does (D45)', () => {
    // a book quoted in parts (Ibn 'Uthaymin's «الفوائد» and «التفسير») keeps its parts together, in the file's order;
    // al-Samarra'i's books, quoted for wording points only, come after all the others, in the library's order
    expect(orderSegments(sources(2, 255).segments).map((s) => s.id.split(':')[0])).toEqual([
      'tabari',
      'ibn-kathir',
      'saadi',
      'muyassar',
      'ibn-uthaymin',
      'ibn-uthaymin-tafsir',
      'samarrai-tabir',
      'samarrai-asrar',
      'samarrai-nahw',
    ]);
  });

  it('collects the surahs quoted, for loading before render', () => {
    expect(quotedSurahs(c).toSorted((a, b) => a - b)).toEqual([2, 19, 39]);
  });

  it('waits, for the first frame, only for the surahs its summary and lead-in quote', () => {
    const first = new Set([...quoted(c.summary), ...quoted(c.connections.previous ?? [])]);
    expect(firstSurahs(c).toSorted((a, b) => a - b)).toEqual([...first].toSorted((a, b) => a - b));
    expect(firstSurahs(c).every((n) => quotedSurahs(c).includes(n))).toBe(true);
    // the real long verse that needed it: fifteen surahs quoted in all, only its own on the first screen
    const long = fixtures.find((f) => f.key === '2:15');
    if (long) expect(firstSurahs(long).length).toBeLessThan(quotedSurahs(long).length);
  });

  it('labels citations with the print page where the quote starts', () => {
    const tabari = segs.get('tabari:2:255')!;
    const loc = locateCites(c, segs).find((l) => l.seg === 'tabari:2:255')!;
    expect(citeLabel(tabari, bookById.get('tabari'), loc.start)).toMatch(/^«جامع البيان عن تأويل آي القرآن» للطبري، المجلد ٥، الصفحة [٠-٩]+$/);
  });

  it('says where a text the printed book does not have is from, in place of a page (al-Muyassar’s surah openings)', () => {
    const intro = JSON.parse(readFileSync('content/sources/1/intro.json', 'utf8')).segments as Segment[];
    const opening = intro.find((x) => x.id === 'muyassar:intro:1')!;
    expect(citeLabel(opening, bookById.get('muyassar'), 0)).toBe('«التفسير الميسر»، من النسخة الرقمية على موقع QuranEnc، وليس في الكتاب المطبوع');
    // every other quoted text has its print page
    const unprinted = readdirSync('content/sources', { recursive: true })
      .filter((f) => String(f).endsWith('.json'))
      .flatMap((f) =>
        (JSON.parse(readFileSync(path.join('content/sources', String(f)), 'utf8')).segments as Segment[]).filter((x) => x.unprinted).map((x) => x.id),
      );
    expect(unprinted.toSorted()).toEqual(['muyassar:intro:1', 'muyassar:intro:2']);
  });

  it('heads a part of a book by the part’s own name, never a bare «تفسير» that reads as any tafsir', () => {
    expect(blockHeading({ section: 'الفوائد' }, bookById.get('ibn-uthaymin'))).toBe('قسم «الفوائد»');
    expect(blockHeading({ section: 'التفسير' }, bookById.get('ibn-uthaymin-tafsir'))).toBe('قسم «التفسير»');
    expect(blockHeading({}, bookById.get('ibn-uthaymin'))).toBe('قسم «الفوائد»');
    expect(blockHeading({}, bookById.get('tabari'))).toBeNull();
  });

  it('heads «المحرر في أسباب نزول القرآن» by its full title alone, like every book: no reason label (spec §2.1, D83)', () => {
    // its text also weighs reports it rejects (2:115), so «ما رُوي في سبب نزولها» over it would claim too much
    expect(blockHeading({}, bookById.get('muharrar-asbab'))).toBeNull();
    expect(bookName('muharrar-asbab')).toMatch(/^«المحرر في أسباب نزول القرآن/);
  });

  it('groups hard-word glosses by word', () => {
    const h = fixtures.find((f) => f.key === '1:1')!.hardWords;
    const groups = groupHardWords(h);
    expect(groups[0]!.words).toEqual([1, 2]);
    expect(groups[0]!.glosses.flatMap((g) => g.books)).toEqual(['siraj', 'muyassar-gharib']);
    expect(glossesAt(h, 2).flatMap((g) => g.glosses)).toHaveLength(2);
    expect(glossesAt(h, 9)).toEqual([]);
  });
});

describe('citations of other verses', () => {
  it('finds the sources file of a segment id', () => {
    expect(segmentFile('tabari:1:3')).toEqual({ s: 1, a: 3 });
    expect(segmentFile('ibn-kathir:2:255')).toEqual({ s: 2, a: 255 });
    expect(segmentFile('saadi:intro:2')).toEqual({ s: 2, a: 0 });
    expect(segmentFile('tabari:1:99')).toBeNull();
    expect(segmentFile('tabari:intro:115')).toBeNull();
  });

  it('lists the cited segments that the verse itself does not have', () => {
    const c = v.parse(VerseContent, JSON.parse(readFileSync(path.join(root, 'tests/fixtures/content/verses/1/1.json'), 'utf8')));
    const own = new Map(sources(1, 1).segments.map((x) => [x.id, x]));
    expect(foreignCites(c, own)).toEqual(['tabari:1:3']);
    // and that segment is where its id says, with the quoted words in it
    const seg = sources(1, 3).segments.find((x) => x.id === 'tabari:1:3')!;
    const cite = sentences(c)
      .flatMap((x) => x.sentence.cites)
      .find((x) => x.seg === 'tabari:1:3')!;
    expect(locateCites(c, new Map([...own, [seg.id, seg]])).some((l) => l.seg === 'tabari:1:3')).toBe(true);
    expect(cite).toBeDefined();
  });
});

describe('Ibn Kathir, quoted from «اليسير في اختصار تفسير ابن كثير» (D32, the maintainer’s decision)', () => {
  const c = fixtures.find((f) => f.key === '2:255')!;
  const ik = sources(2, 255).segments.find((x) => x.book === 'ibn-kathir')! as Segment;
  const yasir = ik.alsoIn!.find((x) => x.book === 'al-yasir')!;
  // six whole words of one line of the passage
  const inSegment = ik.text
    .split('\n')
    .find((l) => l.length > 120 && !/[﴿﴾]/.test(l))!
    .split(' ')
    .slice(3, 9)
    .join(' ');

  it('is one book to the reader: al-Yasir’s title, Ibn Kathir its author, the committee its abridgers', () => {
    const b = bookById.get('ibn-kathir')!;
    expect(b.title).toBe('اليسير في اختصار تفسير ابن كثير');
    expect(b.author).toBe('إسماعيل بن عمر بن كثير');
    expect(b.abridgedBy).toContain('دار الحديث الخيرية');
    expect(b.about).toContain('أبقوا كلام ابن كثير بحروفه');
    expect(bookById.has('al-yasir')).toBe(false);
    expect(bookName('ibn-kathir')).toBe('«اليسير في اختصار تفسير ابن كثير»');
  });

  it('is shown in al-Yasir’s volume and pages, never in those of the digital copy its letters came from', () => {
    expect(ik.page).toBeDefined(); // the copy's page is in the content, and must not leak
    // the content marks where al-Yasir's pages change: each quote gets the page it is printed on
    expect(yasir.pageMarks?.length).toBeGreaterThan(1);
    expect(printed(ik)).toEqual({ vol: yasir.vol, page: yasir.pages[0], pageMarks: yasir.pageMarks });
    expect(pagesAt(ik, 0)).toEqual([{ vol: yasir.vol, page: yasir.pages[0] }]);
    const last = yasir.pageMarks!.at(-1)!;
    expect(pagesAt(ik, last.at + 1)).toEqual([{ vol: '1', page: last.page }]);
    expect(segmentPages(ik)).toBe('المجلد ١، الصفحات ٢٧٧–٢٨٠');
    const at = ik.text.indexOf(inSegment);
    const page = pagesAt(ik, at);
    expect(citePages({ seg: ik.id, quote: inSegment }, ik)).toEqual(page);
    expect(citeView({ seg: ik.id, quote: inSegment }, ik, bookById.get('ibn-kathir'))).toMatchObject({
      where: `«اليسير في اختصار تفسير ابن كثير»، ${pagesLabel(page)}`,
      source: 'اليسير في اختصار تفسير ابن كثير',
      inText: true,
    });
    expect(pagesLabel(page)).toMatch(/^المجلد ١، الصفحة [٠-٩]+$/);
    // where the words are found in the text, the quote is shown there
    expect(locateCites(c, segMap(c)).every((l) => l.seg !== ik.id || l.end > l.start)).toBe(true);
  });

  it('gives a quote its own al-Yasir page once the content marks where its pages change', () => {
    const at = ik.text.indexOf('\n', 200);
    const marked = { ...ik, alsoIn: [{ ...yasir, pageMarks: [{ at, page: yasir.pages[1]! }] }] };
    expect(pagesAt(marked, 10)).toEqual([{ vol: yasir.vol, page: yasir.pages[0] }]);
    expect(pagesAt(marked, at + 5)).toEqual([{ vol: '1', page: yasir.pages[1] }]);
  });

  it('shows nothing rather than another book’s pages when the al-Yasir pages are missing', () => {
    const bare = { ...ik, alsoIn: undefined };
    expect(printed(bare)).toEqual({});
    expect(pagesAt(bare, 0)).toEqual([]);
    expect(segmentPages(bare)).toBe('');
  });

  it('keeps every other book in its own pages', () => {
    const tabari = sources(2, 255).segments.find((x) => x.book === 'tabari')! as Segment;
    expect(printed(tabari)).toBe(tabari);
  });

  it('credits a quote that lies wholly inside the committee’s takhrij to the committee, never to Ibn Kathir', () => {
    expect(ADDITION_LABEL).toBe('من تخريج لجنة «اليسير في اختصار تفسير ابن كثير»');
    const text = 'قال رسول الله ﷺ: «...» [رواه الترمذي/ ٢٤٥٩] وقال [فَقَالَ] غيره';
    const at = text.indexOf('[رواه');
    const marked = { ...ik, text, takhrij: [{ start: at, end: text.indexOf(']') + 1 }] };
    expect(additions(marked)).toEqual(marked.takhrij);
    expect(additions({})).toEqual([]);
    // where a quote sits is the shared matcher's (cites.ts locate); the sheet credits 'takhrij' to the committee
    expect(locate(marked, 'رواه الترمذي')?.where).toBe('takhrij');
    expect(locate(marked, 'وقال [فَقَالَ] غيره')?.where).toBe('text');
  });

  it('draws the takhrij apart from his words, and his own brackets faint but as his text', () => {
    const text = 'وقال: [فَقَالَ] نعم [رواه الترمذي/ ٢٤٥٩] انتهى';
    const t = { start: text.indexOf('[رواه'), end: text.indexOf('٢٤٥٩]') + 5 };
    expect(pieces([t], 0, text)).toEqual([
      { text: 'وقال: ' },
      { text: '[', kind: 'bracket' },
      { text: 'فَقَالَ' },
      { text: ']', kind: 'bracket' },
      { text: ' نعم ' },
      { text: '[رواه الترمذي/ ٢٤٥٩]', kind: 'takhrij' },
      { text: ' انتهى' },
    ]);
    // a run that starts inside a takhrij, at its offsets in the segment
    expect(pieces([t], t.start + 6, text.slice(t.start + 6))).toEqual([{ text: 'الترمذي/ ٢٤٥٩]', kind: 'takhrij' }, { text: ' انتهى' }]);
    expect(pieces([], 0, 'بلا أقواس')).toEqual([{ text: 'بلا أقواس' }]);
  });
});

describe('book names (the maintainer’s rule: no shorthand, full titles)', () => {
  it('names every book by its full title, then its author where the title does not name them', () => {
    expect(bookName('tabari')).toBe('«جامع البيان عن تأويل آي القرآن» للطبري');
    expect(bookName('ibn-uthaymin-tafsir')).toBe('«تفسير القرآن الكريم» لابن عثيمين');
    expect(bookName('muharrar-asbab')).toBe('«المحرر في أسباب نزول القرآن من خلال الكتب التسعة» لخالد المزيني');
    expect(bookName('muyassar')).toBe('«التفسير الميسر»');
    for (const ref of library) {
      const b = bookById.get(ref.id)!;
      expect(b.title, ref.id).toBe(titles[ref.id]?.title);
      expect(bookName(ref.id).startsWith(`«${b.title}»`), ref.id).toBe(true);
    }
  });
  it('gives no two books the same name', () => {
    expect(Object.keys(titles)).toEqual(library.map((b) => b.id));
    const names = library.map((b) => bookName(b.id));
    expect(new Set(names).size).toBe(names.length);
  });
  it('says in one line what each book is and who wrote it', () => {
    for (const ref of library) {
      const b = bookById.get(ref.id)!;
      expect(b.about.length, ref.id).toBeGreaterThan(20);
      expect(b.about, ref.id).toMatch(/كتب|أعدّه|من كتب|من مركز|شرح/);
    }
  });
});

// D92: what the sheets say of a book is data on the book, never found by matching words
describe('a book’s printing and a committee’s book (data, D92)', () => {
  const content = path.join(root, 'content');
  it('gives every book a verse or an introduction cites its printing, as the source line says it', () => {
    const cited = new Set(
      [...releasedVerses(content), ...releasedIntros(content)].flatMap((c) => [...JSON.stringify(c).matchAll(/"seg":"([a-z-]+):/g)].map((m) => m[1]!)),
    );
    expect(cited.size).toBeGreaterThan(10);
    for (const id of cited) expect(bookById.get(id)?.printing, id).toMatch(/^طبعة \S/);
  });
  it('shows a holder that means a committee’s book as that book, by any of its names; a person stays a person', () => {
    expect([bookHolder('الميسر'), bookHolder('التفسير الميسر')]).toEqual(['muyassar', 'muyassar']);
    expect([bookHolder('الطبري'), bookHolder('ابن عباس'), bookHolder('قول لا يعرفه أحد')]).toEqual([undefined, undefined, undefined]);
  });
  it('names a book’s holders exactly as its own card in people.json lists its aliases, so each resolves to that card', () => {
    const list = v.parse(People, JSON.parse(readFileSync(path.join(content, 'people.json'), 'utf8')));
    const people = holderLookup(list);
    const books = Object.keys(titles).filter((id) => titles[id]!.holders);
    expect(books).toEqual(['muyassar']);
    for (const id of books) {
      expect(titles[id]!.holders, id).toEqual(list.find((p) => p.id === id)?.aliases);
      for (const h of titles[id]!.holders!) expect(people.holder(h)?.id, h).toBe(id);
    }
  });
});
