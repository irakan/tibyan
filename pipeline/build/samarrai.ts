// Add Fadil al-Samarra'i's passages to content/sources/{s}/{a}.json, for wording points only (the maintainer's
// decision of 2026-12-23): «ما قاله العلماء في ألفاظ الآية», never meaning, creed or rulings. The gate keeps his cites in the
// eloquence section (rules.ts `SCOPED`) and off the words he quotes from other books (`quoted-source`).
//
// Input: the verse index sources/samarrai/index/{s}/{a}.json, built outside the repo from his printed books (each
// passage verbatim, with its edition's page, see sources/samarrai/provenance.json):
//   - Shamela's text where its numbering follows the print («لمسات بيانية» 9097, «معاني النحو» 17801), proofread
//     against the scans of the same edition;
//   - the print itself, read page by page from the scans, letters only (no harakat), for the other books; for
//     «التعبير القرآني» Shamela 1445's typed text (unpaged) checked word by word against the Dar Ammar scan.
// Output: one segment per verse and book, `samarrai-{book}:{s}:{a}` (book `samarrai-{book}`: each printed book is
// its own entry in books.ts, with its own edition), its passages in page order joined by a «…» line, with
// vol/page/pageMarks. A verse's other segments are left exactly as they are.
//
// Placement: a passage is filed only under the verses whose own wording it discusses (`verses`); verses it quotes
// only as the context of another verse's wording, or only in a count, are its `context` and never get it (`placed`).
// A verse with no index file loses any segment of his it had.
//
// Creed guard: he explains some attributes of Allah by ta'wil («وجه» as «الذات… مجاز مرسل», «بأعيننا» as
// «برعايتنا», «يد القدرة»). Every passage that names an attribute or calls something said of Allah majaz is flagged
// (CREED below, plus the reader's own flags); a flagged passage is dropped unless samarrai-creed.json records that
// it was read and why it is kept. When unsure, it is dropped. The report goes to $TIBYAN_WORK/samarrai-build.json.
// Usage: node pipeline/build/samarrai.ts 1 2
import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { contentDir, sourcesDir, workDir } from '../lib/paths.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import type { Segment, VerseSources } from '../../src/lib/content/schema.ts';
import { applyQuoteFixes, loadQuoteFixes } from '../lib/quote-fixes.ts';

/** A passage of the index: one place in one of his books that discusses the wording of the verse(s). */
export type Passage = {
  id: string;
  book: string;
  vol?: string | null;
  page: number;
  pageMarks: { at: number; page: number }[];
  text: string;
  /** the verses of 1–2 whose own wording it discusses: the passage is filed under these, and only these */
  verses: string[];
  /** verses of 1–2 it quotes only as the context of another verse's wording, or only in a count: never filed under */
  context?: string[];
  compares?: string[];
  method: string;
  creedFlags?: string[];
  notes?: string;
};
/**
 * The review of one passage; `digest` (textDigest) ties it to the text that was read. A kept passage may lose
 * paragraphs (`cut`: each the start of one paragraph, with its reason), which leave a «…» line in their place.
 */
export type CreedDecision = { keep: boolean; reason: string; digest: string; cut?: { start: string; reason: string }[] };

/** The first 16 hex digits of the text's sha256: a review stands only for the text it read. */
export const textDigest = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/**
 * Words that put a passage before the creed review, loose-normalised: Allah's attributes and actions that
 * Ahl al-Sunna affirm as they are and that ta'wil re-reads, and the figure-of-speech labels ta'wil uses.
 * Broad on purpose: a false flag costs a reading, a missed one a ta'wil in the app.
 */
export const CREED: { name: string; re: RegExp }[] = [
  ['face', '(?:وجه (?:الله|ربك|ربه|ربهم|ربنا|ربي)|وجهه|ابتغاء وجه|يريدون وجه)'],
  ['hand', '(?:يد الله|يداه|يديه تعالي|بيده|بيدي|ايدينا|يد القدره|بيمينه|اليمين|مطويات|اليد|اليدين)'],
  ['eye', '(?:باعيننا|باعيني|علي عيني|عينه|الاعين|بعينه)'],
  ['istiwa, throne, kursi', '(?:استوي|الاستواء|استواء|العرش|عرشه|الكرسي|كرسيه)'],
  ['coming', '(?:جاء ربك|ياتيهم الله|ياتي الله|ياتي ربك|اتي الله|المجيء|مجيء|الاتيان|اتيان الله|ياتي امر|جاء امر)'],
  ['descending, highness, nearness, with', '(?:ينزل ربنا|النزول|العلو|علوه|العلي|فوق عباده|فوقهم|قريب|القرب|اقرب اليه|معكم|معهم|مع الصابرين|مع المتقين|مع الذين|المعيه)'],
  ['love, hatred', '(?:يحب|يحبون|يحبهم|يحبه|محبه|محبته|حب الله|كحب|يبغض|البغض|يكره)'],
  ['anger, wrath', '(?:غضب|الغضب|المغضوب|سخط|السخط|اسفونا)'],
  ['pleasure', '(?:رضي الله|رضوان|مرضاه|الرضا|رضاه|يرضي)'],
  ['mercy', '(?:رحمه|الرحمه|رحمته|الرحمن|الرحيم|رحيم|رءوف|رووف|الرافه|يرحم)'],
  ['mockery, deception, plotting, forgetting', '(?:يستهزي|استهزاء|الاستهزاء|مستهزوون|يسخر|سخر الله|يخادعون|خادعهم|الخداع|مكر|يمكر|نسيهم|فنسيهم|نسي|ننساكم)'],
  ['shyness, laughter, wonder', '(?:يستحيي|يستحي|الحياء|يضحك|الضحك|عجب ربك|بل عجبت)'],
  ['speech, hearing, seeing', '(?:كلم الله|يكلمهم|كلام الله|تكليم|سميع|السميع|يسمع|السمع|بصير|البصير|يري|الرويه|ينظر اليهم)'],
  ['life, self', '(?:الحي القيوم|القيوم|ذاته|الذات|نفسه تعالي|ويحذركم الله نفسه)'],
  ['will, power, wisdom', '(?:مرادا لله|مراد لله|اراده الله|ارادته|يريد الله|اراد الله|مشيئه|مشيئته|يشاء الله|شاء الله|قدرته|القدره|حكمته)'],
  ['ta\'wil vocabulary', '(?:مجاز|المجاز|مجازا|كنايه|الكنايه|استعاره|الاستعاره|تمثيل|التمثيل|تخييل|مشاكله|المشاكله|التاويل|تاويل|التشبيه|التجسيم|التنزيه|المتشابه|الصفات|صفاته)'],
].map(([name, src]) => ({ name: name!, re: new RegExp(`(?<![\\u0621-\\u064a])(?:[وفبلك]|ال|وال|بال|فال|لل)?${src}(?![\\u0621-\\u064a])`, 'g') }));

/** The creed words a passage contains, with a little context each: what the review reads. */
export function creedHits(text: string): { name: string; at: string }[] {
  const t = normaliseLoose(text);
  const out: { name: string; at: string }[] = [];
  for (const { name, re } of CREED)
    for (const m of t.matchAll(re)) out.push({ name, at: t.slice(Math.max(0, m.index! - 60), m.index! + m[0].length + 60) });
  return out;
}

/**
 * Whether a passage goes into the app. A review decides when there is one (it may also drop an unflagged passage:
 * one that is wholly an excluded author's words, «جاء في (الكشاف)»); else a flagged passage is dropped, and an
 * unflagged one kept. A review whose text has changed since is void, and the passage dropped until read again.
 */
export function creedVerdict(p: Passage, decisions: Record<string, CreedDecision>): { keep: boolean; reason: string; flags: string[] } {
  const flags = [...new Set([...creedHits(p.text).map((h) => h.name), ...(p.creedFlags?.length ? ['reader flag'] : [])])];
  const d = decisions[p.id];
  if (d && d.digest !== textDigest(p.text)) return { keep: false, reason: 'its text changed since the review', flags };
  if (d) return { keep: d.keep, reason: d.reason, flags };
  if (flags.length) return { keep: false, reason: `flagged (${flags.join(', ')}), not reviewed`, flags };
  return { keep: true, reason: '', flags };
}

/** A passage without the paragraphs its review cut, each run of them left as one «…» line; page marks follow. */
export function cutParagraphs(p: Passage, cut: { start: string }[]): Passage {
  if (!cut.length) return p;
  const lines: { from: number; text: string }[] = [];
  let at = 0;
  for (const text of p.text.split('\n')) {
    lines.push({ from: at, text });
    at += text.length + 1;
  }
  const gone = new Set<number>();
  for (const c of cut) {
    const hits = lines.flatMap((l, i) => (l.text.startsWith(c.start) ? [i] : []));
    if (hits.length !== 1) throw new Error(`${p.id}: cut «${c.start}» starts ${hits.length} paragraphs`);
    gone.add(hits[0]!);
  }
  let text = '';
  /** where each original line starts in the new text (a cut line: where the text after it resumes) */
  const startOf: number[] = [];
  const pending: number[] = [];
  for (const [i, l] of lines.entries()) {
    if (gone.has(i)) {
      if (!gone.has(i - 1)) text += (text ? '\n' : '') + '…';
      pending.push(i);
      continue;
    }
    if (text) text += '\n';
    for (const j of pending.splice(0)) startOf[j] = text.length;
    startOf[i] = text.length;
    text += l.text;
  }
  for (const j of pending) startOf[j] = text.length;
  const lineOf = (off: number) => lines.findLastIndex((l) => l.from <= off);
  const pageMarks: Passage['pageMarks'] = [];
  for (const m of p.pageMarks) {
    const i = lineOf(m.at);
    const pos = gone.has(i) ? startOf[i]! : startOf[i]! + (m.at - lines[i]!.from);
    if (pos >= text.length && pageMarks.length) continue;
    if (pageMarks.at(-1)?.at === pos) pageMarks.pop();
    pageMarks.push({ at: pos, page: m.page });
  }
  pageMarks[0] = { at: 0, page: pageMarks[0]!.page };
  return { ...p, text, page: pageMarks[0]!.page, pageMarks };
}

/** One verse's segments for one book: its passages in print order, joined by a «…» line, with page marks. */
export function bookSegment(book: string, key: string, passages: Passage[]): Segment {
  const ps = passages.toSorted((x, y) => (Number(x.vol) || 0) - (Number(y.vol) || 0) || x.page - y.page || x.id.localeCompare(y.id));
  let text = '';
  const pageMarks: NonNullable<Segment['pageMarks']> = [];
  for (const p of ps) {
    if (text) text += '\n…\n';
    const base = text.length;
    const vol = p.vol ?? undefined;
    for (const m of p.pageMarks.length ? p.pageMarks : [{ at: 0, page: p.page }]) {
      const last = pageMarks.at(-1);
      if (last && last.page === m.page && last.vol === vol) continue;
      pageMarks.push(vol ? { at: base + m.at, vol, page: m.page } : { at: base + m.at, page: m.page });
    }
    text += p.text;
  }
  const first = pageMarks[0]!;
  return {
    id: `samarrai-${book}:${key}`,
    book: `samarrai-${book}`,
    text,
    covers: [key],
    ...(first.vol ? { vol: first.vol } : {}),
    page: first.page,
    pageMarks,
  };
}

/**
 * The passages an index file files under `key`, checked: each must discuss the verse (list it in `verses`), and a
 * verse it quotes only as context or in a count must never be one it is filed under.
 */
export function placed(key: string, passages: Passage[]): Passage[] {
  for (const p of passages) {
    const both = p.verses.filter((v) => p.context?.includes(v));
    if (both.length) throw new Error(`${p.id} lists ${both.join(', ')} as both discussed and context`);
    if (p.context?.includes(key)) throw new Error(`${p.id} is filed under ${key}, which it quotes only as context`);
    if (!p.verses.includes(key)) throw new Error(`${p.id} is filed under ${key} but does not discuss it`);
  }
  return passages;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const surahs = process.argv.slice(2).map(Number);
  const decisions = JSON.parse(await readFile(path.join(import.meta.dirname, 'samarrai-creed.json'), 'utf8')) as Record<string, CreedDecision>;
  const quoteFixes = loadQuoteFixes();
  const indexDir = path.join(sourcesDir, 'samarrai', 'index');
  const report: { kept: Record<string, number>; dropped: { id: string; verses: string[]; reason: string }[]; segments: number; verses: number } = {
    kept: {},
    dropped: [],
    segments: 0,
    verses: 0,
  };
  const seenDrop = new Set<string>();
  for (const s of surahs) {
    // every verse's sources file: one whose verse has no index file loses any al-Samarra'i segments it had
    const dir = path.join(contentDir, 'sources', String(s));
    const ayat = (await readdir(dir))
      .filter((f) => /^\d+\.json$/.test(f))
      .map((f) => Number(f.slice(0, -5)))
      .sort((x, y) => x - y);
    const indexed = new Set<number>();
    // no index (a fresh clone has none: it is the maintainers' manual work): stop, rather than drop his segments
    const files = await readdir(path.join(indexDir, String(s))).catch(() => {
      throw new Error(`no al-Samarra'i index for surah ${s} in ${indexDir}: building without it would drop his segments from content/sources/${s}`);
    });
    for (const f of files) if (/^\d+\.json$/.test(f)) indexed.add(Number(f.slice(0, -5)));
    for (const a of indexed) if (!ayat.includes(a)) throw new Error(`index ${s}/${a}.json has no content/sources file`);
    for (const a of ayat) {
      const key = `${s}:${a}`;
      let passages: Passage[] = [];
      if (indexed.has(a)) {
        const idx = JSON.parse(await readFile(path.join(indexDir, String(s), `${a}.json`), 'utf8')) as { key: string; passages: Passage[] };
        if (idx.key !== key) throw new Error(`index ${s}/${a}.json holds ${idx.key}`);
        passages = placed(key, idx.passages);
      }
      const byBook = new Map<string, Passage[]>();
      for (const p of passages) {
        const v = creedVerdict(p, decisions);
        if (!v.keep) {
          if (!seenDrop.has(p.id)) report.dropped.push({ id: p.id, verses: p.verses, reason: v.reason });
          seenDrop.add(p.id);
          continue;
        }
        byBook.set(p.book, [...(byBook.get(p.book) ?? []), cutParagraphs(p, decisions[p.id]?.cut ?? [])]);
      }
      const file = path.join(dir, `${a}.json`);
      const vs = JSON.parse(await readFile(file, 'utf8')) as VerseSources;
      // with the slips inside his Quran quotations corrected (quote-fixes.json)
      const ours = [...byBook].sort(([x], [y]) => x.localeCompare(y)).map(([b, ps]) => applyQuoteFixes(bookSegment(b, key, ps), quoteFixes).seg);
      const before = vs.segments.filter((x) => x.book.startsWith('samarrai-'));
      // a file whose segments do not change is left as it is, byte for byte
      if (JSON.stringify(before) !== JSON.stringify(ours)) {
        vs.segments = [...vs.segments.filter((x) => !x.book.startsWith('samarrai-')), ...ours];
        await writeFile(file, JSON.stringify(vs) + '\n');
      }
      for (const seg of ours) report.kept[seg.book] = (report.kept[seg.book] ?? 0) + 1;
      report.segments += ours.length;
      if (ours.length) report.verses++;
    }
  }
  await writeFile(path.join(workDir, 'samarrai-build.json'), JSON.stringify(report, null, 1) + '\n');
  console.log(`samarrai: ${report.segments} segments on ${report.verses} verses (${Object.entries(report.kept).map(([b, n]) => `${b} ${n}`).join(', ')})`);
  console.log(`samarrai: ${report.dropped.length} passages dropped by the creed guard (samarrai-build.json in the work folder)`);
}
