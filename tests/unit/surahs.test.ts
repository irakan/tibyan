import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { stepVerse, surahs, TOTAL_VERSES } from '../../src/lib/quran/surahs.ts';
import { root } from './data.ts';

describe('the bundled surah list', () => {
  const meta = JSON.parse(readFileSync(path.join(root, 'content/quran/meta.json'), 'utf8')) as {
    surahs: { s: number; name: string; type: string; verses: number; pages: [number, number]; basmala: boolean }[];
  };

  it('unpacks to exactly the fields of content/quran/meta.json', () => {
    expect(surahs).toEqual(meta.surahs.map(({ s, name, type, verses, pages, basmala }) => ({ s, name, type, verses, pages, basmala })));
    expect(TOTAL_VERSES).toBe(6236);
  });

  it('steps across surah boundaries', () => {
    expect(stepVerse(1, 7, 1)).toEqual({ s: 2, a: 1 });
    expect(stepVerse(2, 1, -1)).toEqual({ s: 1, a: 7 });
    expect(stepVerse(114, 6, 1)).toBeNull();
  });
});
