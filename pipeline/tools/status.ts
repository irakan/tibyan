// Where the content stands, from disk: drafted, gate-passing, checked, finalized (ready), originals.
// Usage: node pipeline/tools/status.ts [surah …]   (default 1 2)
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { contentDir, workDir } from '../lib/paths.ts';
import { checkVerse } from '../check/verse.ts';

const surahs = process.argv.slice(2).map(Number);
const meta = JSON.parse(await readFile(path.join(contentDir, 'quran', 'meta.json'), 'utf8')) as { surahs: { ayahs?: number; verses?: number }[] };
for (const s of surahs.length ? surahs : [1, 2]) {
  const n = (meta.surahs[s - 1] as { ayahs?: number; verses?: number }).ayahs ?? (meta.surahs[s - 1] as { verses?: number }).verses ?? 0;
  const keys = ['intro', ...Array.from({ length: n }, (_, i) => String(i + 1))];
  const rows = {
    missing: [] as string[],
    draft: [] as string[],
    gateFail: [] as string[],
    checkFail: [] as string[],
    ready: [] as string[],
    originals: [] as string[],
  };
  for (const a of keys) {
    const file = a === 'intro' ? path.join(contentDir, 'surahs', `${s}.json`) : path.join(contentDir, 'verses', String(s), `${a}.json`);
    let c: { status: string; meta?: { checker?: string } };
    try {
      c = JSON.parse(await readFile(file, 'utf8'));
    } catch {
      rows.missing.push(a);
      continue;
    }
    if (c.status === 'originals') rows.originals.push(a);
    else if (c.meta?.checker) rows.ready.push(a);
    else if (!(await checkVerse(`${s}:${a}`)).pass) rows.gateFail.push(a);
    else {
      let chk: { backing?: { pass: boolean }; completeness?: { pass: boolean }; attributes?: { pass: boolean } } | null = null;
      try {
        chk = JSON.parse(await readFile(path.join(workDir, 'checks', String(s), `${a}.json`), 'utf8'));
      } catch {
        /* not checked */
      }
      if (!chk) rows.draft.push(a);
      else if (!(chk.backing?.pass && chk.completeness?.pass && chk.attributes?.pass !== false)) rows.checkFail.push(a);
      else rows.draft.push(a + '✓');
    }
  }
  console.log(
    `surah ${s} (${keys.length} items): ready ${rows.ready.length}, originals ${rows.originals.length}, checked-failing ${rows.checkFail.length}, drafts ${rows.draft.length}, gate-failing ${rows.gateFail.length}, missing ${rows.missing.length}`,
  );
  for (const [k, v] of Object.entries(rows)) if (v.length && v.length < 60) console.log(`  ${k}: ${v.join(' ')}`);
}
