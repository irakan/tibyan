// definition-verbatim (definitions.ts; spec §2.4, §5): a quote found on its page passes; a quote not on the page, or on
// another page than the one it cites, fails; then the devices and the five explainer cards as content/ holds them.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkDefinitions, contentPages, definitionError, explainerShapeIssues, quotesToCheck, type PageSource, type Quoted } from './definitions.ts';
import { contentDir } from '../lib/paths.ts';
import { SHAMELA_BOOKS } from '../build/books.ts';
import { explainers, type Explainer } from '../../src/lib/content/explainers.ts';

const pages: Record<string, Record<string, { text: string }>> = {
  'usul-tafsir': {
    '46': { text: 'ولا يمكن أن يقع التعارض بين آيتين مدلولهما خبري، لأنه يلزم كون إحداهما كذبا، وهو مستحيل في أخبار الله تعالى.' },
    '47': { text: 'وإذا رأيت ما يوهم التعارض من ذلك، فحاول الجمع بينهما.' },
    '53': { text: 'الإسرائيليات: الأخبار المنقولة عن بني إسرائيل من اليهود وهو الأكثر، أو من النصارى. وتنقسم هذه' },
    '54': { text: 'الأخبار إلى ثلاثة أنواع' },
  },
};
const segments: Record<string, { id: string; text: string; vol?: string; page?: number; pageMarks?: { at: number; vol?: string; page: number }[] }[]> = {
  'ibn-uthaymin': [
    {
      id: 'ibn-uthaymin:2:106',
      text: 'أول الصفحة. مثال ذلك : تحويل القبلة من بيت المقدس إلى الكعبة',
      vol: '1',
      page: 348,
      pageMarks: [{ at: 12, vol: '1', page: 349 }],
    },
    { id: 'ibn-uthaymin:2:200', text: 'كلام آخر في الصفحة نفسها من جزء آخر', vol: '2', page: 349 },
  ],
};
const src: PageSource = { stored: (book) => pages[book], segments: (book) => segments[book] ?? [] };
const q = (quote: string, book: string, page: number, extra: Partial<Quoted> = {}, vol?: string): Quoted => ({
  where: 'x',
  def: { quote, book, page, ...(vol ? { vol } : {}) },
  ...extra,
});

describe('definition-verbatim', () => {
  it('passes a quote found word for word on its page, spaces and tatweel aside', () => {
    expect(definitionError(q('ولا يمكن أن يقع التعارض بين آيتين مدلولهما خبري', 'usul-tafsir', 46), src)).toBeNull();
    expect(definitionError(q('ولا  يمكن أن يقـع التعارض', 'usul-tafsir', 46), src)).toBeNull();
  });
  it('passes a quote that runs on from its page onto the next', () => {
    expect(definitionError(q('وتنقسم هذه الأخبار إلى ثلاثة أنواع', 'usul-tafsir', 53), src)).toBeNull();
  });
  it('fails a quote that is not on the page: a changed letter, word or mark is a miss', () => {
    expect(definitionError(q('ولا يمكن أن يقع التعارض بين آيتين مدلولهما خبرى', 'usul-tafsir', 46), src)).toMatch(/not found verbatim on usul-tafsir page 46/);
    expect(definitionError(q('ولا يمكن أن يقع الاختلاف بين آيتين', 'usul-tafsir', 46), src)).toMatch(/not found verbatim/);
    expect(definitionError(q('وهو مستحيل في أخبار الله تعالى', 'usul-tafsir', 46), src)).toBeNull();
    expect(definitionError(q('وهو مستحيلٌ في أخبار الله تعالى', 'usul-tafsir', 46), src)).toMatch(/not found verbatim/);
  });
  it('fails a quote cited on the wrong page, and says which page holds it', () => {
    expect(definitionError(q('فحاول الجمع بينهما', 'usul-tafsir', 46), src)).toBe('quote is on usul-tafsir page 47, not page 46');
    expect(definitionError(q('فحاول الجمع بينهما', 'usul-tafsir', 45), src)).toMatch(/page 45 is not stored/);
  });
  it('fails a book with no stored pages, and a book the library does not have', () => {
    expect(definitionError(q('تحويل أسلوب الكلام من وجه إلى آخر', 'muqaddima-usul', 42), { ...src, stored: () => undefined })).toMatch(/no stored pages/);
    expect(definitionError(q('نص', 'no-such-book', 1), src)).toMatch(/no book/);
  });
  it("lets only the abrogation card quote a verse's segment, at its volume and page", () => {
    const qibla = 'مثال ذلك : تحويل القبلة من بيت المقدس إلى الكعبة';
    expect(definitionError(q(qibla, 'ibn-uthaymin', 349, { segmentsAllowed: true }, '1'), src)).toBeNull();
    expect(definitionError(q(qibla, 'ibn-uthaymin', 349), src)).toMatch(/not a book of role «definitions»/);
    expect(definitionError(q(qibla, 'ibn-uthaymin', 348, { segmentsAllowed: true }, '1'), src)).toMatch(/not on vol 1 p\. 348/);
    expect(definitionError(q(qibla, 'ibn-uthaymin', 349, { segmentsAllowed: true }, '2'), src)).toMatch(/not on vol 2 p\. 349/);
    expect(definitionError(q('تحويل الكعبة', 'ibn-uthaymin', 349, { segmentsAllowed: true }, '1'), src)).toMatch(/not found verbatim in any/);
  });
  it('reports each miss with where it is shown', () => {
    const issues = checkDefinitions([q('فحاول الجمع بينهما', 'usul-tafsir', 46), q('وهو مستحيل', 'usul-tafsir', 46)], src);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ where: 'x', text: 'فحاول الجمع بينهما' });
    expect(issues[0]!.message).toMatch(/^\[definition-verbatim\] /);
  });
});

/** The five cards with the first one changed. */
const card = (extra: Partial<Explainer>): Explainer[] => explainers.map((c, i) => (i ? c : { ...c, ...extra }));

describe('explainer cards: shape', () => {
  it('holds the five cards to a question for a title and a quote under every sentence', () => {
    expect(explainerShapeIssues()).toEqual([]);
    expect(explainerShapeIssues(card({ title: 'الأشياء المبهمة' })).map((i) => i.message)).toEqual([
      "a title is the reader's question, ending in «؟»",
      'a bare technical word in a title: ask the question in plain words',
    ]);
    expect(explainerShapeIssues(card({ body: [{ text: 'جملة.', quotes: [] }] }))[0]!.message).toMatch(/no quote/);
    expect(explainerShapeIssues(card({ body: [{ text: Array(36).fill('كلمة').join(' '), quotes: explainers[0]!.body[0]!.quotes }] }))[0]!.message).toMatch(
      /36 words/,
    );
    expect(explainerShapeIssues(explainers.slice(1))[0]!.message).toMatch(/must be unnamed, isr, muhkam, conflict, naskh/);
  });
  it("glosses «الإسرائيليات» once, in the first sentence of its card, and names al-Shinqiti's book in full", () => {
    const isr = explainers.find((c) => c.id === 'isr')!;
    expect(isr.title).not.toMatch(/إسرائيليات/);
    expect(isr.body[0]!.text).toMatch(/تسمّى «الإسرائيليات»/);
    expect(isr.body.slice(1).some((s) => /إسرائيليات/.test(s.text))).toBe(false);
    const conflict = explainers.find((c) => c.id === 'conflict')!;
    expect(
      conflict.body.some((s) => s.text.includes('«دفع إيهام الاضطراب عن آيات الكتاب»') && s.quotes.some((d) => d.quote.includes('للشيخ محمد الأمين الشنقيطي'))),
    ).toBe(true);
  });
});

describe('the stored pages and the content', () => {
  it('stores each Shamela page under its printed page (after its volume in a book of several), the offset held where given', () => {
    for (const [id, spec] of Object.entries(SHAMELA_BOOKS)) {
      const book = JSON.parse(readFileSync(path.join(contentDir, 'books', `${id}.json`), 'utf8')) as {
        book: string;
        shamela: number;
        offset?: number;
        pages: Record<string, { shamela: number; text: string; sha256: string }>;
      };
      expect([book.book, book.shamela, book.offset]).toEqual([id, spec.shamela, spec.offset]);
      expect(Object.values(book.pages).map((p) => p.shamela)).toEqual(spec.pages);
      for (const [n, p] of Object.entries(book.pages)) {
        expect(n, `${id} ${n}`).toMatch(spec.volumes ? /^\d+\/\d+$/ : /^\d+$/);
        if (spec.offset !== undefined) expect(Number(n), `${id} ${n}`).toBe(p.shamela + spec.offset);
        expect(p.sha256, `${id} ${n}`).toMatch(/^[0-9a-f]{64}$/);
        expect(p.text.length, `${id} ${n}`).toBeGreaterThan(200);
      }
    }
  });
  it('finds every device definition and every explainer quote on its page', async () => {
    const quotes = quotesToCheck();
    expect(quotes.filter((x) => x.where.startsWith('devices.'))).toHaveLength(12);
    expect(new Set(quotes.filter((x) => x.where.startsWith('explainers.')).map((x) => x.where.split('.')[1]))).toEqual(
      new Set(['unnamed', 'isr', 'muhkam', 'conflict', 'naskh']),
    );
    expect(checkDefinitions(quotes, await contentPages())).toEqual([]);
  }, 30_000);
});
