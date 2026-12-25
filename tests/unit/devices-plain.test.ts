// The plain explanation of each rhetorical device (D75): present, every Quran token a real verse range, and the
// example verse really has a point the content labels with that device.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { devices } from '../../src/lib/content/devices.ts';
import { parseTokens } from '../../src/lib/content/tokens.ts';

const root = path.resolve(import.meta.dirname, '../..');
const words = (s: number, a: number): number => {
  const q = JSON.parse(readFileSync(path.join(root, `content/quran/surah-${s}.json`), 'utf8')) as {
    verses: { key: string; words: { end?: true }[] }[];
  };
  return q.verses.find((v) => v.key === `${s}:${a}`)!.words.filter((w) => !w.end).length;
};
const labelled = (s: number, a: number): string[] => {
  const d = JSON.parse(readFileSync(path.join(root, `content/verses/${s}/${a}.json`), 'utf8')) as { eloquence?: { device?: string[] }[] };
  return (d.eloquence ?? []).flatMap((e) => e.device ?? []);
};

describe('device plain explanations', () => {
  for (const d of devices)
    it(d.id, () => {
      expect(d.plain.length).toBeGreaterThan(40);
      const qs = parseTokens(d.plain).filter((t) => t.kind === 'quran');
      expect(qs.length).toBeGreaterThan(0);
      for (const t of qs) {
        if (t.kind !== 'quran') continue;
        const n = words(t.s, t.a);
        if (t.from !== undefined) expect(t.to ?? t.from).toBeLessThanOrEqual(n);
      }
      const home = qs.find((t) => t.kind === 'quran' && (t.s === 1 || t.s === 2));
      expect(home, 'an example from al-Fatiha or al-Baqara').toBeDefined();
      if (home?.kind === 'quran') expect(labelled(home.s, home.a)).toContain(d.id);
    });
});
