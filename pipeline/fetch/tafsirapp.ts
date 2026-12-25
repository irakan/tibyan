// Download per-verse texts from tafsir.app for the given books and surahs.
// One request per second (D42). Cached: an existing file is never fetched again.
// Usage: node pipeline/fetch/tafsirapp.ts --surahs 1,2 tabari ibn-katheer ...
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { sourcesDir } from '../lib/paths.ts';
import { recordProvenance, sha256, sleep } from '../lib/provenance.ts';
import { verseCounts } from '../lib/quran-meta.ts';

type Entry = { data: string; ayahs_start?: number; count?: number; [k: string]: unknown };

const args = process.argv.slice(2);
const si = args.indexOf('--surahs');
const surahs = si >= 0 ? args[si + 1]!.split(',').map(Number) : [1, 2];
const books = args.filter((a, i) => a !== '--surahs' && i !== si + 1);

async function exists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function getJson(url: string): Promise<{ buf: Uint8Array; json: Entry | null; status: number }> {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible)' } });
      const buf = new Uint8Array(await res.arrayBuffer());
      if (res.status === 404) return { buf, json: null, status: 404 };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = new TextDecoder().decode(buf).trim();
      return { buf, json: text ? (JSON.parse(text) as Entry) : null, status: res.status };
    } catch (e) {
      console.error(`retry ${attempt} ${url}: ${(e as Error).message}`);
      await sleep(2000 * attempt);
    }
  }
  throw new Error(`failed: ${url}`);
}

for (const book of books) {
  const dir = path.join(sourcesDir, 'tafsirapp', book);
  await mkdir(dir, { recursive: true });
  for (const s of surahs) {
    const n = verseCounts[s - 1]!;
    for (let a = 1; a <= n; a++) {
      const file = path.join(dir, `${s}-${a}.json`);
      if (await exists(file)) continue;
      const url = `https://tafsir.app/get.php?src=${book}&s=${s}&a=${a}&ver=1`;
      const { buf, status } = await getJson(url);
      await writeFile(file, buf);
      await recordProvenance(dir, {
        file: path.basename(file),
        url,
        fetchedAt: new Date().toISOString(),
        sha256: sha256(buf),
        bytes: buf.byteLength,
        note: status === 404 ? 'HTTP 404 (no entry)' : undefined,
      });
      await sleep(1000);
    }
    console.log(`${book} surah ${s} done`);
  }
}
