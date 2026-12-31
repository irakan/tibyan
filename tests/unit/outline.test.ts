// The explanation page's shape (D68): folding, «في هذه الآية», disagreement headings, source lines, disputed words.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bookById, books, pageOnly, type Book } from '../../src/lib/content/books.ts';
import { ibnHazmProof, sectsProof, standings, standingWho } from '../../src/lib/content/standings.ts';
import { devices } from '../../src/lib/content/devices.ts';
import { library, refById } from '../../src/lib/content/library.ts';
import { titles } from '../../src/lib/content/titles.ts';
import { roleNames } from '../../src/lib/content/roles.ts';
import type { Point, Segment, VerseContent, View } from '../../src/lib/content/schema.ts';
import { disputeAt } from '../../src/lib/explain/dispute.ts';
import { counted, glance, reasonTag } from '../../src/lib/explain/glance.ts';
import { FOLD_AT, isLong, sourceBooks } from '../../src/lib/explain/outline.ts';
import { heldAndChosen, order, pointSentences, viewsLabel } from '../../src/lib/explain/point.ts';
import { defaults, validSettings } from '../../src/lib/settings.svelte.ts';
import { root } from './data.ts';

// generated test data (tests/fixtures), varied below; headings are not Quran text
const base = JSON.parse(readFileSync(path.join(root, 'tests/fixtures/content/verses/2/255.json'), 'utf8')) as VerseContent;
const sentence = base.summary[0]!;
const point = (kind: Point['kind'], extra: Partial<Point> = {}): Point => ({ q: `سؤال من نوع ${kind}`, kind, sentences: [sentence], ...extra });
const verse = (parts: Partial<VerseContent>): VerseContent => ({ ...base, points: [], lessons: [], eloquence: [], ...parts });
const many = (n: number, kind: Point['kind'] = 'meaning') => Array.from({ length: n }, () => point(kind));
const verdict = (v: 'established' | 'not-established') => ({ verdict: v, cite: { seg: 'muharrar-asbab:2:158', quote: 'نص الحكم' } });
const views = (n: number) => Array.from({ length: n }, (_, i) => ({ label: `قول ${i}`, holders: [], sentences: [sentence] }));

describe('Arabic counts', () => {
  const forms = ['مسألة واحدة', 'مسألتان', 'مسائل', 'مسألة'] as const;
  it('agree the noun with the number', () => {
    expect(counted(1, forms)).toBe('مسألة واحدة');
    expect(counted(2, forms)).toBe('مسألتان');
    expect(counted(3, forms)).toBe('٣ مسائل');
    expect(counted(10, forms)).toBe('١٠ مسائل');
    expect(counted(11, forms)).toBe('١١ مسألة');
    expect(counted(99, forms)).toBe('٩٩ مسألة');
    expect(counted(100, forms)).toBe('١٠٠ مسألة');
    expect(counted(103, forms)).toBe('١٠٣ مسائل');
    expect(counted(111, forms)).toBe('١١١ مسألة');
  });

  it('name a disagreement by its number of views', () => {
    expect(viewsLabel(2)).toBe('قولان');
    expect(viewsLabel(3)).toBe('ثلاثة أقوال');
    expect(viewsLabel(8)).toBe('ثمانية أقوال');
    expect(viewsLabel(10)).toBe('عشرة أقوال');
    expect(viewsLabel(11)).toBe('١١ قولًا');
    expect(viewsLabel(27)).toBe('٢٧ قولًا');
  });
});

describe('folding', () => {
  it('folds a verse with more than FOLD_AT points and lessons together, never one at or under it', () => {
    expect(FOLD_AT).toBe(14);
    expect(isLong(verse({ points: many(10), lessons: many(4, 'lesson') }))).toBe(false);
    expect(isLong(verse({ points: many(10), lessons: many(5, 'lesson') }))).toBe(true);
    // eloquence does not count: it stays open
    expect(isLong(verse({ points: many(7), lessons: many(7, 'lesson'), eloquence: many(9, 'eloquence') }))).toBe(false);
  });

  it('puts a reason for revelation first, the rest in their order', () => {
    expect(order([point('meaning'), point('disagreement'), point('reason'), point('reading')])).toEqual([2, 0, 1, 3]);
    expect(order([point('meaning'), point('meaning')])).toEqual([0, 1]);
  });
});

describe('«في هذه الآية»', () => {
  it('names each section of a verse by its heading, with its counts, each jumping to that section', () => {
    const c = verse({
      points: [...many(8), ...Array.from({ length: 3 }, () => point('disagreement', { views: views(2) }))],
      lessons: [...many(3, 'lesson'), ...many(2, 'ruling')],
      eloquence: many(3, 'eloquence'),
    });
    expect(glance(c).counts).toEqual([
      { text: 'تفصيل المعاني', aside: '١١ سؤالًا، في ٣ منها أكثر من قول', target: 'h-points' },
      { text: 'ما استنبطه العلماء من الآية', aside: '٥ فوائد', target: 'h-lessons' },
      { text: 'ما قاله العلماء في ألفاظ الآية', aside: 'في ٣ مواضع', target: 'h-eloquence' },
    ]);
    // no dispute, no ruling: the count alone; one or two places agree with «في»
    const plain = glance(verse({ points: many(8), lessons: many(7, 'lesson'), eloquence: many(2, 'eloquence') })).counts;
    expect(plain.map((x) => x.aside)).toEqual(['٨ أسئلة', '٧ فوائد', 'في موضعين']);
    expect(glance(verse({ points: many(15), eloquence: many(1, 'eloquence') })).counts.at(-1)!.aside).toBe('في موضع واحد');
    // each point is a question with its answer, so the count names questions (app text E5)
    expect(glance(verse({ points: many(1) })).counts[0]!.aside).toBe('سؤال واحد');
    expect(glance(verse({ points: [...many(1), point('disagreement', { views: views(2) })] })).counts[0]!.aside).toBe('سؤالان، في واحد منها أكثر من قول');
  });

  it('counts a short verse too, and adds the tags, which jump to their points', () => {
    const c = verse({ points: [point('meaning'), point('reason'), point('reading')], lessons: [point('lesson')] });
    expect(glance(c)).toEqual({
      counts: [
        { text: 'تفصيل المعاني', aside: '٣ أسئلة', target: 'h-points' },
        { text: 'ما استنبطه العلماء من الآية', aside: 'فائدة واحدة', target: 'h-lessons' },
      ],
      tags: [
        { text: 'ما رُوي في سبب نزولها', target: 'p1' },
        { text: 'قراءة أخرى', target: 'p2' },
      ],
    });
  });

  // knowledge-layer spec K1 (D85): the label follows al-Muharrar's verdict; the old wording only while there is none
  it('tags a reason point «سبب نزول الآية» only where al-Muharrar establishes it, none where not, the old wording without a verdict', () => {
    const tagOf = (p: Point) => glance(verse({ points: [point('meaning'), p] })).tags;
    expect(tagOf(point('reason', { reason: verdict('established') }))).toEqual([{ text: 'سبب نزول الآية', target: 'p1' }]);
    expect(tagOf(point('reason', { reason: verdict('not-established') }))).toEqual([]);
    expect(tagOf(point('reason'))).toEqual([{ text: 'ما رُوي في سبب نزولها', target: 'p1' }]);
    expect(reasonTag(point('reason', { reason: verdict('established') }))).toBe('سبب نزول الآية');
    expect(reasonTag(point('reason', { reason: verdict('not-established') }))).toBeNull();
    expect(reasonTag(point('reason'))).toBe('ما رُوي في سبب نزولها');
    expect(reasonTag(point('meaning'))).toBeNull();
    // two reason points (2:187): the established one is the one the line jumps to
    const two = verse({ points: [point('reason', { reason: verdict('not-established') }), point('reason', { reason: verdict('established') })] });
    expect(glance(two).tags).toEqual([{ text: 'سبب نزول الآية', target: 'p1' }]);
  });

  it('shows no tag for a disagreement (on most verses)', () => {
    expect(glance(verse({ points: [point('disagreement', { views: views(2) })] })).tags).toEqual([]);
  });
});

const cited = (seg: string) => ({ text: 'جملة للاختبار', cites: [{ seg, quote: 'نص' }] });

describe('source line', () => {
  const segs = new Map<string, Segment>();
  const s = cited;
  it('names each book once, in the order first cited, the views included', () => {
    const p = point('disagreement', {
      sentences: [s('saadi:2:255'), s('tabari:2:255')],
      views: [
        { label: 'أ', holders: [], sentences: [s('ibn-kathir:2:255'), s('saadi:2:255')] },
        { label: 'ب', holders: [], sentences: [s('ibn-uthaymin-tafsir:2:255')] },
      ],
    });
    expect(sourceBooks(pointSentences(p), segs)).toEqual(['saadi', 'tabari', 'ibn-kathir', 'ibn-uthaymin']);
  });
});

describe('disputed hard words', () => {
  const c = verse({
    key: '2:30',
    points: [
      point('meaning', { q: 'ما معنى ⟦2:30:3⟧؟' }),
      point('disagreement', { q: 'ما معنى ⟦2:30:5-6⟧؟', views: views(4) }),
      point('disagreement', { q: 'سؤال عام', views: views(2), sentences: [{ ...sentence, words: [9, 10] }] }),
    ],
  });
  it('finds the disagreement whose heading quotes the word, or whose sentences explain it', () => {
    expect(disputeAt(c, 5)).toEqual({ id: 'p1', views: 4 });
    expect(disputeAt(c, 6)).toEqual({ id: 'p1', views: 4 });
    expect(disputeAt(c, 10)).toEqual({ id: 'p2', views: 2 });
    expect(disputeAt(c, 3)).toBeNull();
    expect(disputeAt(c, 7)).toBeNull();
  });
  it('ignores words of other verses quoted in a heading', () => {
    expect(disputeAt(verse({ key: '2:31', points: [point('disagreement', { q: '⟦2:30:5⟧', views: views(2) })] }), 5)).toBeNull();
  });
});

describe('library index', () => {
  it('lists every book of books.ts in the same order, with the same parts, but the books quoted only on a page', () => {
    expect(library.map((b) => b.id)).toEqual(books.filter((b) => !pageOnly(b)).map((b) => b.id));
    // those give their own title (books.ts), and the first frame's files hold nothing of them
    for (const b of books.filter(pageOnly)) {
      expect([b.title?.length, b.by?.length, titles[b.id]], b.id).toEqual([expect.any(Number), expect.any(Number), undefined]);
      expect(refById.has(b.id), b.id).toBe(false);
    }
    for (const b of books.filter((x) => !pageOnly(x))) {
      const ref = refById.get(b.id)!;
      expect(ref.parts ?? [], b.id).toEqual((b.sections ?? []).map((x) => x.id));
      for (const part of ref.parts ?? []) expect(refById.get(part)).toBe(ref);
    }
  });
  it('keeps a group of books together, with one author, one use and one rule (the method page shows them once)', () => {
    const groups = Map.groupBy(
      books.filter((b) => b.group),
      (b) => b.group!,
    );
    expect([...groups.keys()]).toEqual(['uthaymin-terms', 'samarrai']);
    for (const [group, list] of groups) {
      const at = books.indexOf(list[0]!);
      expect(books.slice(at, at + list.length), `${group}: together in the library`).toEqual(list);
      for (const b of list) expect([b.author, b.by, b.roles, b.note], b.id).toEqual([list[0]!.author, list[0]!.by, list[0]!.roles, list[0]!.note]);
    }
    // al-Samarra'i's ten (D72): wording points only, and the last books of the library
    expect(groups.get('samarrai')).toHaveLength(10);
    expect(groups.get('samarrai')![0]!.roles).toEqual(['eloquence']);
    expect(books.at(-1)!.group).toBe('samarrai');
    // Ibn 'Uthaymin's books quoted for the glossary alone (D92)
    expect(groups.get('uthaymin-terms')!.map((b) => [b.id, b.roles])).toEqual(
      [
        'sharh-wasitiyya',
        'sharh-safariniyya',
        'sharh-thalathat-al-usul',
        'usul-min-ilm-al-usul',
        'mustalah-hadith',
        'sharh-mumti',
        'majmu-fatawa-uthaymin',
      ].map((id) => [id, ['terms']]),
    );
  });
});

describe('the claim that the authors are of Ahl al-Sunna (method page)', () => {
  // the roles whose books give the meaning, rulings or creed: their authors are the claim's
  const claimed = new Set(['meaning', 'lessons', 'connections', 'conflicts', 'questions', 'definitions', 'terms']);
  /** the books of such a role whose author has no standing on any of his books (an author is his `author` line) */
  const unproved = (list: Book[]) =>
    list.filter(
      (b) =>
        [...b.roles, ...(b.sections ?? []).flatMap((x) => x.roles)].some((r) => claimed.has(r)) && !list.some((x) => standings[x.id] && x.author === b.author),
    );
  it('rests on a standing on a book of every such author, so a new book of such a role with no proof fails', () => {
    expect(unproved(books)).toEqual([]);
    const fresh = { ...bookById.get('siraj')!, id: 'new-tafsir', author: 'مؤلف جديد', roles: ['meaning'] } as Book;
    expect(unproved([...books, fresh]).map((b) => b.id)).toEqual(['new-tafsir']);
  });
  it('gives each author one standing, under a book of the library, quoting one, and a name for the claim', () => {
    const proved = books.filter((b) => standings[b.id]);
    // each standing is under a book (not a section), and they are in the library's order
    expect(Object.keys(standings)).toEqual(proved.map((b) => b.id));
    for (const [author, list] of Map.groupBy(proved, (b) => b.author))
      expect(
        list.map((b) => b.id),
        author,
      ).toHaveLength(1);
    for (const [id, s] of [...Object.entries(standings), ['ibnHazm', ibnHazmProof] as const, ...sectsProof.map((x, i) => [`sects${i}`, x] as const)]) {
      expect(bookById.get(s.book), id).toBeDefined();
      expect(s.said, id).toMatch(/^[\u0600-\u06ff«» ،]+$/);
    }
    expect(proved.map(standingWho)).toEqual([
      'الطبري',
      'ابن كثير',
      'السعدي',
      'الذين كتبوا «التفسير الميسر»',
      'ابن عثيمين',
      'ابن تيمية',
      'الشنقيطي',
      'الذين كتبوا «المختصر في تفسير القرآن الكريم»',
    ]);
  });
});

describe('device definitions', () => {
  it('quote a book of the library that defines device labels, with its page; the rest show their label alone', () => {
    const defined = devices.filter((d) => d.definition);
    expect(defined).toHaveLength(14);
    // Ibn 'Uthaymin's, but for the two his books do not define: al-Sa'di's rule on verse endings, Ibn Taymiyya's on words
    const by: Partial<Record<string, string>> = { khatm: 'السعدي', ikhtiyar: 'ابن تيمية' };
    for (const d of defined) {
      const book = bookById.get(d.definition!.book);
      expect(book?.roles, d.id).toContain('definitions');
      expect(book?.by, d.id).toBe(by[d.id] ?? 'ابن عثيمين');
      expect(d.definition!.page).toBeGreaterThan(0);
      expect(d.definition!.quote.length).toBeGreaterThan(20);
    }
    expect(devices.filter((d) => !d.definition).map((d) => d.id)).toEqual(['taqdim', 'tarif', 'ifrad', 'tawkid', 'udul']);
  });
});

describe('method page and settings', () => {
  it('has an Arabic label for every role the library uses, its parts included', () => {
    for (const b of books)
      for (const r of [...b.roles, ...(b.sections ?? []).flatMap((x) => x.roles)]) expect(roleNames[r], `${b.id}: ${r}`).toMatch(/^[\u0600-\u06ff ؟]+$/);
  });
  it('keeps «افتح الكل دائمًا» as a boolean, off by default', () => {
    expect(defaults.openAll).toBe(false);
    expect(validSettings({ openAll: true })).toEqual({ openAll: true });
    expect(validSettings({ openAll: 'yes' })).toEqual({});
  });
});

describe('a view held and chosen by one person', () => {
  const view = (holders: string[], preferredBy?: string[]): View => ({ label: 'x', holders, sentences: [], ...(preferredBy ? { preferredBy } : {}) });
  it('names the person once when the only holder is the only chooser («قاله الطبري واختاره»)', () => {
    expect(heldAndChosen(view(['الطبري'], ['الطبري']))).toBe('الطبري');
  });
  it('keeps both lines when others held it too, another chose it, or no one chose it', () => {
    expect(heldAndChosen(view(['الطبري', 'ابن كثير'], ['الطبري']))).toBeNull();
    expect(heldAndChosen(view(['مجاهد'], ['الطبري']))).toBeNull();
    expect(heldAndChosen(view(['الطبري'], ['الطبري', 'ابن كثير']))).toBeNull();
    expect(heldAndChosen(view(['الطبري']))).toBeNull();
    expect(heldAndChosen(view([], ['الطبري']))).toBeNull();
  });
  it('takes two names of one person as one, when told so (the cards know «ابن جرير» is «الطبري»)', () => {
    const card: Record<string, string> = { الطبري: 'tabari', 'ابن جرير': 'tabari', مجاهد: 'mujahid' };
    const same = (a: string, b: string) => a === b || (!!card[a] && card[a] === card[b]);
    expect(heldAndChosen(view(['ابن جرير'], ['الطبري']), same)).toBe('ابن جرير');
    expect(heldAndChosen(view(['مجاهد'], ['الطبري']), same)).toBeNull();
  });
});
