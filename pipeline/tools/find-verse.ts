// Find which verse a quoted Quran fragment comes from, and its word range, for ⟦s:a:w-w⟧ tokens.
// Usage: node pipeline/tools/find-verse.ts "رب العالمين" [--surah 2]
//
// Typed text is in modern spelling, the mushaf in Uthmani spelling («العالمين» / «ٱلۡعَٰلَمِينَ»), so
// the fragment is matched, whole words only, against:
//   1. the modern-spelling text (content/search/tanzil-simple-clean.txt), mapped to the mushaf's
//      word numbers where both count the same words;
//   2. the mushaf's words, loose-normalised, then with alif, hamza and alif maqsura removed.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { contentDir } from '../lib/paths.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';

type Q = { verses: { key: string; words: { p: number; t: string; end?: true }[] }[] };
const args = process.argv.slice(2);
const si = args.indexOf('--surah');
const onlySurah = si >= 0 ? Number(args[si + 1]) : null;
const text = (si >= 0 ? args.filter((_, i) => i !== si && i !== si + 1) : args).join(' ');

const loose = (w: string) => normaliseLoose(w.replace(/\u0670/g, 'ا')); // dagger alif is a written alif
const skeleton = (w: string) => loose(w).replace(/[اءى]/g, '').replace(/ي$/, '');
const words = (s: string, f: (w: string) => string) => s.split(/\s+/).map(f).filter(Boolean);
// the mushaf writes a vocative or «ها» joined to the next word (يَٰٓأَيُّهَا, يَٰبَنِيٓ, هَٰٓأَنتُمۡ): join them in modern text too
const JOINED = new Set(['يا', 'ويا', 'ها']);
function joinParticles(ws: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < ws.length; i++) out.push(JOINED.has(ws[i]!) && i + 1 < ws.length ? ws[i]! + ws[++i]! : ws[i]!);
  return out;
}

function findRun(hay: string[], needle: string[]): number[] {
  const at: number[] = [];
  for (let i = 0; i + needle.length <= hay.length; i++) if (needle.every((w, k) => hay[i + k] === w)) at.push(i);
  return at;
}

// the modern-spelling text: "s|a|text"; verse 1 of every surah but al-Fatiha carries the basmala
const modern = new Map<string, string[]>();
for (const line of (await readFile(path.join(contentDir, 'search', 'tanzil-simple-clean.txt'), 'utf8')).split('\n')) {
  const m = /^(\d+)\|(\d+)\|(.*)$/.exec(line);
  if (!m) continue;
  let t = m[3]!;
  if (m[2] === '1' && m[1] !== '1') t = t.replace(/^بسم الله الرحمن الرحيم\s*/, '');
  modern.set(`${m[1]}:${m[2]}`, joinParticles(words(t, loose)));
}

const dir = path.join(contentDir, 'quran');
const files = (await readdir(dir)).filter((f) => f.startsWith('surah-') && (onlySurah == null || f === `surah-${onlySurah}.json`));
if (!words(text, loose).length) throw new Error('usage: find-verse.ts "<Quran words>" [--surah N]');
const hits = new Map<string, string>();
for (const f of files) {
  const q = JSON.parse(await readFile(path.join(dir, f), 'utf8')) as Q;
  for (const v of q.verses) {
    const mushaf = v.words.filter((w) => !w.end).map((w) => w.t);
    const n = mushaf.length;
    const report = (from: number, len: number, how: string) => {
      const tok = len === 1 ? `⟦${v.key}:${from + 1}⟧` : `⟦${v.key}:${from + 1}-${from + len}⟧`;
      if (!hits.has(tok)) hits.set(tok, `${tok}  ${mushaf.slice(from, from + len).join(' ')}  (${v.key}, of ${n} words; ${how})`);
    };
    const mod = modern.get(v.key);
    const typed = joinParticles(words(text, loose));
    if (mod && mod.length === n) for (const i of findRun(mod, typed)) report(i, typed.length, 'modern spelling');
    for (const i of findRun(mushaf.map(loose), words(text, loose))) report(i, words(text, loose).length, 'mushaf spelling');
    for (const i of findRun(mushaf.map(skeleton), words(text, skeleton))) report(i, words(text, skeleton).length, 'skeleton');
    if (mod && mod.length !== n && findRun(mod, typed).length && ![...hits.keys()].some((k) => k.startsWith(`⟦${v.key}:`)))
      hits.set(
        `?${v.key}`,
        `⟦${v.key}⟧  found in ${v.key} in modern spelling, but its words count differently there (${mod.length} vs ${n}): pick the range by hand: ${mushaf.map((w, i) => `${i + 1}:${w}`).join(' ')}`,
      );
  }
}
console.log(hits.size ? [...hits.values()].join('\n') : 'no match');
