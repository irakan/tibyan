import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkRules } from '../../pipeline/check/rules.ts';
import type { RulesContent } from '../../pipeline/check/rules.ts';
import { withoutNameMarks } from '../../src/lib/content/tokens.ts';

// The gate's rule for `compares` (D92, D99 audit): the similar-wording list reads it alone, so each verse it lists must
// be one the wording point itself quotes, and never the point's own verse. 2:7 e1 compares al-Jathiya, 45:23.
const read = (rel: string) => JSON.parse(readFileSync(new URL(`../../content/${rel}`, import.meta.url), 'utf8'));
const segs = new Map<string, string>(read('sources/2/7.json').segments.map((s: { id: string; text: string }) => [s.id, s.text]));
const verse = () => withoutNameMarks(read('verses/2/7.json')) as RulesContent & { eloquence: { compares?: string[] }[]; points: { compares?: string[] }[] };
const issues = async (c: RulesContent) =>
  (await checkRules(c, { segText: (id) => segs.get(id) ?? null })).filter((i) => i.rule === 'compares-mark').map((i) => `${i.where}: ${i.message}`);

describe('compares-mark', () => {
  it('passes the verses the point quotes', async () => {
    const c = verse();
    expect(c.eloquence[1]!.compares).toEqual(['45:23']);
    expect(await issues(c)).toEqual([]);
  });
  it('refuses a verse the point does not quote, and the point’s own verse', async () => {
    const c = verse();
    c.eloquence[1]!.compares = ['45:23', '3:7', '2:7'];
    expect(await issues(c)).toEqual([
      'eloquence[1].compares: 3:7 is not quoted in the point',
      'eloquence[1].compares: a point compares its verse with other verses, never with itself',
    ]);
  });
  it('refuses `compares` off a wording point', async () => {
    const c = verse();
    c.points[0]!.compares = ['2:6'];
    expect((await issues(c))[0]).toMatch(/^points\[0\]\.compares: `compares` is for a wording point/);
  });
});
