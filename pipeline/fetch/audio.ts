// Recitation audio URLs and word timings from the Quran.com API (D13).
// Writes the raw responses to sources/audio and a compact copy to content/audio/{reciter}/{chapter}.json.
// Usage: node pipeline/fetch/audio.ts 1 2
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { sourcesDir, contentDir } from '../lib/paths.ts';
import { recordProvenance, sha256, sleep } from '../lib/provenance.ts';

type Ts = { verse_key: string; timestamp_from: number; timestamp_to: number; segments: number[][] };
type Resp = { audio_file: { audio_url: string; file_size: number; timestamps: Ts[] } };

const API = 'https://api.quran.com/api/v4';
const raw = path.join(sourcesDir, 'audio');
await mkdir(raw, { recursive: true });

const recRes = await fetch(`${API}/resources/recitations?language=ar`);
const recs = (await recRes.json()) as { recitations: { id: number; reciter_name: string; style: string | null; translated_name: { name: string } }[] };
const reciters = recs.recitations.map((r) => ({ id: r.id, name: r.translated_name.name, nameEn: r.reciter_name, style: r.style }));

const chapters = process.argv.slice(2).map(Number);
const out: { id: number; name: string; nameEn: string; style: string | null; wordTimings: boolean }[] = [];
for (const r of reciters) {
  let wordTimings = true;
  for (const ch of chapters) {
    const url = `${API}/chapter_recitations/${r.id}/${ch}?segments=true`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const buf = new Uint8Array(await res.arrayBuffer());
    const file = `${r.id}-${ch}.json`;
    await writeFile(path.join(raw, file), buf);
    await recordProvenance(raw, { file, url, fetchedAt: new Date().toISOString(), sha256: sha256(buf), bytes: buf.byteLength });
    const json = JSON.parse(new TextDecoder().decode(buf)) as Resp;
    const verses = json.audio_file.timestamps.map((t) => {
      const words = (t.segments ?? []).filter((s) => s.length >= 3).map((s) => [s[0]!, s[1]!, s[2]!] as [number, number, number]);
      return { key: t.verse_key, from: t.timestamp_from, to: t.timestamp_to, words };
    });
    if (verses.some((v) => v.words.length === 0)) wordTimings = false;
    await mkdir(path.join(contentDir, 'audio', String(r.id)), { recursive: true });
    await writeFile(path.join(contentDir, 'audio', String(r.id), `${ch}.json`), JSON.stringify({ url: json.audio_file.audio_url, verses }) + '\n');
    await sleep(500);
  }
  out.push({ ...r, wordTimings });
}
await writeFile(path.join(contentDir, 'audio', 'reciters.json'), JSON.stringify(out, null, 2) + '\n');
console.log(out.map((r) => `${r.id} ${r.name} ${r.style ?? ''} words:${r.wordTimings}`).join('\n'));
