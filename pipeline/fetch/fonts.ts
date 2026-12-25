// Download the QCF V4 (1441H) page fonts as served by quran.com.
// colrv1 is what quran.com uses for every browser except Firefox in dark mode (ot-svg there).
// Usage: node pipeline/fetch/fonts.ts 1 49
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { sourcesDir } from '../lib/paths.ts';
import { recordProvenance, sha256, sleep } from '../lib/provenance.ts';

const [from, to] = process.argv.slice(2).map(Number) as [number, number];
const variants = ['colrv1', 'ot-svg/dark', 'ot-svg/light'];
for (const v of variants) {
  const dir = path.join(sourcesDir, 'fonts', 'qcf-v4', v);
  await mkdir(dir, { recursive: true });
  for (let p = from; p <= to; p++) {
    const file = path.join(dir, `p${p}.woff2`);
    try {
      await access(file);
      continue;
    } catch {}
    const url = `https://quran.com/fonts/quran/hafs/v4/${v}/woff2/p${p}.woff2`;
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible)' } });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    await writeFile(file, buf);
    await recordProvenance(dir, { file: path.basename(file), url, fetchedAt: new Date().toISOString(), sha256: sha256(buf), bytes: buf.byteLength });
    await sleep(300);
  }
  console.log(`${v} done`);
}
