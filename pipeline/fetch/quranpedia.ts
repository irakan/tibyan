// Download Quranpedia dumps listed in the manifest, verify SHA-256, record provenance.
// Usage: node pipeline/fetch/quranpedia.ts tafsir-book-4 tafsir-book-331 ...
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { sourcesDir } from '../lib/paths.ts';
import { recordProvenance, sha256, sleep } from '../lib/provenance.ts';

type ManifestFile = { name: string; dataset: string; sha256: string; bytes: number; title: string };
const BASE = 'https://quranpedia.net/dumps/';
const dir = path.join(sourcesDir, 'quranpedia');

async function main(): Promise<void> {
  await mkdir(dir, { recursive: true });
  const manifestRes = await fetch(BASE + 'manifest.json');
  if (!manifestRes.ok) throw new Error(`manifest: HTTP ${manifestRes.status}`);
  const manifestBuf = new Uint8Array(await manifestRes.arrayBuffer());
  await writeFile(path.join(dir, 'manifest.json'), manifestBuf);
  const manifest = JSON.parse(new TextDecoder().decode(manifestBuf)) as { version: string; files: ManifestFile[] };
  const wanted = process.argv.slice(2);
  for (const ds of wanted) {
    const f = manifest.files.find((x) => x.dataset === ds);
    if (!f) throw new Error(`not in manifest: ${ds}`);
    const target = path.join(dir, f.name);
    try {
      const existing = new Uint8Array(await readFile(target));
      if (sha256(existing) === f.sha256) {
        console.log(`ok (cached) ${f.name}`);
        continue;
      }
    } catch {}
    const res = await fetch(BASE + f.name);
    if (!res.ok) throw new Error(`${f.name}: HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    const sum = sha256(buf);
    if (sum !== f.sha256) throw new Error(`${f.name}: sha256 mismatch ${sum} != ${f.sha256}`);
    await writeFile(target, buf);
    await recordProvenance(dir, {
      file: f.name,
      url: BASE + f.name,
      fetchedAt: new Date().toISOString(),
      sha256: sum,
      bytes: buf.byteLength,
      note: `Quranpedia dump ${manifest.version}: ${f.title}`,
    });
    console.log(`ok ${f.name} ${buf.byteLength} bytes`);
    await sleep(1000);
  }
}

await main();
