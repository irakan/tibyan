// D82 withdrew D71's full-text cites: no content file may carry one, and the gate refuses any cite flagged `full`.
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const contentDir = path.resolve(import.meta.dirname, '../../content');

async function jsonFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await jsonFiles(p)));
    else if (e.name.endsWith('.json')) out.push(p);
  }
  return out;
}

describe('full-text cites (D82)', () => {
  it('no verse or surah intro carries a cite flagged `full`', async () => {
    const files = [...(await jsonFiles(path.join(contentDir, 'verses'))), ...(await jsonFiles(path.join(contentDir, 'surahs')))];
    const flagged: string[] = [];
    for (const f of files) if (/"full"\s*:\s*true/.test(await readFile(f, 'utf8'))) flagged.push(path.relative(contentDir, f));
    expect(flagged).toEqual([]);
  });
});
