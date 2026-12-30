// Build the app's font assets in static/fonts from the raw downloads in sources/ (D41). The outputs are
// committed: they are product assets. sources/ is never modified. Font work runs in fontTools via uv:
//   uv run --python 3.14 --with fonttools --with brotli python -I pipeline/build/fonttools.py …
//
// 1. QCF V4 page fonts (1441H): sources/fonts/qcf-v4/colrv1/p{N}.woff2 → static/fonts/qcf/p{N}.woff2,
//    re-encoded. Quran.com's original WOFF2 files lose the last glyph of a page in Linux WebKit;
//    a fontTools round trip fixes that. The files hold COLR v0 + CPAL, so one file
//    serves every browser: palette 0 in light mode, palette 1 in dark mode (font-palette).
//    The round trip also drops the hollow frame some colour glyphs draw around the last vowel of a word before a
//    pause sign, which the standard print does not have and which reads as an empty box (design A, UX 12;
//    fonttools.py drop_frames). Only the frame layer goes: the letters, vowels and pause signs are untouched.
//    A page is redone when its source is newer than its output, or for every page with --all (after a change to
//    fonttools.py's page step). A file whose content would not change keeps its bytes, save date and all, so
//    installed apps do not fetch it again.
// 2. Digital Khatt (flowing view): madina.woff2 pinned at its default axes (the LTAT/RTAT justification
//    axes are unused) and subset to the code points of the `dk` text in content/quran, keeping the layout
//    features a browser applies to Arabic by default, plus jalt. The stylistic sets and the shr*/cv*
//    features serve DigitalKhatt's own JavaScript justification engine, which the app does not use; with
//    them the file is 292 KB, without them 161 KB, and every word of the Quran renders the same
//    (equal advance widths for all 83,668 words and identical pixels, checked in Chromium).
// 3. Noto Naskh Arabic (the scholars' exact words: quotes, the books' texts, definitions, glosses): wght 400–700 kept,
//    subset to Arabic and punctuation, and the honorific ligatures the books' texts carry (honorifics.ts).
// 4. Noto Sans Arabic (Tibyan's own wording and the whole interface, design A): wdth pinned at 100, wght 380–700 kept
//    (380 is the body weight in dark mode, where light text on a dark ground looks heavier), subset like Naskh.
//    Downloaded from google/fonts at a pinned commit (version 2.012), with its OFL licence.
// Usage: node pipeline/build/assets.ts [qcf|dk|naskh|sans …] [--all]   (no names: every step; --all: every page font)
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, readdir, stat, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { contentDir, repoRoot, sourcesDir } from '../lib/paths.ts';
import { recordProvenance, sha256 } from '../lib/provenance.ts';
import { HONORIFIC_LIGATURES } from './honorifics.ts';

const out = path.join(repoRoot, 'static', 'fonts');
const fontsSrc = path.join(sourcesDir, 'fonts');
const helper = path.join(repoRoot, 'pipeline', 'build', 'fonttools.py');
const work = path.join(tmpdir(), `tibyan-assets-${process.pid}`);

function fonttools(...args: string[]): void {
  execFileSync('uv', ['run', '--no-project', '--python', '3.14', '--with', 'fonttools', '--with', 'brotli', 'python', '-I', helper, ...args], { stdio: 'inherit' });
}

async function newer(src: string, dst: string): Promise<boolean> {
  if (!existsSync(dst)) return true;
  return (await stat(src)).mtimeMs > (await stat(dst)).mtimeMs;
}

const hex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

async function pageFonts(): Promise<void> {
  const dir = path.join(fontsSrc, 'qcf-v4', 'colrv1');
  const dst = path.join(out, 'qcf');
  await mkdir(dst, { recursive: true });
  const jobs: [string, string][] = [];
  for (let p = 1; p <= 604; p++) {
    const src = path.join(dir, `p${p}.woff2`);
    if (!existsSync(src)) throw new Error(`missing page font ${src}`);
    const target = path.join(dst, `p${p}.woff2`);
    if (all || (await newer(src, target))) jobs.push([src, target]);
  }
  if (jobs.length) {
    const file = path.join(work, 'jobs.json');
    await writeFile(file, JSON.stringify(jobs));
    fonttools('reencode', file);
  }
  console.log(`page fonts: ${jobs.length} checked, ${604 - jobs.length} up to date`);
}

async function digitalKhatt(): Promise<void> {
  const cps = new Set<number>();
  for (const f of await readdir(path.join(contentDir, 'quran'))) {
    if (!f.startsWith('surah-')) continue;
    const surah = JSON.parse(await readFile(path.join(contentDir, 'quran', f), 'utf8')) as { verses: { words: { dk: string }[] }[] };
    for (const v of surah.verses) for (const w of v.words) for (const ch of w.dk) cps.add(ch.codePointAt(0)!);
  }
  cps.add(0x20).add(0xa0);
  const list = path.join(work, 'dk.txt');
  await writeFile(list, [...cps].sort((a, b) => a - b).map(hex).join('\n'));
  // HarfBuzz's default features for Arabic (and the shapers' common ones), plus justification alternates
  const features = 'ccmp,locl,isol,init,medi,fina,fin2,fin3,med2,rlig,calt,rclt,liga,clig,mset,curs,kern,mark,mkmk,dist,abvm,blwm,rvrn,jalt';
  fonttools('static', path.join(fontsSrc, 'digitalkhatt', 'madina.woff2'), path.join(out, 'dk.woff2'), list, '', features);
  await copyFile(path.join(fontsSrc, 'digitalkhatt', 'OFL.txt'), path.join(out, 'OFL-digitalkhatt.txt'));
  console.log(`digital khatt: ${cps.size} code points, ${(await stat(path.join(out, 'dk.woff2'))).size} bytes`);
}

const NASKH_URL = 'https://raw.githubusercontent.com/google/fonts/main/ofl/notonaskharabic/';
// the Arabic interface subset shared by Naskh and Sans: Basic Latin, the Arabic blocks, punctuation and the ornate
// parentheses ﴿﴾, the Arabic ligature signs (ﷺ and its kin). Naskh adds the honorific ligatures the books' texts
// carry (honorifics.ts).
const UI_CODE_POINTS = [
  ...range(0x20, 0x7e),
  0xa0, 0xab, 0xb7, 0xbb, 0xd7,
  ...range(0x600, 0x6ff),
  ...range(0x8a0, 0x8ff),
  ...range(0x200c, 0x2027),
  ...range(0x2066, 0x2069),
  0x25cc,
  0xfd3e, 0xfd3f,
  ...range(0xfdf0, 0xfdfd),
];
const NASKH_FILES = ['NotoNaskhArabic[wght].ttf', 'OFL.txt'];

async function naskh(): Promise<void> {
  const dir = path.join(fontsSrc, 'noto-naskh-arabic');
  await mkdir(dir, { recursive: true });
  for (const file of NASKH_FILES) {
    if (existsSync(path.join(dir, file))) continue;
    const url = NASKH_URL + encodeURIComponent(file);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    await writeFile(path.join(dir, file), buf);
    await recordProvenance(dir, { file, url, fetchedAt: new Date().toISOString(), sha256: sha256(buf), bytes: buf.byteLength });
  }
  const list = path.join(work, 'naskh.txt');
  await writeFile(list, [...UI_CODE_POINTS, ...HONORIFIC_LIGATURES].map(hex).join('\n'));
  fonttools('static', path.join(dir, 'NotoNaskhArabic[wght].ttf'), path.join(out, 'naskh.woff2'), list, 'wght=400:700');
  await copyFile(path.join(dir, 'OFL.txt'), path.join(out, 'OFL-noto-naskh-arabic.txt'));
  console.log(`noto naskh arabic: ${(await stat(path.join(out, 'naskh.woff2'))).size} bytes`);
}

// pinned: the commit of google/fonts that holds Noto Sans Arabic 2.012, so a rebuild fetches the same bytes
const SANS_COMMIT = '8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5';
const SANS_URL = `https://raw.githubusercontent.com/google/fonts/${SANS_COMMIT}/ofl/notosansarabic/`;
const SANS_FILES = ['NotoSansArabic[wdth,wght].ttf', 'OFL.txt'];

async function sans(): Promise<void> {
  const dir = path.join(fontsSrc, 'noto-sans-arabic');
  await mkdir(dir, { recursive: true });
  for (const file of SANS_FILES) {
    if (existsSync(path.join(dir, file))) continue;
    const url = SANS_URL + encodeURIComponent(file);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    await writeFile(path.join(dir, file), buf);
    const note = `google/fonts commit ${SANS_COMMIT}; Noto Sans Arabic version 2.012; SIL Open Font License 1.1 (OFL.txt)`;
    await recordProvenance(dir, { file, url, fetchedAt: new Date().toISOString(), sha256: sha256(buf), bytes: buf.byteLength, note });
  }
  const list = path.join(work, 'sans.txt');
  await writeFile(list, UI_CODE_POINTS.map(hex).join('\n'));
  fonttools('static', path.join(dir, 'NotoSansArabic[wdth,wght].ttf'), path.join(out, 'sans.woff2'), list, 'wdth=100,wght=380:700');
  await copyFile(path.join(dir, 'OFL.txt'), path.join(out, 'OFL-noto-sans-arabic.txt'));
  console.log(`noto sans arabic: ${(await stat(path.join(out, 'sans.woff2'))).size} bytes`);
}

const steps = { naskh, sans, dk: digitalKhatt, qcf: pageFonts };
const all = process.argv.includes('--all');
const asked = process.argv.slice(2).filter((a) => a !== '--all');
for (const name of asked) if (!(name in steps)) throw new Error(`unknown step ${name}: ${Object.keys(steps).join(', ')}`);
await mkdir(work, { recursive: true });
await mkdir(out, { recursive: true });
try {
  for (const [name, step] of Object.entries(steps)) if (!asked.length || asked.includes(name)) await step();
} finally {
  await rm(work, { recursive: true, force: true });
}
