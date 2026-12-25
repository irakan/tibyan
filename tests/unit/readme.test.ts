// The README's progress (the line at the top and the two tables) states what this release explains: the surahs
// 1 to releasedSurahs, every verse of them. A new surah fails this test until the README says so too.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { releasedSurahs } from '../../src/lib/config.ts';
import { ar } from '../../src/lib/text/arabic.ts';
import { root } from './data.ts';

const readme = readFileSync(path.join(root, 'README.md'), 'utf8');
const meta = JSON.parse(readFileSync(path.join(root, 'content/quran/meta.json'), 'utf8')) as { surahs: { s: number; name: string; verses: number }[] };
const released = meta.surahs.filter((x) => x.s <= releasedSurahs);
const done = released.reduce((n, x) => n + x.verses, 0);
const total = meta.surahs.reduce((n, x) => n + x.verses, 0);
const en = (n: number) => n.toLocaleString('en-US');

describe('the README’s progress', () => {
  it('every verse of the released surahs is in content/', () => {
    for (const x of released) expect(readdirSync(path.join(root, 'content/verses', String(x.s))).length).toBe(x.verses);
  });

  it('the line at the top gives the verses explained, of all, in both languages', () => {
    expect(readme).toContain(`أي ${ar(done)} آية من ${ar(total)} آية.`);
    expect(readme).toContain(`Explained so far: ${releasedSurahs} of 114 surahs, ${en(done)} of ${en(total)} verses.`);
  });

  it('the tables list each released surah with its verses, and the rest as not yet explained', () => {
    for (const x of released) expect(readme).toContain(`| ${ar(x.s)}. ${x.name} | ${ar(x.verses)} | مشروحة كلها |`);
    expect(readme).toContain(`| من السورة ${ar(releasedSurahs + 1)} إلى السورة ١١٤ | ${ar(total - done)} | لم تُشرح بعد |`);
    expect(readme).toContain(`| Surahs ${releasedSurahs + 1} to 114 | ${en(total - done)} | not yet |`);
    expect(readme.match(/\| all explained \|/g)).toHaveLength(releasedSurahs);
  });
});
