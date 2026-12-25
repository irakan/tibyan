// The verse-quote check (quotes.ts): what it accepts as the mushaf's words and what it flags, then every quotation in
// content/sources, and the fixes (pipeline/build/quote-fixes.json) all applied.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { check, loadMushaf, quoteOk } from './quotes.ts';
import { applyQuoteFixes, loadQuoteFixes } from '../lib/quote-fixes.ts';
import { contentDir } from '../lib/paths.ts';
import type { Segment } from '../../src/lib/content/schema.ts';

const m = loadMushaf();
const seg = (text: string, extra: Partial<Segment> = {}): Segment => ({ id: 'x:2:11', book: 'x', text, covers: ['2:11'], ...extra });

describe('quoteOk', () => {
  it.each([
    ['ذلك الكتاب لا ريب فيه', 'the modern spelling'],
    ['ذلك الكتب لا ريب فيه هدى للمتقين', 'the Uthmani spelling without its marks'],
    ['يَا أَيُّهَا الَّذِينَ آمَنُوا اتَّقُوا اللَّهَ', 'a vocative the mushaf writes as one word («يٰٓأيها»)'],
    ['قال يا آدم أنبئهم بأسمائهم', 'a split vocative next to a word spelled differently'],
    ['أو ليس الذي خلق السموات والأرض بقادر', 'two words the mushaf joins («أوليس»)'],
    ['أينما تكونوا يأت بكم الله', 'two words the mushaf splits («أين ما»)'],
    ['والذين يؤمنون بالغيب', 'a «و» the verse does not have before its first word'],
    ['إن الذين كفروا سواء عليهم ... لا يؤمنون', 'pieces joined by «...»'],
    ['إن الصفا والمروة من شعائر الله .. فلا جناح عليه', 'pieces joined by «..»'],
  ])('accepts «%s»: %s', (q) => expect(quoteOk(q, m)).toBe(true));

  it.each([
    ['وإذا قيل لهم لا تفسدوا في الأرض قالوا إنما نح مصلحون', 'a dropped letter'],
    ['إن الذين يكتمون ما أنزلنا من البيانات والهدى', 'a word changed by one letter'],
    ['وإذ قال الله يا عيسى ابن مريم أنت قلت للناس', 'a dropped hamza that changes the sense («أأنت»)'],
    ['يا أيها الذين أمنوا اتقوا الله', 'a missing madda, in a book with modern spelling'],
  ])('flags «%s»: %s', (q) => expect(quoteOk(q, m)).toBe(false));

  it("accepts the print's «أ» for «ءا» only in a book that prints the mushaf's script", () => {
    const q = 'ومن يرتدد منكم عن دينه فيمت وهو كافر فأولئك حبطت أعملهم فى الدنيا والأخرة';
    expect(quoteOk(q, m)).toBe(false);
    expect(quoteOk(q, m, true)).toBe(true);
  });

  it('does not judge a one-word quotation', () => expect(quoteOk('الرحمن', m)).toBeNull());
});

describe('applyQuoteFixes', () => {
  const fix = { book: 'x', find: '﴿إنما نح مصلحون﴾', replace: '﴿إنما نحن مصلحون﴾', why: 'test' };

  it('corrects the text and moves the offsets after it', () => {
    const text = 'قالوا: ﴿إنما نح مصلحون﴾ أي: نحن أهل الصلاح';
    const after = text.indexOf(' أي');
    const r = applyQuoteFixes(
      seg(text, {
        pageMarks: [
          { at: 0, page: 1 },
          { at: after, page: 2 },
        ],
      }),
      [fix],
    );
    expect(r.seg.text).toBe('قالوا: ﴿إنما نحن مصلحون﴾ أي: نحن أهل الصلاح');
    expect(r.seg.pageMarks).toEqual([
      { at: 0, page: 1 },
      { at: after + 1, page: 2 },
    ]);
    expect(r.applied).toEqual([fix]);
  });

  it('changes nothing the second time, nor in another book', () => {
    const once = applyQuoteFixes(seg('﴿إنما نح مصلحون﴾'), [fix]).seg;
    expect(applyQuoteFixes(once, [fix]).applied).toEqual([]);
    expect(applyQuoteFixes(seg('﴿إنما نح مصلحون﴾', { book: 'y' }), [fix]).applied).toEqual([]);
  });
});

describe('the content', () => {
  const segments: Segment[] = [];
  for (const s of readdirSync(path.join(contentDir, 'sources')))
    for (const f of readdirSync(path.join(contentDir, 'sources', s)))
      segments.push(...(JSON.parse(readFileSync(path.join(contentDir, 'sources', s, f), 'utf8')) as { segments: Segment[] }).segments);

  it('every Quran quotation in the books matches the mushaf or is explained in quotes-allow.json', { timeout: 60_000 }, () => {
    const { hits, stale } = check();
    expect(hits.map((h) => `${h.seg} «${h.quote}»`)).toEqual([]);
    expect(stale.map((s) => `${s.seg} «${s.quote}»`)).toEqual([]);
  });

  it('every fix in quote-fixes.json is applied, and still names text of its book', () => {
    const fixes = loadQuoteFixes();
    const pending = fixes.filter((f) => segments.some((s) => s.book === f.book && s.text.includes(f.find)));
    const unused = fixes.filter((f) => !segments.some((s) => s.book === f.book && s.text.includes(f.replace)));
    expect(pending.map((f) => f.find)).toEqual([]);
    expect(unused.map((f) => f.find)).toEqual([]);
    expect(segments.filter((s) => applyQuoteFixes(s, fixes).applied.length).map((s) => s.id)).toEqual([]);
  });
});
