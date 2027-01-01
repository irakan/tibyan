// Reading the downloaded source books.
import { readFile, readdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { sourcesDir, contentDir as contentDirForSources } from './paths.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import { verseCounts } from './quran-meta.ts';
import { looseIndex } from './anchors.ts';

export type TafsirAppEntry = { text: string; start: number; end: number; completed?: boolean };

/** tafsir.app caps an entry at ~65k chars and ends it with this note. */
const TRUNCATED = /\n?\[\[اختُصِرَ كلام المؤلف لشدة طوله\]\]\s*$/;
/**
 * Quranpedia dump of the same edition, used to complete capped entries. tafsir.app's Ibn Kathir is Salama's
 * Tayba edition (ط2 1420: its «[[في أ: …]]» variant notes, 96.7% of its 5-grams found in book 136 against
 * 73.4% in the Dar al-Kutub al-'Ilmiyya book 331), so it is completed from 136, never from 331 (D69).
 */
const QP_FOR: Record<string, number> = { tabari: 4, 'ibn-katheer': 136, saadi: 3, muyassar: 32 };

/**
 * tafsir.app entry for s:a, with the verse range it covers (grouped entries). Null if none.
 * A capped entry is completed from the Quranpedia full text, from the cut point to where the
 * next entry begins (`completed: true`).
 */
export async function tafsirApp(book: string, s: number, a: number): Promise<TafsirAppEntry | null> {
  const e = await completeEntry(book, s, a);
  return e && { ...e, text: stripEditorNotes(e.text) };
}

/** Remove the editors' notes, which tafsir.app writes as [[…]]: they are not the author's words. */
export function stripEditorNotes(t: string): string {
  return t
    .replace(/[ \t]*\[\[[\s\S]*?\]\]/g, '')
    .replace(/[ \t]+([.,،؛:])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

async function completeEntry(book: string, s: number, a: number): Promise<TafsirAppEntry | null> {
  const e = await tafsirAppRaw(book, s, a);
  if (!e || !TRUNCATED.test(e.text)) return e;
  const head = e.text.replace(TRUNCATED, '').trimEnd();
  const qp = QP_FOR[book];
  if (!qp) return { ...e, text: head };
  const next = e.end < verseCounts[s - 1]! ? await tafsirAppRaw(book, s, e.end + 1) : s < 114 ? await tafsirAppRaw(book, s + 1, 1) : null;
  const tail = await quranpediaContinuation(qp, s, head, next?.text ?? null);
  // the joined part comes from Quranpedia: clean it to tafsir.app's conventions
  if (!tail) throw new Error(`cannot complete capped ${book} ${s}:${a} from Quranpedia ${qp}`);
  return { ...e, text: `${head}\n${await cleanQuranpedia(tail, s)}`, completed: true };
}

async function tafsirAppRaw(book: string, s: number, a: number): Promise<TafsirAppEntry | null> {
  let raw: string;
  try {
    raw = await readFile(path.join(sourcesDir, 'tafsirapp', book, `${s}-${a}.json`), 'utf8');
  } catch {
    return null;
  }
  if (!raw.trim()) return null;
  const j = JSON.parse(raw) as { data?: string; ayahs_start?: number; count?: number };
  const text = (j.data ?? '').replace(/\r\n?/g, '\n').trim();
  if (!text) return null;
  const start = j.ayahs_start ?? a;
  const end = start + (j.count ?? 0);
  return { text, start, end };
}

/** global verse id (1..6236) → [surah, ayah] */
export function fromGlobalId(id: number): [number, number] {
  let rest = id;
  for (let s = 1; s <= 114; s++) {
    const n = verseCounts[s - 1]!;
    if (rest <= n) return [s, rest];
    rest -= n;
  }
  throw new Error(`bad verse id ${id}`);
}

type QpChunk = { text: string; part?: string; page?: number; ayahs?: string };
export type QpAyah = { surah: number; ayah: number; content: QpChunk[] };

const PAGE = '\u2029';
const qpTextCache = new Map<string, { text: string; idx: ReturnType<typeof looseIndex> }>();
/** The plain text of a Quranpedia book for a surah (plus the next), chunks in order, duplicates removed. */
async function quranpediaText(qpId: number, s: number) {
  const k = `${qpId}/${s}`;
  const hit = qpTextCache.get(k);
  if (hit) return hit;
  const ay = (await quranpediaAyahs(`tafsir-book-${qpId}`)).filter((x) => x.surah === s || x.surah === s + 1);
  ay.sort((x, y) => x.surah - y.surah || x.ayah - y.ayah);
  const seen = new Set<string>();
  const parts: string[] = [];
  // A paged dump can also hold unpaged chunks: a second digitization of text its pages already carry (Ibn
  // Kathir 136 has 110 in surahs 1–2, 97% duplicate, unvocalised, with «*خ/» footnote rules). Joined in,
  // they repeat whole passages, so a paged dump is read by its pages alone.
  const paged = ay.some((x) => x.content.some((c) => c.page != null));
  for (const x of ay)
    for (const c of x.content) {
      if (paged && c.page == null) continue;
      const key = `${c.part}/${c.page}/${c.text.length}`;
      if (seen.has(key)) continue;
      seen.add(key);
      parts.push(htmlToText(c.text));
    }
  // PAGE marks a print-page boundary: footnotes end there
  const text = parts.join(`\n${PAGE}\n`);
  const v = { text, idx: looseIndex(text) };
  qpTextCache.set(k, v);
  return v;
}

/** Text of the Quranpedia edition that follows `head` and ends before `next` begins. */
export async function quranpediaContinuation(qpId: number, s: number, head: string, next: string | null): Promise<string | null> {
  const { text, idx } = await quranpediaText(qpId, s);
  const clean = (t: string) => normaliseLoose(t.replace(/\[\[[\s\S]*?\]\]/g, ''));
  const tailProbe = clean(head.slice(-400)).slice(-60);
  let from = -1;
  let looseFrom = 0;
  for (let cut = 0; cut <= 120 && from < 0; cut += 20) {
    const probe = tailProbe.slice(0, tailProbe.length - cut).slice(-40);
    if (probe.length < 25) break;
    const at = idx.loose.indexOf(probe);
    if (at >= 0) {
      from = idx.map[at + probe.length - 1]! + 1;
      looseFrom = at + probe.length;
    }
  }
  if (from < 0) return null;
  let to = text.length;
  if (next) {
    const n = clean(next.slice(0, 600));
    for (const off of [0, 30, 80, 150]) {
      const probe = n.slice(off, off + 40);
      const at = idx.loose.indexOf(probe, looseFrom);
      if (probe.length >= 25 && at >= 0) {
        // the next entry starts a paragraph: cut at the start of the line holding the match
        const hit = idx.map[at]!;
        to = text.lastIndexOf('\n', hit) + 1;
        break;
      }
    }
    if (to === text.length) return null;
  }
  // start at the next line break, so the join happens between paragraphs
  const nl = text.indexOf('\n', from);
  const start = nl >= 0 && nl - from < 400 ? nl + 1 : from;
  return text.slice(start, to).trim();
}

/**
 * A print page's own text: no editor's footnote block (`<div class="foot-notes">`) and no note markers «(١)»
 * in the running text. The digital texts drop both, so left in, they break probes and can match a line
 * against a footnote that quotes it.
 */
export function pageBody(html: string): string {
  return html
    .replace(/<div class="foot-notes">[\s\S]*?<\/div>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s*\([\u0660-\u0669\d]{1,3}\)/g, '');
}

/** One printed page of an edition: its volume, its number and its own text (no footnotes); `id`: Shamela's page id. */
export type PrintPage = { vol?: string; page: number; text: string; id?: number };

/**
 * Quranpedia's page numbers have slips: in al-Tabari's al-Baqara «296, 397, 198, 199, 300» for 296–300, «413,
 * 114, 415». The pages of a book run in order, so a number that falls outside the run around it is put back
 * when exactly one number inside the run differs from it by one digit or by two swapped digits (114 → 414,
 * 450 → 540). Other numbers are left alone. Returns the repairs made, as «vol/from→to».
 */
export function repairPageNumbers(pages: PrintPage[]): string[] {
  const near = (a: number, b: number) => {
    const x = String(a);
    const y = String(b);
    if (x.length !== y.length) return false;
    const diff = [...x].map((c, i) => (c === y[i] ? -1 : i)).filter((i) => i >= 0);
    return diff.length === 1 || (diff.length === 2 && x[diff[0]!] === y[diff[1]!] && x[diff[1]!] === y[diff[0]!]);
  };
  const out: string[] = [];
  for (let i = 1; i < pages.length; i++) {
    const last = pages[i - 1]!;
    const p = pages[i]!;
    if (p.vol !== last.vol || (p.page >= last.page && p.page <= last.page + 3)) continue;
    // the run's next number that follows on from the last good one bounds the window
    const next = pages.slice(i + 1, i + 4).find((q) => q.vol === p.vol && q.page >= last.page && q.page <= last.page + 6);
    const hi = next ? next.page : last.page + 3;
    const fits = [];
    for (let n = last.page; n <= hi; n++) if (near(p.page, n)) fits.push(n);
    if (fits.length !== 1) continue;
    out.push(`${p.vol}/${p.page}→${fits[0]}`);
    p.page = fits[0]!;
  }
  return out;
}

/**
 * A book's printed pages as one loose-normalised string, with a map from offsets to print vol/page,
 * so any passage of the same edition can be located on its printed page.
 */
export class PageIndex {
  private text = '';
  private marks: { at: number; vol?: string; page: number }[] = [];
  private cursor = 0;
  /** The pages' text with no spaces, and where each of its letters is in `text` (built on first need). */
  private bare: { text: string; at: Int32Array } | null = null;

  static fromPages(pages: Iterable<PrintPage>): PageIndex {
    const idx = new PageIndex();
    for (const p of pages) {
      idx.marks.push({ at: idx.text.length, vol: p.vol, page: p.page });
      idx.text += normaliseLoose(p.text) + ' ';
    }
    return idx;
  }

  /** The pages of a Quranpedia dump (its chunks carry part and page) for the given surahs. */
  static async load(qpId: number, surahs: number[]): Promise<PageIndex> {
    const buf = await readFile(path.join(sourcesDir, 'quranpedia', `tafsir-book-${qpId}.json.gz`));
    const json = JSON.parse(gunzipSync(buf).toString('utf8')) as { ayahs: QpAyah[] };
    const pages: PrintPage[] = [];
    const seen = new Set<string>();
    for (const ay of json.ayahs.filter((x) => surahs.includes(x.surah)).sort((x, y) => x.surah - y.surah || x.ayah - y.ayah)) {
      for (const c of ay.content) {
        if (c.page == null) continue;
        const k = `${c.part}/${c.page}/${c.text.length}`;
        if (seen.has(k)) continue;
        seen.add(k);
        pages.push({ vol: c.part, page: c.page, text: pageBody(c.text) });
      }
    }
    repairPageNumbers(pages);
    return PageIndex.fromPages(pages);
  }

  /** Find where a passage starts (searching forward from the last hit), return its vol/page. */
  locate(passage: string): { vol?: string; page: number } | null {
    const norm = normaliseLoose(passage);
    let at = -1;
    // Quran quotations are spelled differently across editions, so also probe further into the line.
    for (const off of [0, 40, 90, 160, 260]) {
      const probe = norm.slice(off, off + 40);
      if (probe.length < 16) break;
      let hit = this.text.indexOf(probe, Math.max(0, this.cursor - 2000));
      if (hit < 0) hit = this.text.indexOf(probe);
      if (hit >= 0) {
        at = Math.max(0, hit - off);
        break;
      }
    }
    if (at < 0) at = this.locateBare(norm);
    if (at < 0) return null;
    this.cursor = at;
    let lo = 0;
    let hi = this.marks.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.marks[mid]!.at <= at) lo = mid;
      else hi = mid - 1;
    }
    const m = this.marks[lo]!;
    return { vol: m.vol, page: m.page };
  }

  /**
   * A digital copy sometimes runs two words together (al-Muharrar's «أبوهثم» for the two halves of a verse of
   * poetry, which the print sets apart), and then no probe above matches. The same probes, with every space taken
   * out of both sides; the start found, in `text`, or -1.
   */
  private locateBare(norm: string): number {
    if (!this.bare) {
      const at = new Int32Array(this.text.length);
      let t = '';
      for (let i = 0; i < this.text.length; i++)
        if (this.text[i] !== ' ') {
          at[t.length] = i;
          t += this.text[i];
        }
      this.bare = { text: t, at: at.subarray(0, t.length) };
    }
    const { text, at } = this.bare;
    const b = norm.replaceAll(' ', '');
    // the first letter at or after the cursor's search window, as in locate()
    let from = 0;
    let hi = at.length;
    while (from < hi) {
      const mid = (from + hi) >> 1;
      if (at[mid]! < this.cursor - 2000) from = mid + 1;
      else hi = mid;
    }
    for (const off of [0, 32, 72, 128, 208]) {
      const probe = b.slice(off, off + 32);
      if (probe.length < 16) break;
      let hit = text.indexOf(probe, from);
      if (hit < 0) hit = text.indexOf(probe);
      if (hit >= 0) return at[Math.max(0, hit - off)]!;
    }
    return -1;
  }
}

/**
 * Page marks for a passage of the edition: each line (longer than `minLine`) located in its pages. A passage
 * runs in print order, so its pages can only go forward: a line found on an earlier page than the lines around
 * it (a phrase the book repeats, an isnad) is a false hit. The marks kept are the longest run of hits whose
 * pages never go back.
 */
export function printMarks(text: string, idx: PageIndex, minLine = 0): { marks: { at: number; vol?: string; page: number }[]; lines: number; located: number } {
  const hits: { at: number; vol?: string; page: number }[] = [];
  let at = 0;
  let lines = 0;
  for (const line of text.split('\n')) {
    lines++;
    const loc = line.length > minLine ? idx.locate(line) : null;
    if (loc) hits.push({ at, ...loc });
    at += line.length + 1;
  }
  const kept = inPrintOrder(hits);
  const marks: typeof hits = [];
  for (const h of kept) {
    const last = marks.at(-1);
    if (!last || last.page !== h.page || last.vol !== h.vol) marks.push(h);
  }
  return { marks, lines, located: kept.length };
}

/** The longest subsequence of hits whose (vol, page) never decreases. */
function inPrintOrder<T extends { vol?: string; page: number }>(hits: T[]): T[] {
  const key = (h: T) => (Number(h.vol) || 0) * 100000 + h.page;
  const tails: number[] = []; // tails[k]: the hit ending the best run of length k + 1 found so far
  const prev: number[] = [];
  hits.forEach((h, i) => {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (key(hits[tails[mid]!]!) <= key(h)) lo = mid + 1;
      else hi = mid;
    }
    prev[i] = lo > 0 ? tails[lo - 1]! : -1;
    tails[lo] = i;
  });
  const out: T[] = [];
  for (let i = tails.at(-1) ?? -1; i >= 0; i = prev[i]!) out.push(hits[i]!);
  return out.reverse();
}

/** All verse entries of a Quranpedia dump (tafsir-book-N, asbab-book-N …). */
export async function quranpediaAyahs(dataset: string): Promise<QpAyah[]> {
  const buf = await readFile(path.join(sourcesDir, 'quranpedia', `${dataset}.json.gz`));
  return (JSON.parse(gunzipSync(buf).toString('utf8')) as { ayahs: QpAyah[] }).ayahs;
}

/** Quranpedia HTML → plain text with line breaks; entities decoded. */
export function htmlToText(html: string): string {
  return html
    .replace(/\r/g, '')
    .replace(/<br\s*\/?>(\s*)/gi, '\n')
    .replace(/<\/(p|h\d|div|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/**
 * The digital copy's corrector writes notes into al-Muharrar's text, each a line «(١) … (مصحح النسخة الإلكترونية).»
 * (al-Muharrar's 2:144, 2:187): not the author's words, so they go, with the «(١)» markers in the text that point to them. The
 * method page says no editor's note is shown.
 */
export function withoutCorrectorNotes(text: string): string {
  const note = /^\(([٠-٩]+)\)[^\n]*\(مصحح النسخة الإلكترونية\)\.?[ \t]*(?:\n|$)/gm;
  const marks = new Set([...text.matchAll(note)].map((m) => m[1]!));
  let out = text.replace(note, '');
  if (!text.endsWith('\n')) out = out.replace(/\n$/, '');
  // the markers: «ومطافهم (١).» in a sentence, «(١) نعم…» at a line's head
  for (const d of marks) out = out.replace(new RegExp(` \\(${d}\\)(?=[.،:]|\\s|$)|^\\(${d}\\) `, 'gm'), '');
  return out;
}

/**
 * Quranpedia print text → tafsir.app conventions: drop the editors' footnotes (lines «(n) …» and
 * their «* …» continuation lines), in-text note numbers, and the verse heading lines
 * («[سورة … : آية n]» and the verse text itself).
 */
async function cleanQuranpedia(text: string, s: number): Promise<string> {
  // consonant skeleton: survives Uthmani vs standard spelling
  const skel = (t: string) =>
    normaliseLoose(t)
      .replace(/[اويىء]/g, '')
      .replace(/\s+/g, '');
  let quran = '';
  for (const sur of [s, s + 1]) {
    if (sur > 114) continue;
    const q = JSON.parse(await readFile(path.join(contentDirForSources, 'quran', `surah-${sur}.json`), 'utf8')) as {
      verses: { words: { t: string; end?: true }[] }[];
    };
    for (const v of q.verses)
      quran += skel(
        v.words
          .filter((w) => !w.end)
          .map((w) => w.t)
          .join(' '),
      );
  }
  const out: string[] = [];
  let inNote = false;
  for (const line of text.replace(/[ \t]*(\[سورة [^\]\n]*\])[ \t]*/g, '\n$1\n').split('\n')) {
    if (line.includes(PAGE)) {
      inNote = false;
      continue;
    }
    const l = line.trim();
    if (/^\([٠-٩0-9]{1,3}\)/.test(l)) inNote = true;
    if (inNote) continue;
    if (/^\[سورة [^\]]*\]$/.test(l)) continue;
    const k = skel(l.replace(/[([]?[٠-٩0-9]+[)\]]?/g, ''));
    if (k.length >= 8 && quran.includes(k)) continue; // a verse heading line: the Quran text alone
    if (l) out.push(l.replace(/\s*\([٠-٩]{1,3}\)/g, ''));
  }
  return out.join('\n').trim();
}

/** Without the editor's note markers «(١)». */
const dropNoteMarkers = (t: string) => t.replace(/\s*\([\u0660-\u0669\d]{1,3}\)/g, '');

/** A printed book as one running text, with its loose index (pipeline/lib/anchors.ts looseIndex). */
export type PrintText = { text: string; idx: ReturnType<typeof looseIndex> };

/** A line that opens a paragraph of its own: a heading («القرآن», «التفسير:», «الفوائد:»), a numbered point, an answer. */
const PARAGRAPH_START =
  /^(القرآن|التفسير\s*:|الفوائد\s*:|مسألة\s*:|تنبيه\s*:|فالجواب|فإن قال قائل|فإن قيل|[\u0660-\u0669]{1,2}\s*(-|ــ|ومنها|منها|من فوائد|ومن فوائد))/;

/**
 * A printed book's pages as one running text, to complete a digital text from. A page's last paragraph runs
 * on into the next page («… ولأنه ليس له» | «قصد تام لعدم رشده…», Shamela 544 pp. 401–402), so pages join with
 * a space, and with a line break only where the page ends a sentence («.», «؟», «!», «)») or the next page
 * opens a paragraph of its own. The editor's note markers «(١)» go: two printings number them differently.
 */
export function printText(pages: PrintPage[]): PrintText {
  let text = '';
  for (const p of pages) {
    const t = dropNoteMarkers(p.text).trim();
    if (!t) continue;
    if (text) text += /[.؟!)]$/.test(text) || PARAGRAPH_START.test(t) ? '\n' : ' ';
    text += t;
  }
  return { text, idx: looseIndex(text) };
}

/**
 * Shamela 544's typesetting → Quranpedia 27804's, for print text joined to a Quranpedia record of Ibn
 * 'Uthaymin: «{…}» → «﴿…﴾», and a space before «؛», «:», «؟» and «»» («قوله تعالى :﴿…﴾», «الفوائد :»,
 * «و «الدين »»), none between «:» and the «﴿» or «« it opens. A colon before a number keeps its print form
 * («[المدثر: ٢١]»). The words are left as they are.
 */
export function quranpediaStyle(t: string): string {
  return t
    .replace(/\{/g, '﴿')
    .replace(/\}/g, '﴾')
    .replace(/[ \t]*؛[ \t]*/g, ' ؛ ')
    .replace(/(?<=\S)[ \t]*؟/g, ' ؟')
    .replace(/(?<=[^\s\d\u0660-\u0669])[ \t]*:(?![ \t]*[\d\u0660-\u0669])[ \t]*/g, ' : ')
    .replace(/ : (?=[﴿«])/g, ' :')
    .replace(/(?<=\S)»/g, ' »')
    .replace(/[ \t]+(?=\n|$)/g, '')
    .replace(/^[ \t]+/gm, '');
}

/**
 * Where `passage` ends in the print, searching loose offsets `from`–`to`: the loose offset after its last
 * letter, or -1. A closing sentence can recur nearby (2:214's last فائدة repeats the opening of its first), so
 * the place whose preceding words are the passage's too is taken, else the first.
 */
function endIn(print: PrintText, passage: string, from: number, to: number): number {
  const tail = normaliseLoose(dropNoteMarkers(passage));
  const { loose } = print.idx;
  for (const len of [60, 45, 30]) {
    const probe = tail.slice(-len);
    if (probe.length < 25) break;
    const before = tail.slice(-len - 80, -len - 20);
    let first = -1;
    for (let at = loose.indexOf(probe, from); at >= 0 && at < to; at = loose.indexOf(probe, at + 1)) {
      if (before.length >= 25 && loose.slice(Math.max(0, at - 200), at).includes(before)) return at + probe.length;
      if (first < 0) first = at + probe.length;
    }
    if (first >= 0) return first;
  }
  return -1;
}

/** Where `passage` starts in the print, searching from loose offset `from`: its loose offset, or -1. */
function startIn(print: PrintText, passage: string, from: number, to: number): number {
  const head = normaliseLoose(dropNoteMarkers(passage));
  for (const off of [0, 40, 90]) {
    const probe = head.slice(off, off + 45);
    if (probe.length < 25) break;
    const at = print.idx.loose.indexOf(probe, from);
    if (at >= 0 && at < to) return Math.max(from, at - off);
  }
  return -1;
}

/** A line that heads a record: its verse line(s), «التفسير:», «الفوائد:», anything under 40 letters. */
const headLine = (line: string) => {
  const t = line.trim();
  return /^[()]|\(\s*البقرة\s*:|^(التفسير|الفوائد)\s*:/.test(t) || normaliseLoose(t).length < 40;
};

/** The first line of a record's own commentary. */
function firstProseLine(record: string): string | null {
  return (
    record
      .split('\n')
      .find((l) => !headLine(l))
      ?.trim() ?? null
  );
}

/**
 * A Quranpedia record cut short, completed from the print it was digitised from. Quranpedia 27804 stops each
 * record of Ibn 'Uthaymin at about 9,000 characters (2:282 stops at «ويختلف إعراب ﴿كاتب﴾، و») and sets its
 * footnotes after the cut. The record keeps its text up to its last whole word; the print runs on from there
 * to where the next record starts: the print's next verse heading («القرآن») or the next record's verse line,
 * whichever comes first, and not past the end of a volume or of the surah. Nothing is added when the next
 * record starts before this one ends (it holds the rest), and the record's end is looked for only within reach
 * of its start. The joined text takes the record's typesetting (quranpediaStyle).
 * `body`: the record's text without its footnotes; `next`: the next record's, or null; `from`: a loose offset
 * in the print the record does not start before. Returns the text (null when the print adds nothing) and the
 * loose offset where the record starts in the print (the records of a group overlap: 2:87's «الفوائد» close
 * 2:88's record too); null when the record's end is not found there.
 */
export function completeFromPrint(body: string, next: string | null, print: PrintText, from = 0): { text: string | null; start: number } | null {
  const { loose, map } = print.idx;
  const first = firstProseLine(body);
  const start = first ? startIn(print, first, from, loose.length) : -1;
  const lastWord = /\S+\s*$/.exec(body)?.[0] ?? '';
  // up to the record's last whole word, without the punctuation after it: the print's punctuation follows
  const head = body.slice(0, body.length - lastWord.length).replace(/[^\u0621-\u064A\u0660-\u0669\d]+$/, '');
  const begin = start >= 0 ? start : from;
  // the record's end lies within reach of its start: the hadith «لتركبن سنن من كان قبلكم» that closes 2:86 is
  // quoted again at 2:135
  const reach = Math.min(loose.length, begin + 2 * normaliseLoose(body).length + 2000);
  const at = endIn(print, head, begin, reach);
  if (at < 0) return null;
  const nextFirst = next && firstProseLine(next);
  // the next record starts inside this one: Quranpedia filed the rest of this one's commentary under it (2:200's
  // «فمن الناس من يقول ربنا آتنا في الدنيا» is 2:201's record), so what follows is the next record's
  if (nextFirst && startIn(print, nextFirst, begin, at) >= 0) return { text: null, start: begin };
  const raw = map[at - 1]! + 1;
  let stop = print.text.length;
  const heading = /\nالقرآن\n/g;
  heading.lastIndex = raw;
  const h = heading.exec(print.text);
  if (h) stop = h.index;
  const n = nextFirst ? startIn(print, nextFirst, at, loose.length) : -1;
  if (n >= 0 && map[n]! < stop) {
    // back to the start of the next record: its first line, and the verse line and headings above it
    stop = print.text.lastIndexOf('\n', map[n]!) + 1;
    while (stop > raw) {
      const above = print.text.lastIndexOf('\n', stop - 2) + 1;
      if (above < raw || !headLine(print.text.slice(above, stop - 1))) break;
      stop = above;
    }
  }
  // nor past the rule «* * *» that closes a volume or the surah, or the next surah's introduction
  const rest = print.text
    .slice(raw, Math.max(raw, stop))
    .replace(/\n\s*(?:\*\s*){3,}[\s\S]*$/, '')
    .replace(/\n\[تفسير سورة[\s\S]*$/, '')
    .trimEnd()
    .replace(/\s*(\*\s*){3,}$/, '');
  // nothing beyond the dropped last word: the record was whole
  if (normaliseLoose(rest).length <= normaliseLoose(lastWord).length) return { text: null, start: begin };
  // styled after the record's last letter, so a «:» or «؛» right at the join gets its space too
  return { text: head + quranpediaStyle(head.slice(-1) + rest).slice(1), start: begin };
}

/**
 * The pages of a Shamela book fetched by pipeline/fetch/shamela.ts (sources/shamela/{book}/{id}.html.gz),
 * in page-id order: the printed volume and page Shamela gives each («ترقيم الكتاب موافق للمطبوع»), and the
 * page's text without its footnotes («hamesh»). Pages outside `from`–`to` (page ids) are skipped.
 */
export async function shamelaPages(book: number, from = 1, to = Infinity): Promise<PrintPage[]> {
  const dir = path.join(sourcesDir, 'shamela', String(book));
  const ids = (await readdir(dir))
    .map((f) => /^(\d+)\.html\.gz$/.exec(f)?.[1])
    .filter((x): x is string => !!x)
    .map(Number)
    .filter((n) => n >= from && n <= to)
    .sort((x, y) => x - y);
  const pages: PrintPage[] = [];
  for (const id of ids) {
    const html = gunzipSync(await readFile(path.join(dir, `${id}.html.gz`))).toString('utf8');
    const m = /<div class="nass[^"]*" data-page-id="(\d+)" data-page-num="(\d+)"[^>]*>([\s\S]*?)<\/div>\s*<div id="appended_pages"/.exec(html);
    if (!m || Number(m[1]) !== id) throw new Error(`shamela ${book}/${id}: no page text`);
    const vol = /id="fld_part_bottom" value="([^"]*)"/.exec(html)?.[1] || undefined;
    const body = m[3]!.replace(/<p class="hamesh">[\s\S]*?<\/p>/g, '').replace(/<a [^>]*class="btn_tag[^>]*>[\s\S]*?<\/a>/g, '');
    pages.push({ vol, page: Number(m[2]), text: htmlToText(body), id });
  }
  return pages;
}
