// Build content/books/{id}.json: the pages of a whole book (not a per-verse source) that the app quotes, as Shamela
// serves them, so pipeline/check/definitions.ts can check every quote (devices.ts and explainers.ts `Definition`) on
// its page (spec §2.4). The pages are fetched first by pipeline/fetch/shamela.ts (one request every 1.5 s, a generic
// User-Agent), which keeps the bytes and their SHA-256 in sources/shamela/{book}/ (D41, D42); nothing is fetched here.
//
// Each page is keyed by its printed page, the number a `Definition` cites and the reader sees, and carries:
//   shamela  the Shamela page (its URL: shamela.ws/book/{shamela}/{page});
//   text     the page's own text as served, without the editor's footnotes (Shamela's «hamesh»), as the per-verse
//            sources are taken (pipeline/lib/sources.ts shamelaPages);
//   sha256   the SHA-256 of the page's HTML as Shamela served it (the same hash sources/shamela/{book}/provenance.json
//            records for the download).
// `offset` is printed page − Shamela page. Shamela says both books' numbering follows the print («ترقيم الكتاب موافق
// للمطبوع»); each page's printed number is read from the page itself (data-page-num), and the build stops if the
// offset is not the same on every stored page.
//
// «شرح البلاغة من كتاب قواعد اللغة العربية» is not on Shamela: its pages are typed from the scan
// (content/books/sharh-balagha.json, by hand, with the scan's SHA-256), and this script does not touch that file.
// Usage: node pipeline/build/books.ts
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { contentDir, sourcesDir } from '../lib/paths.ts';
import { shamelaPages } from '../lib/sources.ts';
import type { Provenance } from '../lib/provenance.ts';

/** The books of role «definitions» read from Shamela, and the Shamela pages of each that the app quotes. */
export const SHAMELA_BOOKS: Record<string, { shamela: number; pages: number[]; offset: number }> = {
  // «أصول في التفسير»: المحكم والمتشابه and موهم التعارض (/38–44), الإسرائيليات (/51–52), and the two device
  // definitions (الإظهار في موضع الإضمار /55, الالتفات /58). Printed = Shamela + 2 (spec §2.4: /38→40 … /58→60).
  'usul-tafsir': { shamela: 21796, pages: [38, 39, 40, 41, 42, 43, 44, 51, 52, 55, 58], offset: 2 },
  // «مقدمة في أصول التفسير»: the isra'iliyyat and what the Quran leaves unnamed (/41–42). Printed = Shamela + 1.
  'muqaddima-usul': { shamela: 12081, pages: [41, 42], offset: 1 },
};

export type StoredPage = { shamela?: number; text: string; sha256?: string };
export type StoredBook = { book: string; pages: Record<string, StoredPage> };

async function build(id: string, { shamela, pages: wanted, offset }: (typeof SHAMELA_BOOKS)[string]): Promise<void> {
  const dir = path.join(sourcesDir, 'shamela', String(shamela));
  const provenance = JSON.parse(await readFile(path.join(dir, 'provenance.json'), 'utf8')) as Provenance[];
  const fetched = new Map(provenance.map((p) => [p.file, p]));
  const found = (await shamelaPages(shamela, Math.min(...wanted), Math.max(...wanted))).filter((p) => wanted.includes(p.id!));
  const missing = wanted.filter((n) => !found.some((p) => p.id === n));
  if (missing.length) throw new Error(`${id}: Shamela ${shamela} pages ${missing.join(', ')} not fetched: node pipeline/fetch/shamela.ts ${shamela} <from>-<to>`);
  const pages: Record<string, StoredPage> = {};
  const times: string[] = [];
  for (const p of found) {
    if (p.page !== p.id! + offset) throw new Error(`${id}: Shamela page ${p.id} is printed page ${p.page}, not ${p.id! + offset}: the offset is not ${offset}`);
    const prov = fetched.get(`${p.id}.html.gz`);
    if (!prov) throw new Error(`${id}: no provenance for Shamela ${shamela}/${p.id}`);
    pages[String(p.page)] = { shamela: p.id!, text: p.text, sha256: prov.sha256 };
    times.push(prov.fetchedAt);
  }
  const out = {
    book: id,
    shamela,
    fetchedAt: times.sort()[0],
    offset,
    note: `Pages keyed by the printed page; the Shamela page is printed − ${offset} (shamela.ws/book/${shamela}/{page}). text: the page as served, without the editor's footnotes. sha256: the page's HTML as served (pipeline/build/books.ts).`,
    pages,
  };
  await mkdir(path.join(contentDir, 'books'), { recursive: true });
  await writeFile(path.join(contentDir, 'books', `${id}.json`), JSON.stringify(out, null, 1) + '\n');
  console.log(`${id}: ${found.length} pages (printed ${Object.keys(pages).join(', ')})`);
}

if (import.meta.main) for (const [id, spec] of Object.entries(SHAMELA_BOOKS)) await build(id, spec);
