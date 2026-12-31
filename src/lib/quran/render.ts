// The two Quran views as HTML strings: thousands of word spans are created by the HTML parser in one go,
// far faster than component instances, and each word gets an id so highlighting is O(1) (highlight.ts).
// Taps are handled by one delegated listener per view (data-w = "s:a:p").
// All Quran text comes from content/quran (D37): `dk` for the flowing view, `g` + the page font for pages.
import { releasedSurahs } from '../config.ts';
import { ar, verseRef } from '../text/arabic.ts';
import type { PageLayout, Surah, Verse, Word } from './types.ts';

/** The CSS family of a mushaf page's font (page-fonts.ts loads it). */
export const pageFamily = (p: number) => `qcf-p${p}`;

// Every value written into this HTML is escaped or forced to a number, the keys and positions as much as the
// text: the data comes from upstream files, and one bad field must never become markup (or script).
const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const int = (n: unknown) => (Number.isInteger(n) ? (n as number) : 0);

/**
 * A verse in the flowing view: one link to its explanation (design A, spec §8). Its words are its accessible name, so
 * the Quran is read exactly, and what it does follows in hidden text. Each word keeps its own span and id, for the
 * recitation's highlight.
 */
function flowVerse(v: Verse, hint: string): string {
  const words = v.words
    .map((w) => {
      const key = esc(`${v.key}:${w.p}`);
      return `<span class="${w.end ? 'n' : 'w'}" id="f${key}" data-w="${key}">${esc(w.dk)}</span>`;
    })
    .join(' ');
  return `<a class="v" href="/${int(v.s)}/${int(v.a)}" data-v="${esc(v.key)}">${words}<span class="sr-only">${esc(hint)}</span></a>`;
}

/** The words of a verse in Digital Khatt, without its end marker (used for the basmala and verse headers). */
export function dkWords(v: Verse, display: 'f' | 'x' | '' = ''): string {
  return v.words
    .filter((w) => !w.end)
    .map((w) => (display ? `<span class="w" id="${display}${esc(`${v.key}:${w.p}`)}" data-w="${esc(`${v.key}:${w.p}`)}">${esc(w.dk)}</span>` : esc(w.dk)))
    .join(' ');
}

export type FlowOptions = { estimate: (chars: number) => number };
/** One mushaf page's verses in the flowing view, with the estimated height of its section. */
export type FlowPage = { page: number; verses: Verse[]; height: number };

/** The verses of a surah grouped by mushaf page (the header and basmala are drawn by the component). */
export function flowPages(surah: Surah, o: FlowOptions): FlowPage[] {
  const out: FlowPage[] = [];
  for (const v of surah.verses) {
    let last = out.at(-1);
    if (last?.page !== v.page) {
      last = { page: v.page, verses: [], height: 0 };
      out.push(last);
    }
    last.verses.push(v);
  }
  for (const p of out) p.height = Math.round(o.estimate(p.verses.reduce((n, v) => n + v.words.reduce((m, w) => m + w.dk.length + 1, 0), 0)));
  return out;
}

/**
 * Empty page sections at their estimated heights. Each is filled with flowPageHtml when it is needed or the
 * browser is idle, so a long surah's first screen does not wait for the whole surah to be built.
 */
export function flowShell(pages: FlowPage[]): string {
  return pages
    .map(
      (p) =>
        `<section class="pg" data-page="${int(p.page)}" style="contain-intrinsic-block-size:auto ${int(p.height)}px;min-block-size:${int(p.height)}px"></section>`,
    )
    .join('');
}

/**
 * The content of one page section: its verses, then the page number. `hint` follows each verse in hidden text:
 * «، اعرض الشرح», or for a surah not explained yet, what its page will show.
 */
export function flowPageHtml(p: FlowPage, hint = '، اعرض الشرح'): string {
  let html = '<p class="flow" lang="ar">';
  for (const v of p.verses) html += `${flowVerse(v, hint)} `;
  return `${html}</p><span class="pg-no" aria-hidden="true">${ar(p.page)}</span>`;
}

/** A missing line of a page layout: the surah banner, or the basmala under it. */
export type ExtraLine = { kind: 'banner' | 'basmala'; s: number };

/**
 * Lines absent from page-{p}.json are the surah banner and the basmala. Each run of absent lines sits right before
 * verse 1 of a surah on the same page: [banner, basmala], or [banner] for surahs without a basmala (1 and 9).
 */
export function extraLines(layout: PageLayout, total: number): Map<number, ExtraLine> {
  const have = new Map(layout.lines.map((l) => [l.line, l]));
  const out = new Map<number, ExtraLine>();
  let run: number[] = [];
  for (let n = 1; n <= total; n++) {
    const line = have.get(n);
    if (!line) {
      run.push(n);
      continue;
    }
    if (run.length) {
      const s = Number(line.words[0]!.key.split(':')[0]);
      run.forEach((m, i) => out.set(m, { kind: i === 0 ? 'banner' : 'basmala', s }));
      run = [];
    }
  }
  return out;
}

export const linesOnPage = (p: number) => (p <= 2 ? 8 : 15);

export type PageOptions = { words: Map<string, Word>; basmala: Verse | null; surahName: (s: number) => string };

/**
 * A mushaf page: 15 lines (8 on pages 1–2) drawn with the page's own font. The glyphs are for the eye only
 * (aria-hidden): the page's words in Unicode come first, for screen readers (spec §8), and each verse's end marker
 * is a button that opens its explanation.
 */
export function pageHtml(layout: PageLayout, o: PageOptions): string {
  const p = layout.page;
  const total = linesOnPage(p);
  const extra = extraLines(layout, total);
  const lines = new Map(layout.lines.map((l) => [l.line, l]));
  const text = new Map<string, string[]>();
  let html = '';
  for (let n = 1; n <= total; n++) {
    const x = extra.get(n);
    if (x?.kind === 'banner') {
      html += `<div class="line banner" aria-hidden="true"><span class="banner-name">سورة ${esc(o.surahName(x.s))}</span></div>`;
      continue;
    }
    if (x?.kind === 'basmala') {
      const glyphs = o.basmala
        ? o.basmala.words
            .filter((w) => !w.end)
            .map((w) => esc(w.g))
            .join(' ')
        : '';
      html += `<div class="line basmala" style="font-family:${pageFamily(1)}" aria-hidden="true">${glyphs}</div>`;
      continue;
    }
    const line = lines.get(n);
    if (!line) {
      html += `<div class="line" aria-hidden="true"></div>`;
      continue;
    }
    html += `<div class="line">`;
    for (const ref of line.words) {
      const w = o.words.get(`${ref.key}:${ref.p}`);
      if (!w) continue;
      const key = esc(`${ref.key}:${ref.p}`);
      const [s, a] = ref.key.split(':').map(Number) as [number, number];
      html += w.end
        ? `<button type="button" class="w n" id="m${key}" data-w="${key}" aria-label="${esc(verseRef(s, a))}${s > releasedSurahs ? '، لم يُعدّ الشرح بعد' : '، اعرض الشرح'}">${esc(w.g)}</button>`
        : `<span class="w" id="m${key}" data-w="${key}" aria-hidden="true">${esc(w.g)}</span>`;
      if (!w.end) {
        const t = text.get(ref.key) ?? text.set(ref.key, []).get(ref.key)!;
        t.push(w.dk);
      }
    }
    html += `</div>`;
  }
  // the page's words for screen readers, verse by verse, each closed by its number
  let copy = '';
  for (const [key, words] of text) copy += `<p>${esc(words.join(' '))} (${ar(int(Number(key.split(':')[1])))})</p>`;
  // absolutely placed (sr-only), so it takes no row of the page's grid
  return `<div class="sr-only" lang="ar">${copy}</div>${html}`;
}
