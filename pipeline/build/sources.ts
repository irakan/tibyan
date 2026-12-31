// Build content/sources/{s}/{a}.json: verbatim book entries per verse, with print vol/page marks.
// Each text comes from the edition whose pages it cites (D69):
//  - al-Tabari: tafsir.app, pages from Quranpedia 4 (Shakir);
//  - al-Sa'di: tafsir.app, pages from Quranpedia 3 (al-Luwayhiq); from 2:238 on, al-Luwayhiq's main text
//    itself (Quranpedia 3), where tafsir.app carries the (ب) text of his appendix;
//  - al-Muyassar: Quranpedia 32 (2nd ed. 1430) with its pages;
//  - Ibn 'Uthaymin: Quranpedia 27804, pages from Shamela 544 (both Dar Ibn al-Jawzi, 1st ed. 1423), which also
//    completes the records Quranpedia cut short;
//  - al-Shinqiti's «دفع إيهام الاضطراب»: tafsir.app's أضواء البيان, with its own page marks;
//  - al-Muharrar: Quranpedia's asbab book 460, pages from Shamela 95559 (both Dar Ibn al-Jawzi, 1st ed. 1427);
//  - al-Mukhtasar's surah headers: tafsir.app, pages from Shamela 18102 (3rd ed. 1436).
// Ibn Kathir is added separately from the al-Yasir selection (pipeline/build/ibn-kathir.ts).
// Usage: node pipeline/build/sources.ts 1 2
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { contentDir } from '../lib/paths.ts';
import { verseCounts } from '../lib/quran-meta.ts';
import { tafsirApp, PageIndex, printMarks, quranpediaAyahs, htmlToText, shamelaPages, printText, completeFromPrint, withoutCorrectorNotes, type QpAyah } from '../lib/sources.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import type { Segment, VerseSources, SurahSources } from '../../src/lib/content/schema.ts';
import { applyQuoteFixes, loadQuoteFixes } from '../lib/quote-fixes.ts';

/** The slips inside the books' Quran quotations, corrected as the segments are written (quote-fixes.json). */
const QUOTE_FIXES = loadQuoteFixes();
const fixQuotes = (seg: Segment): Segment => applyQuoteFixes(seg, QUOTE_FIXES).seg;

/** book id → tafsir.app key and Quranpedia id (for vol/page) */
const BOOKS: { id: string; ta: string; qp?: number }[] = [
  { id: 'tabari', ta: 'tabari', qp: 4 },
  { id: 'saadi', ta: 'saadi', qp: 3 },
];

/** Print marks for a segment: its lines located in the edition's pages (pipeline/lib/sources.ts printMarks). */
function locatePages(seg: Segment, idx: PageIndex, st?: { lines: number; located: number }, minLine = 0): void {
  const r = printMarks(seg.text, idx, minLine);
  if (st) {
    st.lines += r.lines;
    st.located += r.located;
  }
  if (r.marks.length) Object.assign(seg, { vol: r.marks[0]!.vol, page: r.marks[0]!.page, pageMarks: r.marks });
}

/**
 * Quranpedia 32's text of an al-Muyassar entry: its line breaks, and the Arabic semicolon «؛» where the dump
 * has the Latin «;» (100 of 104 in surahs 1–2: an encoding slip, the print sets «؛»). The words are left as
 * they are.
 */
function muyassarText(html: string): string {
  return htmlToText(html).replace(/;/g, '؛');
}

const surahs = process.argv.slice(2).map(Number);
const stats: Record<string, { entries: number; lines: number; located: number }> = {};

const intros = new Map<number, Segment[]>();
const addIntro = (s: number, seg: Segment) => intros.set(s, [...(intros.get(s) ?? []), seg]);

const bySeg = new Map<string, VerseSources>();
const get = (key: string): VerseSources => {
  let vs = bySeg.get(key);
  if (!vs) bySeg.set(key, (vs = { key, segments: [] }));
  return vs;
};

// al-Tabari heads each passage «القول في تأويل قوله تعالى: ﴿…﴾». tafsir.app sometimes files the passage
// on the opening words of the next verse under the previous one (his commentary on «ولا تلبسوا الحق
// بالباطل», the start of 2:42, sits in its 2:41 entry). Such a tail moves to the next verse's segment.
/** A spelling-blind key: no marks, no alif or hamza seats (the mushaf's «الصلوٰة», «بالبٰطل» and «يٰٓأيها»
 *  meet al-Tabari's «الصلاة», «بالباطل» and «يا أيها»), no spaces. */
const skeleton = (t: string) =>
  t
    .replace(/وٰ/g, 'ا')
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
    .replace(/[اأإآٱءى]/g, '')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A]/g, '');
const verseOpenings = new Map<string, string>();
for (const s of surahs) {
  const q = JSON.parse(await readFile(path.join(contentDir, 'quran', `surah-${s}.json`), 'utf8')) as {
    verses: { a: number; words: { t?: string }[] }[];
  };
  for (const v of q.verses) verseOpenings.set(`${s}:${v.a}`, skeleton(v.words.filter((w) => w.t).map((w) => w.t!).join('')));
}
/** Where al-Tabari's heading for the opening of verse `next` starts in `text`, or -1. */
function nextVerseHeading(text: string, next: string): number {
  const open = verseOpenings.get(next);
  if (!open) return -1;
  for (const m of text.matchAll(/القول في تأويل قوله[^﴿\n]{0,40}﴿([^﴾\n]{2,300})﴾/g)) {
    const h = skeleton(m[1]!.replace(/\([\u0660-\u0669\d]+\)/g, ''));
    if (m.index! > 0 && h.length >= 6 && open.startsWith(h)) return m.index!;
  }
  return -1;
}
/** Whether `text` quotes words that belong to verse `key` and not to verse `own` (the entry's first verse). */
function quotesVerse(text: string, key: string, own: string): boolean {
  const v = verseOpenings.get(key);
  const o = verseOpenings.get(own) ?? '';
  if (!v) return false;
  for (const m of text.matchAll(/﴿([^﴾]{2,400})﴾/g)) {
    const q = skeleton(m[1]!.replace(/\([\u0660-\u0669\d]+\)/g, ''));
    if (q.length >= 8 && v.includes(q) && !o.includes(q)) return true;
  }
  return false;
}
let moved = 0;
let joinedNext = 0;
let mainText = 0;

// tafsir.app's al-Sa'di sometimes keeps only the last word of a comment (2:67 is «لعباده:»). His other
// printing on Quranpedia (book 3) opens the passage with «{٦٧ - ٧٤} ﴿…﴾ .»: the comment is taken from
// there, up to the sentence that ends with that word. An entry that quotes the verse is never a fragment
// (2:56 is the verse alone: al-Sa'di adds nothing to it).
const saadiQp = new Map<string, string>();
for (const x of (await quranpediaAyahs('tafsir-book-3')).filter((q) => surahs.includes(q.surah)))
  saadiQp.set(`${x.surah}:${x.ayah}`, htmlToText(x.content.map((c) => c.text).join('\n')));
const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x660 + Number(d)));
function saadiFragment(text: string, s: number, a: number): string | null {
  if (text.includes('﴿') || text.trim().split(/\s+/).length > 2) return null;
  const qp = saadiQp.get(`${s}:${a}`);
  const head = qp && new RegExp(`\\{${arabicDigits(a)}(\\s*-\\s*[\\u0660-\\u0669]+)?\\}`).exec(qp);
  if (!qp || !head) return null;
  const body = qp.slice(head.index + head[0].length).replace(/^\s*﴿[^﴾]*﴾\s*\.?\s*/, '');
  const last = text.trim().replace(/[\s.:،]+$/, '');
  const at = body.indexOf(last);
  if (at < 0) return null;
  const stop = body.indexOf('.', at);
  return body
    .slice(0, stop < 0 ? at + last.length : stop + 1)
    .replace(/\s*-\[[\u0660-\u0669]+\]-\s*/g, ' ')
    .trim();
}
let repaired = 0;
// tafsir.app's al-Sa'di leaves eight al-Baqara verses empty. Each was read against his Quranpedia printing:
//  - 2:72 and 2:84 are explained at the head of the next entry («فلما ذبحوها…», «وهذا الفعل المذكور في هذه
//    الآية…»), so they join the next segment;
//  - 2:207 and 2:250 lost their comment (2:207 is missing from one manuscript, says the editor), so that
//    paragraph comes from the Quranpedia printing;
//  - 2:53, 2:103, 2:123 and 2:192 have no comment of their own and stay with the previous segment
//    (2:122: «وقد تقدم تفسير الآية التي بعدها»).
const SAADI_EMPTY: Record<string, 'next' | { from: string; to?: string }> = {
  '2:72': 'next',
  '2:84': 'next',
  '2:207': { from: 'هؤلاء هم الموفقون' },
  '2:250': { from: 'ولهذا لما برزوا لجالوت', to: '﴿فهزموهم' },
};
/** The paragraph of al-Sa'di's Quranpedia printing that starts with `from`, up to `to` or the line's end. */
function saadiQpParagraph(key: string, from: string, to?: string): string | null {
  const qp = saadiQp.get(key);
  const at = qp?.indexOf(from) ?? -1;
  if (!qp || at < 0) return null;
  const rest = qp.slice(at);
  const stop = to ? rest.indexOf(to) : -1;
  const cut = stop > 0 ? rest.slice(0, stop) : rest.split('\n')[0]!;
  return cut.replace(/\s*\([\u0660-\u0669]{1,2}\)/g, '').trim().replace(/[،,]$/, '.');
}

// al-Sa'di from 2:238 on: al-Luwayhiq's main text (نسخة أ: the author's last copy, mostly in his own hand).
// tafsir.app gives the (ب) text there, which al-Luwayhiq printed as an appendix (pp. 951–962), so it had no
// pages of the edition (D69). Quranpedia 3 has the (أ) text with its pages: each chunk carries the page it
// starts on, and «-[١١١]-» stands where a new page begins. Its chunks do not always follow the author's groups
// (2:255's chunk is the verse alone, its commentary opens 2:256's), so the chunks are read as one stream and
// cut at the author's own group headings «{٢٥٦ - ٢٥٧} ﴿…﴾.». A group is taken verbatim, without its heading
// (the verse quoted), the editor's notes and their markers, and the closing «ثم قال تعالى:» that leads into
// the next heading.
const SAADI_MAIN: Record<number, number> = { 2: 238 };
type SaadiGroup = { start: number; end: number; text: string; marks: NonNullable<Segment['pageMarks']> };
const saadiMain = new Map<string, SaadiGroup>();
{
  const num = (d: string) => Number(d.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660)));
  const qp = await quranpediaAyahs('tafsir-book-3');
  for (const s of surahs.filter((x) => SAADI_MAIN[x])) {
    // the stream: every chunk once, in order, with a page mark at its start and at each «-[n]-»
    let stream = '';
    const marks: { at: number; vol?: string; page: number }[] = [];
    const seen = new Set<string>();
    for (const x of qp.filter((q) => q.surah === s && q.ayah >= SAADI_MAIN[s]!).sort((p, q) => p.ayah - q.ayah))
      for (const c of x.content) {
        const k = `${c.ayahs}|${c.page}|${c.text.length}`;
        if (seen.has(k) || c.page == null) continue;
        seen.add(k);
        const raw = htmlToText(c.text.replace(/<div class="foot-notes">[\s\S]*?<\/div>/g, ''));
        if (/^تفسير سورة /.test(raw)) continue; // the next surah's title
        if (stream) stream += '\n';
        marks.push({ at: stream.length, vol: c.part, page: c.page });
        let last = 0;
        for (const m of raw.matchAll(/\s*-\[([\u0660-\u0669]+)\]-\s*/g)) {
          stream += raw.slice(last, m.index);
          if (stream && !/\s$/.test(stream)) stream += m[0].includes('\n') ? '\n' : ' ';
          marks.push({ at: stream.length, vol: c.part, page: num(m[1]!) });
          last = m.index! + m[0].length;
        }
        stream += raw.slice(last);
      }
    // the groups, at the author's headings: the verse numbers, then the verses quoted, «*» between them.
    // A heading may name fewer verses than it quotes («{٢٦٢}» over 2:262–263) or quote fewer than it names
    // («{٢٥٦ - ٢٥٧}» quotes 2:256, and 2:257 is quoted again where its commentary begins): it covers both.
    const heads = [...stream.matchAll(/(?<=^|\s)\{([\u0660-\u0669]+)(?:\s*-\s*([\u0660-\u0669]+))?\}\s*(﴿[^﴾]*﴾|\{[^}]*\})\s*\.?/g)];
    if (!heads.length || heads[0]!.index !== 0) throw new Error(`al-Sa'di ${s}: the main text does not open with a group heading`);
    for (const [n, h] of heads.entries()) {
      const start = num(h[1]!);
      const end = Math.max(h[2] ? num(h[2]) : start, start + h[3]!.split('*').length - 1);
      const from = h.index! + h[0].length;
      const to = heads[n + 1]?.index ?? stream.length;
      let text = stream.slice(from, to);
      const lead = text.length - text.trimStart().length;
      text = text
        .trim()
        .replace(/\s*ثم قال تعالى:$/, '')
        .replace(/\s*\([\u0660-\u0669]{1,2}\)/g, ''); // the editor's note markers (none stand before a mark)
      // marks: the page the group starts on, then each new page inside it, by offset in `text`
      const at0 = from + lead;
      const inside = marks.filter((k) => k.at > at0 && k.at < to);
      const first = marks.filter((k) => k.at <= at0).at(-1)!;
      const pm: SaadiGroup['marks'] = [{ at: 0, vol: first.vol, page: first.page }];
      const body = stream.slice(at0, to);
      for (const k of inside) {
        // re-find the offset after the note markers were removed
        const before = body.slice(0, k.at - at0).replace(/\s*\([\u0660-\u0669]{1,2}\)/g, '').length;
        if (before < text.length && k.page !== pm.at(-1)!.page) pm.push({ at: before, vol: k.vol, page: k.page });
      }
      if (!text) throw new Error(`al-Sa'di ${s}:${start}: empty group`);
      saadiMain.set(`${s}:${start}`, { start, end, text, marks: pm });
    }
    for (let a = SAADI_MAIN[s]!, prev = a - 1; a <= verseCounts[s - 1]!; a++) {
      const g = saadiMain.get(`${s}:${a}`);
      if (g) {
        if (g.start !== prev + 1) throw new Error(`al-Sa'di ${s}:${a}: groups skip a verse`);
        prev = g.end;
        a = g.end;
      } else if (a > prev) throw new Error(`al-Sa'di ${s}:${a}: in no group`);
    }
  }
}

for (const b of BOOKS) {
  const idx = b.qp ? await PageIndex.load(b.qp, surahs) : null;
  const st = (stats[b.id] = { entries: 0, lines: 0, located: 0 });
  for (const s of surahs) {
    let a = 1;
    let prevSeg: Segment | null = null;
    let carry = '';
    // An empty entry: the author explained this verse together with a neighbour. It joins the next entry
    // when that entry quotes its words (al-Sa'di on 2:84 opens his 2:85 entry), else the previous one.
    let pending: number[] = [];
    const forced = new Set<number>();
    const toPrevious = () => {
      if (prevSeg) {
        if (carry) prevSeg.text += '\n' + carry;
        carry = '';
        for (const x of pending) {
          prevSeg.covers.push(`${s}:${x}`);
          get(`${s}:${x}`).segments.push(prevSeg);
        }
      }
      pending = [];
    };
    while (a <= verseCounts[s - 1]!) {
      const main = b.id === 'saadi' && SAADI_MAIN[s] && a >= SAADI_MAIN[s]! ? saadiMain.get(`${s}:${a}`) : undefined;
      if (b.id === 'saadi' && SAADI_MAIN[s] && a >= SAADI_MAIN[s]!) {
        if (!main) throw new Error(`al-Sa'di ${s}:${a}: no group of the main text starts here`);
        toPrevious();
        const covers = [];
        for (let x = main.start; x <= main.end; x++) covers.push(`${s}:${x}`);
        const seg: Segment = { id: `saadi:${s}:${a}`, book: 'saadi', text: main.text, covers, vol: main.marks[0]!.vol, page: main.marks[0]!.page, pageMarks: main.marks };
        st.entries++;
        mainText++;
        for (const k of covers) get(k).segments.push(seg);
        prevSeg = seg;
        a = main.end + 1;
        continue;
      }
      let e = await tafsirApp(b.ta, s, a);
      const fix = b.id === 'saadi' && !e ? SAADI_EMPTY[`${s}:${a}`] : undefined;
      if (fix && fix !== 'next') {
        const text = saadiQpParagraph(`${s}:${a}`, fix.from, fix.to);
        if (!text) throw new Error(`al-Sa'di ${s}:${a}: «${fix.from}» not found in the Quranpedia printing`);
        e = { text, start: a, end: a };
        repaired++;
      }
      if (!e) {
        pending.push(a);
        if (fix === 'next') forced.add(a);
        a++;
        continue;
      }
      let first = Math.max(e.start, 1);
      if (pending.length) {
        const peek = carry ? carry + '\n' + e.text : e.text;
        if (pending.at(-1) === first - 1 && (pending.every((x) => forced.has(x)) || quotesVerse(peek, `${s}:${pending[0]}`, `${s}:${first}`))) {
          first = pending[0]!;
          joinedNext += pending.length;
          pending = [];
        } else toPrevious();
      }
      const start = first;
      const end = Math.min(Math.max(e.end, a), verseCounts[s - 1]!);
      const covers = [];
      for (let x = start; x <= end; x++) covers.push(`${s}:${x}`);
      let text = carry ? carry + '\n' + e.text : e.text;
      carry = '';
      if (b.id === 'saadi') {
        const whole = saadiFragment(text, s, a);
        if (whole) {
          text = whole;
          repaired++;
        }
      }
      if (b.id === 'tabari' && end < verseCounts[s - 1]!) {
        const cut = nextVerseHeading(text, `${s}:${end + 1}`);
        if (cut > 0) {
          carry = text.slice(cut).trim();
          text = text.slice(0, cut).trim();
          moved++;
        }
      }
      const seg: Segment = { id: `${b.id}:${s}:${start}`, book: b.id, text, covers };
      if (idx) locatePages(seg, idx, st);
      st.entries++;
      for (const k of covers) get(k).segments.push(seg);
      prevSeg = seg;
      a = end + 1;
    }
    toPrevious();
    if (carry && prevSeg) prevSeg.text += '\n' + carry; // nothing after it: keep it where it was
  }
}
if (moved) console.log(`tabari: ${moved} passages on the next verse's opening moved to that verse`);
if (joinedNext) console.log(`${joinedNext} empty entries joined the next entry`);
if (repaired) console.log(`saadi: ${repaired} entries taken from the Quranpedia printing (cut or lost on tafsir.app)`);
if (mainText) console.log(`saadi: ${mainText} groups from al-Luwayhiq's main text (نسخة أ), with its pages`);

// al-Muyassar: the King Fahd Complex's 2nd edition (1430), the print whose pages the app shows, from Quranpedia
// 32: one entry per verse, on its page (D69). tafsir.app's text is QuranEnc's later digital revision (V1.0.1),
// which rewords some entries («غير مخلوقين» for «أمواتًا» at 2:28); it gives only the surah header («تسمية
// السورة», «من مقاصد السورة»), which the print does not have, for the introductions.
{
  const st = (stats['muyassar'] = { entries: 0, lines: 0, located: 0 });
  const qp = new Map<string, QpAyah['content'][number]>();
  for (const x of (await quranpediaAyahs('tafsir-book-32')).filter((q) => surahs.includes(q.surah))) qp.set(`${x.surah}:${x.ayah}`, x.content[0]!);
  for (const s of surahs) {
    for (let a = 1; a <= verseCounts[s - 1]!; a++) {
      const c = qp.get(`${s}:${a}`);
      if (!c || c.page == null) throw new Error(`al-Muyassar ${s}:${a}: no paged entry in Quranpedia 32`);
      const vol = c.part?.trim() || undefined;
      const seg: Segment = { id: `muyassar:${s}:${a}`, book: 'muyassar', text: muyassarText(c.text), covers: [`${s}:${a}`], vol, page: c.page, pageMarks: [{ at: 0, vol, page: c.page }] };
      get(`${s}:${a}`).segments.push(seg);
      st.entries++;
      st.lines += seg.text.split('\n').length;
      st.located += seg.text.split('\n').length;
    }
    const e = await tafsirApp('muyassar', s, 1);
    const cut = e?.text.indexOf('* [التفسير]') ?? -1;
    // «تسمية السورة» and «من مقاصد السورة» are in the digital copy only (books.ts via): no edition, no page
    const unprinted = 'من النسخة الرقمية على موقع QuranEnc، وليس في الكتاب المطبوع';
    if (e && cut > 0) addIntro(s, { id: `muyassar:intro:${s}`, book: 'muyassar', unprinted, text: e.text.slice(0, cut).trim(), covers: [] });
  }
}

// Ibn 'Uthaymin: his «الفوائد» (lessons and rulings, with their «مسألة» and «تنبيه») section (D45, D56) and,
// as its own segment, his «التفسير» section, for eloquence and puzzles only (D69). Quranpedia 27804 first
// (per verse), tafsir.app's grouped transcripts only where it lacks a section (D57). He often gives one
// «الفوائد» for a group of verses:
//  - «نص مكرر لاشتراكه مع الآية N» → the verse shares N's section;
//  - otherwise a verse without a section takes the next one within 3 verses (the group's end).
// Pages: Quranpedia 27804 has none; its text is the Dar Ibn al-Jawzi print (1st ed. 1423, 3 vols), which
// Shamela 544 gives page by page («ترقيم الكتاب موافق للمطبوع»), so each line is located there.
{
  // Quranpedia stops a record at about 9,000 characters and sets its footnotes after the cut (29 records in
  // surahs 1–2: 2:282 stops inside «التفسير» at «ويختلف إعراب ﴿كاتب﴾، و», so its «الفوائد» were lost and 2:283's
  // were filed under it). Every record is held against Shamela 544, the same print, and completed where the
  // print runs on (pipeline/lib/sources.ts completeFromPrint); a completed record leaves out Quranpedia's
  // footnotes. A record whose end the print does not show is kept as it is, unless it is as long as the cut.
  const p544 = await shamelaPages(544);
  const print = printText(p544);
  const QP_CAP = 8500;
  const qp = new Map<string, string>();
  const records = (await quranpediaAyahs('tafsir-book-27804')).filter((q) => surahs.includes(q.surah)).sort((x, y) => x.surah - y.surah || x.ayah - y.ayah);
  // Quranpedia sets the print's introduction to al-Baqara at the end of 2:140's record, and two editing marks
  // in 2:141's («ح*» after its commentary, «*خ/» after its فوائد): they go
  const introLines = new Set<string>();
  for (const m of print.text.matchAll(/\n\[تفسير سورة[^\]\n]*\]\n([\s\S]*?)\nالقرآن\n/g))
    for (const l of m[1]!.split('\n')) if (normaliseLoose(l).trim().length >= 40) introLines.add(normaliseLoose(l).trim());
  const MARK = /^\s*\*?[\u0621-\u064A]\*?\/?\s*$/;
  const cleanRecord = (t: string) =>
    t
      .split('\n')
      .filter((l) => !MARK.test(l) && !introLines.has(normaliseLoose(l).trim()))
      .join('\n');
  const bodyOf = (x: QpAyah) => cleanRecord(htmlToText(x.content.map((c) => c.text.split('<div class="foot-notes">')[0]!).join('\n')));
  const completed: string[] = [];
  let cursor = 0;
  for (const [i, x] of records.entries()) {
    const key = `${x.surah}:${x.ayah}`;
    let text = cleanRecord(htmlToText(x.content.map((c) => c.text).join('\n')));
    const body = bodyOf(x);
    const next = records[i + 1]?.surah === x.surah ? bodyOf(records[i + 1]!) : null;
    const r = completeFromPrint(body, next, print, cursor);
    if (!r && body.length >= QP_CAP) throw new Error(`ibn-uthaymin ${key}: the end of Quranpedia's long record is not found in Shamela 544`);
    if (r) cursor = r.start;
    if (r?.text) {
      text = r.text;
      completed.push(key);
    }
    qp.set(key, text);
  }
  if (completed.length) console.log(`ibn-uthaymin: ${completed.length} records Quranpedia cut short, completed from Shamela 544: ${completed.join(' ')}`);
  // the «الفوائد :» heading opens a line, or is glued to the end of the line before it (2:235: «وهو الحليم فلا
  // يعاجل عبده بعقوبة ليتوب من العصيان الفوائد :», a verse of poetry); the section starts at the heading
  const FAWAID = /(?:^|\n)[^\n]{0,40}الفوائد\s*:|(?<=\S)[ \t]+الفوائد[ \t]*:[ \t]*(?=\n)/;
  // the edition's footnotes (takhrij, cross-references) follow the text as numbered lines; his own
  // فوائد are numbered too («١ - من فوائد الآية…», «٢ ومنها…»), so a footnote is told by how it opens
  const FAIDA = /^[\u0660-\u0669]{1,2}\s+(-|ــ|ومنها|منها|من فوائد|ومن فوائد|الفائدة)/;
  const FOOTNOTE =
    /^[\u0660-\u0669]{1,2}\s+(أخرجه|اخرجه|أخرج|سبق|راجع|يراجع|انظر|ينظر|كما في|قال الألباني|قال شيخنا|المرجع|المراجع|التخريج|لم أقف|نقله|البداية|[\u0660-\u0669]+\/)/;
  // the sources sometimes repeat a whole block for a grouped entry: keep each long paragraph once
  const dedupe = (t: string) => {
    const seen = new Set<string>();
    return t
      .split('\n')
      .filter((l) => {
        const k = l.trim();
        if (k.length < 40) return true;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .join('\n');
  };
  const stripFootnotes = (t: string) =>
    dedupe(t)
      .split('\n')
      .filter((l) => !/^جزء ذو علاقة من تفسير الآية/.test(l.trim()))
      .map((l) => l.replace(/\s*\([\u0660-\u06690-9]{1,2}\)/g, '')) // footnote markers «(١)»
      .filter((l) => FAIDA.test(l.trim()) || !(FOOTNOTE.test(l.trim()) || (/^[\u0660-\u0669]{1,2}\s/.test(l.trim()) && /\.\.$/.test(l.trim()))))
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  const sections = new Map<string, Segment>();
  const whole = new Map<string, string>();
  for (const s of surahs)
    for (let a = 1; a <= verseCounts[s - 1]!; a++) {
      const key = `${s}:${a}`;
      const ta = await tafsirApp('ibn-uthaymeen', s, a);
      const taText = ta && ta.start === a ? ta.text : null;
      // Quranpedia's text is per verse; tafsir.app's is per group (2:10–2:19 is one 51k entry with three
      // «الفوائد» sections), so tafsir.app is only the fallback
      for (const text of [qp.get(key) ?? null, taText]) {
        if (!text) continue;
        if (!whole.has(key)) whole.set(key, text);
        const m = FAWAID.exec(text);
        if (!m) continue;
        const at = m.index + (text[m.index] === '\n' ? 1 : 0);
        sections.set(key, { id: `ibn-uthaymin:${key}`, book: 'ibn-uthaymin', text: stripFootnotes(text.slice(at)), covers: [key] });
        break;
      }
    }
  let shared = 0;
  for (const s of surahs)
    for (let a = 1; a <= verseCounts[s - 1]!; a++) {
      const key = `${s}:${a}`;
      if (sections.has(key)) continue;
      const rep = /نص مكرر لاشتراكه مع الآية\s*([٠-٩0-9]+)/.exec(whole.get(key) ?? '');
      let from: Segment | undefined;
      if (rep) from = sections.get(`${s}:${Number(rep[1]!.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)))}`);
      for (let k = a + 1; !from && k <= Math.min(a + 3, verseCounts[s - 1]!); k++) from = sections.get(`${s}:${k}`);
      if (!from) continue;
      from.covers.push(key);
      sections.set(key, from);
      shared++;
    }
  // a section explaining two or more verses together appears under each of them: one segment covers all
  let merged = 0;
  for (const s of surahs)
    for (let a = 2; a <= verseCounts[s - 1]!; a++) {
      const prev = sections.get(`${s}:${a - 1}`);
      const cur = sections.get(`${s}:${a}`);
      if (!prev || !cur || prev === cur) continue;
      // Quranpedia gives the earlier verse the first part of the group's section and the later verse
      // all of it, so one text is a prefix of the other: the group's segment is the longer text
      if (!cur.text.startsWith(prev.text) && !prev.text.startsWith(cur.text)) continue;
      if (cur.text.length > prev.text.length) prev.text = cur.text;
      for (const k of cur.covers) if (!prev.covers.includes(k)) prev.covers.push(k);
      for (const [k, v] of sections) if (v === cur) sections.set(k, prev);
      merged++;
    }
  if (merged) console.log(`ibn-uthaymin: ${merged} verses merged into the previous verse's identical section`);
  // Quranpedia can split a group's «الفوائد» between its verses and number the later verse's part afresh: 2:76
  // has the print's ١–٨, 2:77 «١ ومنها … ٣ ومنها» for its ٩–١١. Where the print runs the earlier part on with
  // every line of the later one, the two are one section: the print's, covering both verses.
  const regrouped: string[] = [];
  for (const s of surahs)
    for (let a = 2; a <= verseCounts[s - 1]!; a++) {
      const prev = sections.get(`${s}:${a - 1}`);
      const cur = sections.get(`${s}:${a}`);
      if (!prev || !cur || prev === cur) continue;
      const r = completeFromPrint(prev.text, null, print);
      if (!r?.text) continue;
      const added = normaliseLoose(r.text.slice(prev.text.length - 20));
      const lines = cur.text
        .split('\n')
        .map((l) => normaliseLoose(l.replace(/^[\s.\u0660-\u0669\d]+/, '')).trim())
        .filter((l) => l.length >= 8 && !/^(الفوائد|منها|ومنها)$/.test(l));
      if (!lines.length || !lines.every((l) => added.includes(l.replace(/^و?منها /, '')))) continue;
      prev.text = r.text;
      for (const k of cur.covers) if (!prev.covers.includes(k)) prev.covers.push(k);
      for (const [k, v] of sections) if (v === cur) sections.set(k, prev);
      regrouped.push(`${s}:${a - 1}–${a}`);
    }
  if (regrouped.length) console.log(`ibn-uthaymin: «الفوائد» a group split in Quranpedia, joined as in Shamela 544: ${regrouped.join(' ')}`);
  // Quranpedia's later verse of a group repeats the group's last paragraphs after a stray «الفوائد :»,
  // glued to a line's end or on a line of its own («… وراء ظهورهم.. الفوائد :\n<lines given above>»).
  // The tail after the last such heading goes when every line of it already stands above it.
  let repeats = 0;
  const body = (l: string) => l.replace(/^[\s.\u0660-\u0669\d]+/, '').trim();
  for (const seg of new Set(sections.values())) {
    seg.text = seg.text.replace(/(\n\s*(?:الفوائد|مسألة)\s*:\s*[-.]?\s*)+$/, ''); // an empty heading at the end
    const last = [...seg.text.matchAll(/الفوائد\s*:\s*(?:\n\s*مسألة\s*:\s*[-.]?)?/g)].at(-1);
    if (!last || last.index === 0) continue;
    const before = seg.text.slice(0, last.index);
    const lines = seg.text
      .slice(last.index + last[0].length)
      .split('\n')
      .map(body)
      .filter((l) => l.length >= 8);
    if (!lines.length || !lines.every((l) => before.includes(l))) continue;
    seg.text = before.trimEnd();
    repeats++;
  }
  if (repeats) console.log(`ibn-uthaymin: ${repeats} repeated group tails dropped`);
  for (const seg of new Set(sections.values())) seg.section = 'الفوائد';

  // «التفسير»: the verse's part of its record, from the «التفسير :» heading (or the record's start, where the
  // verse continues its group's commentary) to «الفوائد :», without a leading line of verse text. The same
  // stripping as the فوائد (D57). A record that repeats another («نص مكرر لاشتراكه مع الآية N») adds its
  // verse to N's section.
  const TAFSIR = /(?:^|\n)[^\n]{0,40}التفسير\s*:[ .]*(?=\n)/;
  const tafsir = new Map<string, Segment>();
  for (const s of surahs)
    for (let a = 1; a <= verseCounts[s - 1]!; a++) {
      const key = `${s}:${a}`;
      const rec = qp.get(key);
      if (!rec) continue;
      const rep = /نص مكرر لاشتراكه مع الآية\s*([٠-٩0-9]+)/.exec(rec);
      if (rep) {
        const of = tafsir.get(`${s}:${Number(rep[1]!.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)))}`);
        if (of) {
          of.covers.push(key);
          tafsir.set(key, of);
        }
        continue;
      }
      const h = TAFSIR.exec(rec);
      const from = h ? h.index + h[0].length : 0;
      const f = FAWAID.exec(rec.slice(from));
      const text = stripFootnotes(rec.slice(from, f ? from + f.index : rec.length)).replace(/^\s*[()][^\n]*\)\s*(?:\n|$)/, '').replace(/^\s*\}\s*/, '').trim(); // a verse line, a stray brace
      if (text.length < 30) continue;
      tafsir.set(key, { id: `ibn-uthaymin-tafsir:${key}`, book: 'ibn-uthaymin', section: 'التفسير', text, covers: [key] });
    }
  // tafsir.app's grouped transcript, where Quranpedia has no section: not needed for surahs 1–2, so not built
  const missingTafsir = surahs.flatMap((s) => Array.from({ length: verseCounts[s - 1]! }, (_, i) => `${s}:${i + 1}`)).filter((k) => !tafsir.has(k));
  if (missingTafsir.length) console.log(`ibn-uthaymin-tafsir: no «التفسير» in Quranpedia for ${missingTafsir.join(' ')}`);

  const byVerse = (x: string, y: string) => Number(x.split(':')[1]) - Number(y.split(':')[1]);
  for (const seg of new Set([...sections.values(), ...tafsir.values()])) seg.covers.sort(byVerse);
  // pages, in print order: a verse's «التفسير», then the «الفوائد» of the group it closes
  // Shamela labels vol. 3's pp. 5–229 (page ids 891–1115) «ج1»: its p. 229 (2:250) runs on into «ج3» p. 230
  // at id 1116, and vol. 1 ends at p. 376 (id 442). They are put back in vol. 3.
  const at =(id: number) => p544.find((p) => p.id === id);
  if (at(891)?.page !== 5 || at(1115)?.page !== 229 || at(1116)?.vol !== '3' || at(1116)?.page !== 230 || at(442)?.page !== 376)
    throw new Error('shamela 544: the volume slip is not where expected');
  const pages = PageIndex.fromPages(
    p544.map((p) => ({
      ...p,
      vol: p.id! >= 891 && p.id! <= 1115 ? '3' : p.vol,
      text: p.text.replace(/\s*\([\u0660-\u0669\d]{1,3}\)/g, ''), // note markers
    })),
  );
  const stU = (stats['ibn-uthaymin'] = { entries: 0, lines: 0, located: 0 });
  const located = new Set<Segment>();
  for (const s of surahs)
    for (let a = 1; a <= verseCounts[s - 1]!; a++) {
      const key = `${s}:${a}`;
      for (const seg of [tafsir.get(key), sections.get(key)]) {
        if (!seg || located.has(seg) || (seg === sections.get(key) && seg.covers.at(-1) !== key)) continue;
        locatePages(seg, pages, stU);
        located.add(seg);
        stU.entries++;
      }
    }
  for (const seg of new Set(sections.values())) if (!located.has(seg)) locatePages(seg, pages, stU);

  const seen = new Set<Segment>();
  for (const [key, seg] of [...sections, ...tafsir]) {
    get(key).segments.push(seg);
    seen.add(seg);
  }
  console.log(
    `ibn-uthaymin: ${new Set(sections.values()).size} «الفوائد» sections, ${shared} verses share a group's section; ${new Set(tafsir.values()).size} «التفسير» sections`,
  );
}
// al-Shinqiti's «دفع إيهام الاضطراب عن آيات الكتاب», for apparent-conflict questions only (D69). tafsir.app's
// أضواء البيان carries each of its questions at the verse it is about, after «* قال المؤلف في (دفع إيهام
// الإضطراب عن آيات الكتاب):». That text is the one printed at the end of أضواء البيان (Dar al-Fikr, Beirut,
// 1415, vol. 9, pp. 199–468), and its «(p-…)» marks are that print's pages: tafsir.app's أضواء البيان pages
// are Dar al-Fikr's (al-Nas at vol. 9 p. 171, as in Shamela 22918), and the دفع إيهام marks run from p. 199,
// after «بيان الناسخ والمنسوخ» (pp. 195–198), to p. 468, the page before the biography of the Shaykh (p. 469):
// the pages Shamela 22918 leaves out. A question covers the verses its heading «قوله تعالى: ﴿…﴾» quotes
// (2:1's «الم ذلك الكتاب» covers 2:1–2:2). The marks become page marks; a question with none of its own
// starts on the page the previous one ended on.
{
  const MARK = /\*\s*قال المؤلف في \(دفع إيهام الإضطراب عن آيات الكتاب\):[ \t]*\n/;
  const st = (stats['daf-iham'] = { entries: 0, lines: 0, located: 0 });
  const digit = (d: string) => Number(d.replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660)));
  let page: number | undefined;
  for (const s of surahs)
    for (let a = 1; a <= verseCounts[s - 1]!; a++) {
      const e = await tafsirApp('adwaa-albayan', s, a);
      const m = e && MARK.exec(e.text);
      if (!e || !m) continue;
      let raw = e.text.slice(m.index + m[0].length);
      const stop = raw.search(/\n(?:⁕ ⁕ ⁕|\*\s*قال )/);
      if (stop >= 0) raw = raw.slice(0, stop);
      // «(p-٢٠٤)» → a mark where it stood
      let text = '';
      let marks: { at: number; page: number }[] = [];
      let last = 0;
      for (const p of raw.matchAll(/\(p-([\u0660-\u0669]+)\)/g)) {
        text += raw.slice(last, p.index);
        marks.push({ at: text.length, page: digit(p[1]!) });
        last = p.index! + p[0].length;
      }
      text += raw.slice(last);
      // the book's own surah heading before its first question («بسم الله الرحمن الرحيم», «سورة البقرة»)
      const lines = text.split('\n');
      let cut = 0;
      for (const l of lines) {
        const n = normaliseLoose(l);
        if (n && n !== 'بسم الله الرحمن الرحيم' && !/^سوره \S+$/.test(n)) break;
        cut += l.length + 1;
      }
      const lead = text.slice(cut).length - text.slice(cut).trimStart().length;
      cut += lead;
      text = text.slice(cut).trimEnd();
      const startPage = marks.filter((k) => k.at <= cut).at(-1)?.page ?? page;
      marks = marks.filter((k) => k.at > cut && k.at - cut < text.length).map((k) => ({ at: k.at - cut, page: k.page }));
      if (startPage === undefined) throw new Error(`daf-iham ${s}:${a}: no page`);
      const pageMarks: NonNullable<Segment['pageMarks']> = [{ at: 0, vol: '9', page: startPage }];
      for (const k of marks) if (k.page !== pageMarks.at(-1)!.page) pageMarks.push({ at: k.at, vol: '9', page: k.page });
      page = pageMarks.at(-1)!.page;
      // covers: the verses the first heading's quote spans
      const q = /﴿([^﴾]+)﴾/.exec(text);
      // (without و/ي too: the mushaf's «شَيۡـٔٗا» has no seat for the hamza of «شيئًا»)
      const key = (t: string) => skeleton(t).replace(/[وي]/g, '');
      const quote = key((q?.[1] ?? '').replace(/\([\u0660-\u0669\d]+\)/g, ''));
      let end = a;
      let spanned = key(verseOpenings.get(`${s}:${a}`) ?? '');
      while (quote && !spanned.includes(quote) && end < Math.min(a + 2, verseCounts[s - 1]!)) spanned += key(verseOpenings.get(`${s}:${++end}`) ?? '');
      if (!quote || !spanned.includes(quote)) {
        console.log(`daf-iham ${s}:${a}: heading quote not found in the verse; covers ${s}:${a} only`);
        end = a;
      }
      const covers = Array.from({ length: end - a + 1 }, (_, i) => `${s}:${a + i}`);
      const seg: Segment = { id: `daf-iham:${s}:${a}`, book: 'daf-iham', text, covers, vol: '9', page: startPage, pageMarks };
      for (const k of covers) get(k).segments.push(seg);
      st.entries++;
      st.lines += text.split('\n').length;
      st.located += text.split('\n').length;
    }
  console.log(`daf-iham: ${st.entries} questions' places`);
}

// al-Muharrar: reasons for revelation, with the author's grading (D45). Covers the verses quoted at its head.
// Pages: Quranpedia 460 has none; its text is the Dar Ibn al-Jawzi print (1st ed. 1427, 2 vols), which Shamela
// 95559 gives page by page («ترقيم الكتاب موافق للمطبوع»), so each line is located there.
{
  const ay = await quranpediaAyahs('asbab-book-460');
  const pages = PageIndex.fromPages(await shamelaPages(95559));
  const st = (stats['muharrar-asbab'] = { entries: 0, lines: 0, located: 0 });
  const digits = (d: string) => Number(d.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)));
  let count = 0;
  for (const x of ay.filter((q) => surahs.includes(q.surah)).sort((p, q) => p.surah - q.surah || p.ayah - q.ayah)) {
    const text = withoutCorrectorNotes(htmlToText(x.content.map((c) => c.text).join('\n')));
    const head = text.split(/سَبَبُ النُّزُولِ|سبب النزول/)[0] ?? '';
    const nums = [...head.matchAll(/\(([٠-٩]+)\)/g)].map((m) => digits(m[1]!)).filter((n) => n >= x.ayah && n <= x.ayah + 40);
    const last = nums.length ? Math.max(...nums) : x.ayah;
    const covers = [];
    for (let a = x.ayah; a <= last; a++) covers.push(`${x.surah}:${a}`);
    const seg: Segment = { id: `muharrar-asbab:${x.surah}:${x.ayah}`, book: 'muharrar-asbab', text: text.trim(), covers };
    locatePages(seg, pages, st);
    st.entries++;
    for (const k of covers) get(k).segments.push(seg);
    count++;
  }
  console.log(`muharrar-asbab: ${count} entries`);
}

// al-Mukhtasar: only its surah header (D45: the surah's aims): place of revelation, «مِن مقاصد السورة»,
// and the naming sentence that opens «التفسير».
// Pages: Shamela 18102 is the 3rd edition (1436) page by page («ترقيم الكتاب موافق للمطبوع»), from page 1
// (al-Fatiha, page id 8): each header is located there. One volume (its card gives 617 pages and no parts), so
// no volume: Shamela's «1» only sets the body apart from the preface.
const mukhtasarPages = PageIndex.fromPages((await shamelaPages(18102, 8)).map((p) => ({ ...p, vol: undefined })));
const stM = (stats['mukhtasar'] = { entries: 0, lines: 0, located: 0 });
for (const s of surahs) {
  const e = await tafsirApp('mukhtasar', s, 1);
  if (!e) continue;
  const lines = e.text.split('\n');
  const t = lines.findIndex((l) => /^\*\s*التَّ?فْ?سِ?يرُ?\s*:/.test(l) || l.replace(/[\u064b-\u0652]/g, '').startsWith('* التفسير'));
  if (t < 0) continue;
  const header = lines.slice(0, t);
  const naming = lines[t + 1] && /^(سميت|تسمى)/.test(lines[t + 1]!.replace(/[\u064b-\u0652]/g, '')) ? [lines[t + 1]!] : [];
  const seg: Segment = { id: `mukhtasar:intro:${s}`, book: 'mukhtasar', text: [...header, ...naming].join('\n').trim(), covers: [] };
  locatePages(seg, mukhtasarPages, stM);
  stM.entries++;
  addIntro(s, seg);
}
for (const [s, segs] of intros) {
  const file = path.join(contentDir, 'sources', String(s), 'intro.json');
  let cur: SurahSources = { surah: s, segments: [] };
  try {
    cur = JSON.parse(await readFile(file, 'utf8')) as SurahSources;
  } catch {}
  const mine = new Set(segs.map((x) => x.book));
  cur.segments = [...segs.map(fixQuotes), ...cur.segments.filter((x) => !mine.has(x.book))];
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(cur) + '\n');
}
console.log(`intro sources: ${[...intros].map(([s, x]) => `${s}: ${x.map((y) => y.book).join(', ')}`).join('; ')}`);

let n = 0;
for (const [key, vs] of bySeg) {
  const [s, a] = key.split(':');
  const dir = path.join(contentDir, 'sources', s!);
  await mkdir(dir, { recursive: true });
  // keep segments added by other steps (e.g. ibn-kathir), replace ours
  let prev: VerseSources | null = null;
  try {
    prev = JSON.parse(await readFile(path.join(dir, `${a}.json`), 'utf8')) as VerseSources;
  } catch {}
  const ours = new Set([...BOOKS.map((b) => b.id), 'muyassar', 'ibn-uthaymin', 'daf-iham', 'muharrar-asbab']);
  const kept = prev ? prev.segments.filter((x) => !ours.has(x.book)) : [];
  await writeFile(path.join(dir, `${a}.json`), JSON.stringify({ key, segments: [...vs.segments.map(fixQuotes), ...kept] }) + '\n');
  n++;
}
console.log(`wrote ${n} verse source files`);
for (const [b, st] of Object.entries(stats)) console.log(`${b}: ${st.entries} entries, ${st.lines} lines, ${st.located} located (${st.lines ? Math.round((100 * st.located) / st.lines) : 0}%)`);
