import { describe, expect, it } from 'vitest';
import { dkWords, extraLines, flowPageHtml, flowPages, flowShell, linesOnPage, pageHtml } from '../../src/lib/quran/render.ts';
import { surahs } from '../../src/lib/quran/surahs.ts';
import type { Word } from '../../src/lib/quran/types.ts';
import { page, surah } from './data.ts';

describe('mushaf pages', () => {
  it('finds a banner (and a basmala where due) before every surah start, on all 604 pages', () => {
    const starts: number[] = [];
    for (let p = 1; p <= 604; p++) {
      for (const x of extraLines(page(p), linesOnPage(p)).values()) if (x.kind === 'banner') starts.push(x.s);
    }
    expect(starts).toEqual(surahs.map((x) => x.s));
    const basmalas = new Set<number>();
    for (let p = 1; p <= 604; p++) for (const x of extraLines(page(p), linesOnPage(p)).values()) if (x.kind === 'basmala') basmalas.add(x.s);
    expect([...basmalas].toSorted((a, b) => a - b)).toEqual(surahs.filter((x) => x.basmala && x.s !== 1).map((x) => x.s));
  });

  it('draws 15 lines with a word id for every word, and buttons for verse ends', () => {
    const fatiha = surah(1);
    const baqara = surah(2);
    const words = new Map<string, Word>();
    for (const v of baqara.verses) if (v.page === 2) for (const w of v.words) words.set(`${v.key}:${w.p}`, w);
    const html = pageHtml(page(2), { words, basmala: fatiha.verses[0]!, surahName: () => 'x' });
    expect(html.match(/class="line/g)).toHaveLength(8);
    expect(html).toContain('class="line banner"');
    expect(html).toContain('id="m2:1:1"');
    expect(html.match(/<button type="button" class="w n"/g)).toHaveLength(baqara.verses.filter((v) => v.page === 2).length);
    // the glyphs are for the eye; the page's words come first in Unicode, verse by verse, for screen readers
    expect(html.match(/<span class="w" [^>]*aria-hidden="true"/g)?.length).toBeGreaterThan(0);
    expect(html.startsWith('<div class="sr-only" lang="ar"><p>')).toBe(true);
    const v1 = baqara.verses[0]!;
    expect(html).toContain(
      `<p>${v1.words
        .filter((w) => !w.end)
        .map((w) => w.dk)
        .join(' ')} (١)</p>`,
    );
  });
});

describe('flowing view', () => {
  it('renders every word of a surah once, each verse one link to its explanation, one section per page', () => {
    const s = surah(2);
    const pages = flowPages(s, { estimate: (chars) => chars / 10 });
    const html = pages.map((p) => flowPageHtml(p)).join('');
    const total = s.verses.reduce((n, v) => n + v.words.length, 0);
    expect(html.match(/ id="f2:/g)).toHaveLength(total);
    expect(html.match(/<a class="v" href="\/2\/\d+" data-v="2:\d+">/g)).toHaveLength(s.verses.length);
    expect(html).toContain('<a class="v" href="/2/255" data-v="2:255">');
    // what the link does, after the verse's words (its accessible name), in hidden text
    expect(html.match(/<span class="sr-only">، اعرض الشرح<\/span><\/a>/g)).toHaveLength(s.verses.length);
    expect(flowPageHtml(pages[0]!, '، لم يُعدّ الشرح بعد')).toContain('<span class="sr-only">، لم يُعدّ الشرح بعد</span>');
    expect(pages.map((p) => p.page)).toEqual([...new Set(s.verses.map((v) => v.page))]);
    expect(pages.every((p) => p.height > 0 && p.verses.every((v) => v.page === p.page))).toBe(true);
    const shell = flowShell(pages);
    expect(shell.match(/<section class="pg"/g)).toHaveLength(pages.length);
    expect(shell).not.toContain('class="w"');
  });
});

const tags = (html: string) => [...html.matchAll(/<([a-z]+)/g)].map((m) => m[1]);

describe('poisoned Quran data', () => {
  // an upstream file with markup in a field that is not text: it must come out as text, never as an element
  const payload = '1"><img src=x onerror="alert(1)"><i x="';

  it('escapes word positions, verse keys and page numbers in every view', () => {
    const v = structuredClone(surah(1).verses[2]!);
    const clean = flowPageHtml({ page: v.page, verses: [structuredClone(v)], height: 10 });
    v.words[0]!.p = payload as unknown as number;
    v.key = payload;
    const flow = flowPageHtml({ page: v.page, verses: [v], height: 10 });
    expect(tags(flow)).toEqual(tags(clean));
    expect(flow).not.toContain('<img');
    expect(tags(dkWords(v, 'f'))).not.toContain('img');
    expect(flowShell([{ page: payload as unknown as number, verses: [], height: payload as unknown as number }])).not.toContain('<img');

    const layout = structuredClone(page(1));
    layout.lines[0]!.words[0]!.key = payload;
    const words = new Map<string, Word>();
    for (const x of surah(1).verses) for (const w of x.words) words.set(`${x.key}:${w.p}`, w);
    words.set(`${payload}:${layout.lines[0]!.words[0]!.p}`, surah(1).verses[0]!.words[0]!);
    expect(pageHtml(layout, { words, basmala: null, surahName: () => 'x' })).not.toContain('<img');
  });
});
