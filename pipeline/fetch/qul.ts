// Download word-level text and the 1441H (QCF V4) page/line layout from QUL's public API.
// mushaf=19 is QUL's V4 (1441H) layout; words share ids/locations across QUL mushafs.
// Usage: node pipeline/fetch/qul.ts 1 2
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { sourcesDir } from '../lib/paths.ts';
import { recordProvenance, sha256, sleep } from '../lib/provenance.ts';

const MUSHAF = 19;
const FIELDS = 'text_digital_khatt,code_v2,text_qpc_hafs,text_uthmani';
const dir = path.join(sourcesDir, 'qul', `m${MUSHAF}`);
await mkdir(dir, { recursive: true });

for (const ch of process.argv.slice(2).map(Number)) {
  let page = 1;
  for (;;) {
    const file = path.join(dir, `ch${ch}-p${page}.json`);
    const url = `https://qul.tarteel.ai/api/v1/chapters/${ch}/verses?words=true&mushaf=${MUSHAF}&per_page=50&page=${page}&word_fields=${FIELDS}`;
    let buf: Uint8Array;
    try {
      await access(file);
      buf = new Uint8Array(await (await import('node:fs/promises')).readFile(file));
    } catch {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      buf = new Uint8Array(await res.arrayBuffer());
      await writeFile(file, buf);
      await recordProvenance(dir, { file: path.basename(file), url, fetchedAt: new Date().toISOString(), sha256: sha256(buf), bytes: buf.byteLength });
      await sleep(1000);
    }
    const json = JSON.parse(new TextDecoder().decode(buf)) as { pagination: { next_page: number | null } };
    if (!json.pagination.next_page) break;
    page = json.pagination.next_page;
  }
  console.log(`chapter ${ch} done`);
}
