import { describe, expect, it } from 'vitest';
import { parseTokens, plainText, quotedText, quranTokens } from '../../src/lib/content/tokens.ts';
import { surah } from './data.ts';

describe('parseTokens', () => {
  it('reads word ranges, single words and whole verses', () => {
    expect(parseTokens('أ ⟦2:3:1-4⟧ ب ⟦2:3:5⟧ ج ⟦2:255⟧')).toEqual([
      { kind: 'text', text: 'أ ' },
      { kind: 'quran', s: 2, a: 3, from: 1, to: 4 },
      { kind: 'text', text: ' ب ' },
      { kind: 'quran', s: 2, a: 3, from: 5, to: 5 },
      { kind: 'text', text: ' ج ' },
      { kind: 'quran', s: 2, a: 255 },
    ]);
  });

  it('nests text and Quran words inside a term', () => {
    const t = parseTokens('قبل ⟦t:iman⟧الإيمان ⟦2:3:1⟧⟦/t⟧ بعد');
    expect(t).toEqual([
      { kind: 'text', text: 'قبل ' },
      {
        kind: 'term',
        id: 'iman',
        children: [
          { kind: 'text', text: 'الإيمان ' },
          { kind: 'quran', s: 2, a: 3, from: 1, to: 1 },
        ],
      },
      { kind: 'text', text: ' بعد' },
    ]);
    expect(quranTokens(t)).toEqual([{ kind: 'quran', s: 2, a: 3, from: 1, to: 1 }]);
    expect(plainText(t)).toBe('قبل الإيمان … بعد');
  });

  it('closes an unterminated term at the end and leaves plain text alone', () => {
    expect(parseTokens('⟦t:x⟧نص')).toEqual([{ kind: 'term', id: 'x', children: [{ kind: 'text', text: 'نص' }] }]);
    expect(parseTokens('لا رموز هنا')).toEqual([{ kind: 'text', text: 'لا رموز هنا' }]);
    expect(parseTokens('⟦/t⟧')).toEqual([]);
  });
});

describe('quotedText', () => {
  const RUB = '\u06de';
  // a verse that opens a quarter of a hizb: its first word carries the sign in the data
  const marked = surah(5).verses.find((v) => v.words[0]!.dk.includes(RUB))!;

  it("drops the rub' al-hizb sign from a quotation, keeping the words", () => {
    expect(marked).toBeDefined();
    const text = quotedText(marked.words, { kind: 'quran', s: 5, a: marked.a, from: 1, to: 2 });
    expect(text).not.toContain(RUB);
    expect(text).toBe(
      marked.words
        .slice(0, 2)
        .map((w) => w.dk.replace(RUB, '').trim())
        .join(' '),
    );
  });

  it('quotes a whole verse without its end marker, and a range exactly', () => {
    const v = surah(1).verses[1]!;
    const words = v.words.filter((w) => !w.end);
    expect(quotedText(v.words, { kind: 'quran', s: 1, a: 2 })).toBe(words.map((w) => w.dk).join(' '));
    expect(quotedText(v.words, { kind: 'quran', s: 1, a: 2, from: 2, to: 3 })).toBe(`${words[1]!.dk} ${words[2]!.dk}`);
  });
});
