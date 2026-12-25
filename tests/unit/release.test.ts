// What a build ships of content/: finished verse and intro files only (vite.content.ts).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { releasable } from '../../vite.content.ts';
import { root } from './data.ts';

const json = (rel: string) => JSON.parse(readFileSync(path.join(root, rel), 'utf8')) as Record<string, unknown>;
// a verse file valid against the schema (generated test data) and an intro file from content/
const verse = json('tests/fixtures/content/verses/1/1.json');
const intro = json('content/surahs/1.json');
const never = () => {
  throw new Error('read');
};

describe('releasable', () => {
  it('ships finished verse files: ready or originals, valid against the schema', () => {
    expect(releasable('verses/1/1.json', () => verse)).toBe(true);
    expect(releasable('verses/1/1.json', () => ({ ...verse, status: 'originals' }))).toBe(true);
  });

  it('leaves out drafts: another status, no status, invalid against the schema, unreadable', () => {
    expect(releasable('verses/1/1.json', () => ({ ...verse, status: 'draft' }))).toBe(false);
    expect(releasable('verses/1/1.json', () => ({ ...verse, status: undefined }))).toBe(false);
    expect(releasable('verses/1/1.json', () => ({ ...verse, summary: 'not a list' }))).toBe(false);
    expect(releasable('verses/1/1.json', never)).toBe(false);
  });

  it('applies the same rule to surah introductions', () => {
    expect(releasable('surahs/1.json', () => intro)).toBe(true);
    expect(releasable('surahs/1.json', () => ({ ...intro, status: 'checking' }))).toBe(false);
    expect(releasable('surahs/1.json', () => ({ ...intro, points: undefined }))).toBe(false);
  });

  it('ships every other file as it is, without reading it', () => {
    for (const rel of [
      'quran/surah-2.json',
      'quran/meta.json',
      'sources/2/255.json',
      'sources/1/intro.json',
      'hardwords/2.json',
      'search/tanzil-simple-clean.txt',
    ]) {
      expect(releasable(rel, never)).toBe(true);
    }
  });
});
