import { describe, expect, it } from 'vitest';
import { locate, paragraphs, quotedText } from '../../src/lib/content/cites.ts';
import { citeView, locateCites } from '../../src/lib/explain/locate.ts';
import type { VerseContent } from '../../src/lib/content/schema.ts';
import { readFileSync } from 'node:fs';
import { spanFree, type Spanned } from '../../src/lib/content/takhrij-text.ts';
import { normaliseStrict } from '../../src/lib/text/normalise.ts';
import { quoteError } from '../../pipeline/check/verse.ts';
import { root, sources } from './data.ts';

/** A segment with its takhrij marked by «[…]» pairs of the given texts, as the builder writes them. */
function seg(text: string, ...brackets: string[]): Spanned {
  let from = 0;
  const takhrij = brackets.map((b) => {
    const start = text.indexOf(b, from);
    if (start < 0) throw new Error(`no ${b}`);
    from = start + b.length;
    return { start, end: from };
  });
  return { text, takhrij };
}
const pieces = (s: Spanned, quote: string) => locate(s, quote)!.parts.map((p) => s.text.slice(p.start, p.end));
const verdict = (s: Spanned, quote: string) => quoteError(s, 'ibn-kathir:2:83', quote);

describe("al-Yasir's takhrij in a segment's text", () => {
  const s = seg('وَأَخْرَجَهُ مُسْلِمٌ فِي صَحِيحِهِ [٢٦٢٦]، وَالتِّرْمِذِيُّ عَنْ أَبِي ذَرٍّ', '[٢٦٢٦]');

  it('the span-free view leaves out each takhrij with the space before it, and maps back to the text', () => {
    const view = spanFree(s);
    expect(view.text).toBe('وَأَخْرَجَهُ مُسْلِمٌ فِي صَحِيحِهِ، وَالتِّرْمِذِيُّ عَنْ أَبِي ذَرٍّ');
    expect([...view.text].every((ch, i) => s.text[view.map[i]!] === ch)).toBe(true);
  });

  it('a quote wholly inside a takhrij is the editors’ words: found, one part, allowed at any length', () => {
    const at = locate(s, '[٢٦٢٦]')!;
    expect(at.where).toBe('takhrij');
    expect(pieces(s, '[٢٦٢٦]')).toEqual(['[٢٦٢٦]']);
    expect(verdict(s, '[٢٦٢٦]')).toBeNull();
  });

  it('a quote with a takhrij inside it reads across it: matched, highlighted in 2 parts around it', () => {
    const quote = 'فِي صَحِيحِهِ، وَالتِّرْمِذِيُّ';
    const at = locate(s, quote)!;
    expect(at.where).toBe('text');
    expect(pieces(s, quote)).toEqual(['فِي صَحِيحِهِ', '، وَالتِّرْمِذِيُّ']);
    expect(quotedText(s, at)).toBe(quote);
    expect(verdict(s, quote)).toBeNull();
  });

  it('a quote over a takhrij’s edge is refused, and the message says so', () => {
    for (const quote of ['صَحِيحِهِ [٢٦٢٦', '٢٦٢٦]، وَالتِّرْمِذِيُّ عَنْ', 'فِي صَحِيحِهِ [٢٦٢٦]، وَالتِّرْمِذِيُّ']) {
      expect(locate(s, quote)!.where, quote).toBe('across');
      expect(verdict(s, quote), quote).toMatch(/over the edge of al-Yasir's takhrij/);
    }
  });

  it('a quote clear of every takhrij is found as before, and keeps the length limits', () => {
    expect(pieces(s, 'وَالتِّرْمِذِيُّ عَنْ أَبِي ذَرٍّ')).toEqual(['وَالتِّرْمِذِيُّ عَنْ أَبِي ذَرٍّ']);
    expect(verdict(s, 'عَنْ أَبِي')).toMatch(/too short/);
    expect(verdict(s, 'وَأَخْرَجَهُ الْبُخَارِيُّ فِي صَحِيحِهِ')).toMatch(/not found/);
  });

  it('a takhrij at offset 0', () => {
    const t = seg('[البخاري/ ١] قَالَ ابْنُ عَبَّاسٍ: هُوَ الْحَمْدُ', '[البخاري/ ١]');
    expect(spanFree(t).text).toBe(' قَالَ ابْنُ عَبَّاسٍ: هُوَ الْحَمْدُ');
    expect(locate(t, 'البخاري/ ١')!.where).toBe('takhrij');
    expect(pieces(t, 'قَالَ ابْنُ عَبَّاسٍ')).toEqual(['قَالَ ابْنُ عَبَّاسٍ']);
    expect(locate(t, '١] قَالَ ابْنُ')!.where).toBe('across');
  });

  it('a takhrij at the end of the text', () => {
    const t = seg('رَوَاهُ مُسْلِمٌ فِي صَحِيحِهِ [١٦٣١]', '[١٦٣١]');
    expect(spanFree(t).text).toBe('رَوَاهُ مُسْلِمٌ فِي صَحِيحِهِ');
    expect(locate(t, '[١٦٣١]')!.where).toBe('takhrij');
    expect(pieces(t, 'رَوَاهُ مُسْلِمٌ فِي صَحِيحِهِ')).toEqual(['رَوَاهُ مُسْلِمٌ فِي صَحِيحِهِ']);
    expect(locate(t, 'صَحِيحِهِ [١٦٣١')!.where).toBe('across');
  });

  it('two adjacent takhrij: read across together, each quotable alone, never both in one quote', () => {
    const t = seg('عَنْ أَبِي هُرَيْرَةَ [البخاري/ ١] [مسلم/ ٢]، قَالَ: كَذَا وَكَذَا', '[البخاري/ ١]', '[مسلم/ ٢]');
    expect(spanFree(t).text).toBe('عَنْ أَبِي هُرَيْرَةَ، قَالَ: كَذَا وَكَذَا');
    expect(pieces(t, 'أَبِي هُرَيْرَةَ، قَالَ: كَذَا')).toEqual(['أَبِي هُرَيْرَةَ', '، قَالَ: كَذَا']);
    expect(locate(t, '[مسلم/ ٢]')!.where).toBe('takhrij');
    expect(locate(t, '[البخاري/ ١] [مسلم/ ٢]')!.where).toBe('across');
  });

  it('a text without takhrij is matched as it always was', () => {
    const t = 'قال  أبو\nجعفر: والصـواب عندنا';
    const at = locate(t, 'أبو جعفر: والصواب')!;
    expect(at.where).toBe('text');
    expect(t.slice(at.start, at.end)).toBe('أبو\nجعفر: والصـواب');
  });
});

// A lead-in (D82): the committee's words in place of Ibn Kathir's «قال البخاري: حدثنا … عن أبي هريرة», which are
// left out there, so the span-free view has an omission where it stands.
describe("al-Yasir's lead-ins in a segment's text", () => {
  /** A segment with one lead-in, `lead`, found in `text`. */
  const withLead = (text: string, lead: string): Spanned => {
    const start = text.indexOf(lead);
    if (start < 0) throw new Error(`no ${lead}`);
    return { text, takhrij: [{ start, end: start + lead.length, replaces: true }] };
  };
  const lead = 'روى البخاري [١٢٣] عن أبي هريرة';
  const s = withLead(`قَالَ ابْنُ عَبَّاسٍ: هُوَ الذِّكْرُ.\n${lead} قَالَ: قَالَ رَسُولُ اللَّهِ ﷺ: "الدِّينُ النَّصِيحَةُ"`, lead);

  it('the span-free view cuts a lead-in with the white space around it and puts an omission in its place', () => {
    const view = spanFree(s);
    expect(view.text).toBe('قَالَ ابْنُ عَبَّاسٍ: هُوَ الذِّكْرُ.\n…\nقَالَ: قَالَ رَسُولُ اللَّهِ ﷺ: "الدِّينُ النَّصِيحَةُ"');
    // every character of the view maps back to the text, the omission to the lead-in's start
    const at = s.text.indexOf(lead);
    expect([...view.text].every((ch, i) => s.text[view.map[i]!] === ch || view.map[i] === at)).toBe(true);
  });

  it('a lead-in next to an omission the abridgement already has adds no second one', () => {
    const t = withLead(`قَالَ ابْنُ عَبَّاسٍ: هُوَ الذِّكْرُ.\n…\n${lead} قَالَ: نَعَمْ`, lead);
    expect(spanFree(t).text).toBe('قَالَ ابْنُ عَبَّاسٍ: هُوَ الذِّكْرُ.\n…\nقَالَ: نَعَمْ');
  });

  it('a quote wholly inside a lead-in is the committee’s words: found as takhrij, allowed', () => {
    expect(locate(s, lead)!.where).toBe('takhrij');
    expect(verdict(s, lead)).toBeNull();
  });

  it('a quote of Ibn Kathir’s words after a lead-in is found in the text', () => {
    const quote = 'قَالَ رَسُولُ اللَّهِ ﷺ: "الدِّينُ النَّصِيحَةُ"';
    expect(locate(s, quote)!.where).toBe('text');
    expect(verdict(s, quote)).toBeNull();
  });

  it('a quote never reads across a lead-in, the words it stands for being left out there', () => {
    const quote = 'هُوَ الذِّكْرُ. قَالَ: قَالَ رَسُولُ اللَّهِ';
    expect(locate(s, quote)).toBeNull();
    expect(verdict(s, quote)).toMatch(/not found/);
  });

  it('a quote over a lead-in’s edge mixes the committee’s words with Ibn Kathir’s, and is refused', () => {
    const quote = 'عن أبي هريرة قَالَ: قَالَ رَسُولُ اللَّهِ';
    expect(locate(s, quote)!.where).toBe('across');
    expect(verdict(s, quote)).toMatch(/over the edge of al-Yasir's takhrij/);
  });
});

// One of the cites written before the takhrij went in (content/verses/2/124.json, a hadith's source).
describe('a real quote typed before the takhrij went in (Ibn Kathir on 2:124)', () => {
  const ik = sources(2, 124).segments.find((x) => x.id === 'ibn-kathir:2:124')!;
  const quote = 'قُلْتُ: وَقَرِيبٌ مِنْ هَذَا مَا ثَبَتَ فِي صَحِيحِ مُسْلِمٍ، عَنْ عَائِشَةَ، رَضِيَ اللَّهُ عَنْهَا';

  it('reads across «[٢٦١]»: found in 2 parts, the takhrij between them left out', () => {
    const at = locate(ik, quote)!;
    expect(at.where).toBe('text');
    expect(at.parts).toHaveLength(2);
    expect(ik.text.slice(at.parts[0]!.end, at.parts[1]!.start)).toBe(' [٢٦١]');
    // the edition's own characters (its marks in its own order), the same words as the quote
    expect(normaliseStrict(quotedText(ik, at))).toBe(normaliseStrict(quote));
    expect(quoteError(ik, ik.id, quote)).toBeNull();
  });

  it('is highlighted in the book’s text in 2 marks, the takhrij between them unmarked, and shown without it', () => {
    const base = JSON.parse(readFileSync(`${root}/tests/fixtures/content/verses/2/42.json`, 'utf8')) as VerseContent;
    const c: VerseContent = { ...base, key: '2:124', summary: [{ text: 'جملة للاختبار', cites: [{ seg: ik.id, quote }] }], points: [], lessons: [] };
    const located = locateCites(c, new Map([[ik.id, ik]]));
    expect(located).toHaveLength(2);
    const marked = paragraphs(ik, located)
      .flatMap((p) => p.runs)
      .filter((r) => r.ids.length)
      .map((r) => r.text);
    expect(marked).toHaveLength(2);
    expect(marked.join('')).not.toContain('[');
    expect(normaliseStrict(citeView({ seg: ik.id, quote }, ik, undefined).text)).toBe(normaliseStrict(quote));
  });
});
