// Download pages of a Shamela book whose numbering follows the print («ترقيم الكتاب موافق للمطبوع»), to
// give a source the printed volume and page of its own edition (Ibn 'Uthaymin: Shamela 544 = Dar Ibn
// al-Jawzi, 1st ed. 1423, the edition of Quranpedia 27804).
// One request every 1.5 s (D42). Cached: a stored page is never fetched again. Pages are stored gzipped as
// sources/shamela/{book}/{page}.html.gz; the provenance records the SHA-256 of the bytes as served.
// Usage: node pipeline/fetch/shamela.ts 544 69-1347
import { mkdir, writeFile, access } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { sourcesDir } from '../lib/paths.ts';
import { recordProvenance, sha256, sleep } from '../lib/provenance.ts';

const [book, range] = process.argv.slice(2);
if (!book || !/^\d+$/.test(book) || !range || !/^\d+-\d+$/.test(range)) throw new Error('usage: shamela.ts <book> <from>-<to>');
const [from, to] = range.split('-').map(Number) as [number, number];
const dir = path.join(sourcesDir, 'shamela', book);
await mkdir(dir, { recursive: true });

const exists = (p: string) =>
  access(p).then(
    () => true,
    () => false,
  );

let fetched = 0;
for (let p = from; p <= to; p++) {
  const file = path.join(dir, `${p}.html.gz`);
  if (await exists(file)) continue;
  const url = `https://shamela.ws/book/${book}/${p}`;
  let buf: Uint8Array | null = null;
  for (let attempt = 1; attempt <= 5 && !buf; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      buf = new Uint8Array(await res.arrayBuffer());
      if (!new TextDecoder().decode(buf).includes('class="nass')) throw new Error('no page text in the response');
    } catch (e) {
      buf = null;
      console.error(`retry ${attempt} ${url}: ${(e as Error).message}`);
      await sleep(5000 * attempt);
    }
  }
  if (!buf) throw new Error(`failed: ${url}`);
  await writeFile(file, gzipSync(buf));
  await recordProvenance(dir, {
    file: path.basename(file),
    url,
    fetchedAt: new Date().toISOString(),
    sha256: sha256(buf),
    bytes: buf.byteLength,
    note: 'stored gzipped',
  });
  if (++fetched % 50 === 0) console.log(`${book}: ${fetched} pages fetched (at ${p})`);
  await sleep(1500);
}
console.log(`${book} ${from}-${to}: done, ${fetched} fetched`);
