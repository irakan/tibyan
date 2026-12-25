// The al-Samarra'i builder (samarrai.ts): its creed guard, where a passage is filed, and the segment it makes of a
// verse's passages.
import { describe, expect, it } from 'vitest';
import { bookSegment, creedHits, creedVerdict, cutParagraphs, placed, textDigest, type Passage } from './samarrai.ts';

const passage = (over: Partial<Passage>): Passage => ({
  id: 'tabir:p52:1',
  book: 'tabir',
  page: 52,
  pageMarks: [{ at: 0, page: over.page ?? 52 }],
  text: 'قدم الجار والمجرور للاهتمام والقصر',
  verses: ['2:23'],
  method: 'scan-read',
  ...over,
});

describe('creed guard', () => {
  it('flags attributes and ta’wil labels, in any clitic form', () => {
    for (const t of ['ويبقى وجه ربك أي ذاته', 'فهذا مجاز مرسل', 'بأعيننا أي برعايتنا', 'وبيده الملك', 'الله يستهزئ بهم', 'ثم استوى على العرش'])
      expect(creedHits(t).length, t).toBeGreaterThan(0);
    expect(creedHits('قدم الجار والمجرور للاهتمام والقصر')).toEqual([]);
  });
  it('drops a flagged passage nobody reviewed, and one the review dropped', () => {
    const p = passage({ text: 'والوجه هو الذات، وهذا مجاز مرسل' });
    expect(creedVerdict(p, {}).keep).toBe(false);
    expect(creedVerdict(p, {}).reason).toMatch(/not reviewed/);
    expect(creedVerdict(p, { [p.id]: { keep: false, reason: 'ta’wil of the Face', digest: textDigest(p.text) } })).toMatchObject({
      keep: false,
      reason: 'ta’wil of the Face',
    });
  });
  it('keeps an unflagged passage, a flagged one the review kept, and drops a reader’s flag alone', () => {
    expect(creedVerdict(passage({}), {}).keep).toBe(true);
    const p = passage({ text: 'فجمع بينهما ليدل على أن وصفه الثابت والمتجدد هو الرحمة' });
    expect(creedVerdict(p, { [p.id]: { keep: true, reason: 'affirms mercy', digest: textDigest(p.text) } }).keep).toBe(true);
    expect(creedVerdict(passage({ creedFlags: ['…'] }), {}).keep).toBe(false);
  });
  it('drops an unflagged passage the review dropped (an excluded author’s words)', () => {
    const p = passage({ text: 'وجاء في (الكشاف): «لا تعبدون إخبار في معنى النهي»' });
    expect(creedHits(p.text)).toEqual([]);
    expect(creedVerdict(p, { [p.id]: { keep: false, reason: 'al-Kashshaf’s words', digest: textDigest(p.text) } }).keep).toBe(false);
  });
  it('drops a kept passage whose text changed after the review', () => {
    const p = passage({ text: 'فجمع بينهما ليدل على أن وصفه الثابت والمتجدد هو الرحمة' });
    const d = { [p.id]: { keep: true, reason: 'affirms mercy', digest: textDigest(p.text) } };
    expect(creedVerdict({ ...p, text: p.text + '، أي إرادة الإنعام' }, d)).toMatchObject({ keep: false, reason: expect.stringMatching(/changed/) });
  });
});

describe('placement: only under the verses it discusses', () => {
  // «أعوذ بالله» (2:67) fits a context of punishment, which he shows by quoting 2:65–66: they are context, not discussed
  const p = passage({ id: 'tabir:p248:3', verses: ['2:67'], context: ['2:65', '2:66', '2:163'] });
  it('is filed under a verse it discusses', () => {
    expect(placed('2:67', [p])).toEqual([p]);
  });
  it('is never filed under a verse it quotes only as context or in a count', () => {
    expect(() => placed('2:65', [p])).toThrow(/only as context/);
    expect(() => placed('2:163', [p])).toThrow(/only as context/);
  });
  it('is never filed under a verse it does not discuss at all', () => {
    expect(() => placed('2:68', [p])).toThrow(/does not discuss/);
  });
  it('rejects a verse listed as both discussed and context', () => {
    expect(() => placed('2:67', [{ ...p, verses: ['2:66', '2:67'] }])).toThrow(/both discussed and context/);
  });
});

describe('segment of a verse’s passages', () => {
  it('joins the passages in print order by a «…» line, with their page marks', () => {
    const a = passage({ id: 'tabir:p60:1', page: 60, pageMarks: [{ at: 0, page: 60 }, { at: 7, page: 61 }], text: 'الأولى الثانية' });
    const b = passage({ id: 'tabir:p52:1', page: 52, text: 'قبلها' });
    const seg = bookSegment('tabir', '2:23', [a, b]);
    expect(seg).toMatchObject({ id: 'samarrai-tabir:2:23', book: 'samarrai-tabir', covers: ['2:23'], page: 52, text: 'قبلها\n…\nالأولى الثانية' });
    expect(seg.pageMarks).toEqual([
      { at: 0, page: 52 },
      { at: 8, page: 60 },
      { at: 15, page: 61 },
    ]);
    expect(seg.text.slice(15)).toBe('الثانية');
    expect(seg.vol).toBeUndefined();
  });
  it('carries the volume of a multi-volume book', () => {
    const seg = bookSegment('asila', '2:2', [passage({ id: 'asila:v1p7:1', book: 'asila', vol: '1', page: 7 })]);
    expect(seg).toMatchObject({ vol: '1', page: 7, pageMarks: [{ at: 0, vol: '1', page: 7 }] });
  });
});

describe('paragraphs cut by the review', () => {
  // three paragraphs; page 61 starts inside the second
  const p = passage({ page: 60, text: 'الأول\nالثاني يبدأ ثم يتم\nالثالث', pageMarks: [{ at: 0, page: 60 }, { at: 18, page: 61 }] });
  it('leaves a «…» line for a cut paragraph, and moves a page mark inside it to where the text resumes', () => {
    const c = cutParagraphs(p, [{ start: 'الثاني' }]);
    expect(c.text).toBe('الأول\n…\nالثالث');
    expect(c.pageMarks).toEqual([
      { at: 0, page: 60 },
      { at: 8, page: 61 },
    ]);
    expect(c.text.slice(8)).toBe('الثالث');
  });
  it('shifts later page marks, and takes the first kept paragraph’s page when the first is cut', () => {
    const c = cutParagraphs(p, [{ start: 'الأول' }]);
    expect(c.text).toBe('…\nالثاني يبدأ ثم يتم\nالثالث');
    expect(c.pageMarks).toEqual([
      { at: 0, page: 60 },
      { at: 14, page: 61 },
    ]);
    expect(c.text.slice(14)).toBe('ثم يتم\nالثالث');
  });
  it('fails a cut that does not start exactly one paragraph', () => {
    expect(() => cutParagraphs(p, [{ start: 'الرابع' }])).toThrow(/starts 0 paragraphs/);
  });
});
