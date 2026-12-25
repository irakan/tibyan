import { describe, expect, it } from 'vitest';
import { locate, pageAt, paragraphs } from '../../src/lib/content/cites.ts';
import { normaliseStrict, normaliseStrictMapped } from '../../src/lib/text/normalise.ts';
import { sources } from './data.ts';

describe('locate', () => {
  it('finds a quote whose spacing and tatweel differ from the source', () => {
    const text = 'قال  أبو\nجعفر: والصـواب عندنا';
    const span = locate(text, 'أبو جعفر: والصواب')!;
    expect(text.slice(span.start, span.end)).toBe('أبو\nجعفر: والصـواب');
    expect(locate(text, 'غير موجود')).toBeNull();
  });

  it('finds quotes taken from every real source segment, at the right offsets', () => {
    for (const seg of sources(2, 255).segments) {
      const at = Math.floor(seg.text.length / 3);
      const quote = seg.text.slice(at, at + 60);
      const span = locate(seg.text, quote)!;
      expect(span, seg.id).not.toBeNull();
      expect(normaliseStrict(seg.text.slice(span.start, span.end))).toBe(normaliseStrict(quote));
    }
  });

  it('maps each normalised character back to the original', () => {
    const { text, map } = normaliseStrictMapped('  ا\u0640ب   ج ');
    expect(text).toBe('اب ج');
    expect(map).toEqual([2, 4, 5, 8]);
  });
});

describe('pageAt', () => {
  const seg = {
    vol: '1',
    page: 10,
    pageMarks: [
      { at: 0, page: 10 },
      { at: 100, page: 11 },
      { at: 250, vol: '2', page: 1 },
    ],
  };
  it('uses the last mark at or before the offset, keeping the volume', () => {
    expect(pageAt(seg, 0)).toEqual({ vol: '1', page: 10 });
    expect(pageAt(seg, 99)).toEqual({ vol: '1', page: 10 });
    expect(pageAt(seg, 100)).toEqual({ vol: '1', page: 11 });
    expect(pageAt(seg, 300)).toEqual({ vol: '2', page: 1 });
  });
  it('falls back to the segment', () => {
    expect(pageAt({ vol: '3', page: 7 }, 50)).toEqual({ vol: '3', page: 7 });
  });
});

describe('paragraphs', () => {
  it('splits on new lines, cuts runs at spans and page marks, and turns «…» lines into gaps', () => {
    const text = 'أول سطر\n…\nثاني سطر طويل';
    const paras = paragraphs(
      {
        text,
        pageMarks: [
          { at: 0, page: 1 },
          { at: 14, page: 2 },
        ],
      },
      [{ id: 's0', start: 4, end: 7 }],
    );
    expect(paras.map((p) => !!p.gap)).toEqual([false, true, false]);
    expect(paras[0]!.runs.map((r) => [r.text, r.ids])).toEqual([
      ['أول ', []],
      ['سطر', ['s0']],
    ]);
    expect(paras[2]!.runs.map((r) => [r.text, r.mark?.page])).toEqual([
      ['ثاني', undefined],
      [' سطر طويل', 2],
    ]);
  });
});
