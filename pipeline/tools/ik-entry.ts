// Print the full Ibn Kathir (tafsir.app) entry for verses, with its covered range, to read and copy anchors from.
// Usage: node pipeline/tools/ik-entry.ts 2:3 [2:4 …]
import { tafsirApp } from '../lib/sources.ts';
for (const k of process.argv.slice(2)) {
  const [s, a] = k.split(':').map(Number) as [number, number];
  const e = await tafsirApp('ibn-katheer', s, a);
  console.log(`===== entry ${k} (covers ${s}:${e?.start}–${s}:${e?.end}) =====`);
  console.log(e ? e.text : '(none)');
}
