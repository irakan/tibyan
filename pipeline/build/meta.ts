// Build content/quran/meta.json: surah names and facts, and the juz'/hizb/rub'/page starts.
// Sources: Quran.com API v4 chapters (ar) and per-verse juz/hizb/rub fields. Raw copies go to sources/meta.
// Every page number comes from the layout the app draws, the QCF V4 (1441H) words of content/quran/surah-{s}.json
// (run quran.ts first): Quran.com's page fields follow another layout, which puts 56 verses on a neighbouring page.
// The whole Quran data is checked before meta.json is written (src/lib/quran/schema.ts).
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { sourcesDir, contentDir } from '../lib/paths.ts';
import { recordProvenance, sha256, sleep } from '../lib/provenance.ts';
import { checkQuran, pageLayouts } from '../../src/lib/quran/schema.ts';
import type { Surah } from '../../src/lib/quran/types.ts';

const API = 'https://api.quran.com/api/v4';
const raw = path.join(sourcesDir, 'meta');
await mkdir(raw, { recursive: true });

async function cached(file: string, url: string): Promise<unknown> {
  const p = path.join(raw, file);
  try {
    await access(p);
    return JSON.parse(await readFile(p, 'utf8'));
  } catch {}
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  await writeFile(p, buf);
  await recordProvenance(raw, { file, url, fetchedAt: new Date().toISOString(), sha256: sha256(buf), bytes: buf.byteLength });
  await sleep(400);
  return JSON.parse(new TextDecoder().decode(buf));
}

type Chapter = { id: number; revelation_place: string; revelation_order: number; bismillah_pre: boolean; name_arabic: string; name_simple: string; verses_count: number };
type V = { verse_key: string; juz_number: number; hizb_number: number; rub_el_hizb_number: number };

const quran = path.join(contentDir, 'quran');
const load = (rel: string): unknown => {
  const f = path.join(contentDir, rel);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined;
};
const layout = (s: number) => load(`quran/surah-${s}.json`) as Surah | undefined;

const ch = (await cached('chapters-ar.json', `${API}/chapters?language=ar`)) as { chapters: Chapter[] };
const texts = ch.chapters.map((c) => layout(c.id) ?? { s: c.id, verses: [] });
/** verse key → the page its first word is on */
const pageOf = new Map(texts.flatMap((x) => x.verses.map((v) => [v.key, v.words[0]!.page] as const)));
const surahs = ch.chapters.map((c, i) => ({
  s: c.id,
  name: c.name_arabic,
  nameEn: c.name_simple,
  type: c.revelation_place === 'makkah' ? 'مكية' : 'مدنية',
  order: c.revelation_order,
  basmala: c.bismillah_pre,
  verses: c.verses_count,
  pages: [texts[i]!.verses[0]?.words[0]?.page ?? 0, texts[i]!.verses.at(-1)?.words.at(-1)?.page ?? 0] as [number, number],
}));

const juz: { n: number; key: string; page: number }[] = [];
const hizb: { n: number; key: string; page: number }[] = [];
const rub: { n: number; key: string; page: number }[] = [];
for (const s of surahs) {
  const json = (await cached(`verses-${s.s}.json`, `${API}/verses/by_chapter/${s.s}?per_page=300&fields=juz_number,hizb_number,rub_el_hizb_number,page_number&words=false`)) as { verses: V[] };
  if (json.verses.length !== s.verses) throw new Error(`surah ${s.s}: got ${json.verses.length} verses`);
  for (const v of json.verses) {
    const page = pageOf.get(v.verse_key) ?? 0;
    if (!juz.some((j) => j.n === v.juz_number)) juz.push({ n: v.juz_number, key: v.verse_key, page });
    if (!hizb.some((h) => h.n === v.hizb_number)) hizb.push({ n: v.hizb_number, key: v.verse_key, page });
    if (!rub.some((r) => r.n === v.rub_el_hizb_number)) rub.push({ n: v.rub_el_hizb_number, key: v.verse_key, page });
  }
}
const pageStart = Object.fromEntries(pageLayouts(texts).map((p) => [p.page, p.lines[0]!.words[0]!.key]));

const meta = { surahs, juz, hizb, rub, pageStart };
const problems = checkQuran((rel) => (rel === 'quran/meta.json' ? meta : load(rel)));
if (problems.length) throw new Error(`the Quran data is not sound (run quran.ts first?); meta.json not written:\n${problems.slice(0, 30).join('\n')}`);
await mkdir(quran, { recursive: true });
await writeFile(path.join(quran, 'meta.json'), JSON.stringify(meta) + '\n');
console.log(`surahs ${surahs.length}, juz ${juz.length}, hizb ${hizb.length}, rub ${rub.length}, pages ${Object.keys(pageStart).length}`);
