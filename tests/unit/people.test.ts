// The person cards in content/people.json against the schema (schema.ts `People`), and who carries which honorific.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as v from 'valibot';
import { People, type Person } from '../../src/lib/content/schema.ts';
import { root } from './data.ts';

const raw = JSON.parse(readFileSync(path.join(root, 'content/people.json'), 'utf8')) as Person[];

describe('content/people.json', () => {
  it('is valid against the schema', () => {
    const r = v.safeParse(People, raw);
    expect(r.success ? [] : r.issues.map((i) => `${v.getDotPath(i)}: ${i.message}`)).toEqual([]);
  });

  it('refuses an honorific outside the list (a typo fails)', () => {
    const card = raw.find((c) => c.id === 'abu-hurayra')!;
    expect(v.safeParse(People, [{ ...card, honorific: 'رضي الله عنة' }]).success).toBe(false);
    expect(v.safeParse(People, [{ ...card, honorific: 'رحمه الله' }]).success).toBe(false);
    expect(v.safeParse(People, [{ ...card, honorific: 'رضي الله عنه' }]).success).toBe(true);
    const bare: Partial<Person> = { ...card };
    delete bare.honorific;
    expect(v.safeParse(People, [bare]).success).toBe(true);
  });

  it('gives every Companion «رضي الله عنه/عنها/عنهما», only the Quran cards «عليه/عليها السلام», only the Prophet «ﷺ»', () => {
    const wrong = raw.filter((c) => {
      const h = c.honorific;
      if (c.kind === 'companion') return !h || !h.startsWith('رضي الله ');
      if (c.kind === 'quran') return h !== undefined && !(h === 'عليه السلام' || h === 'عليها السلام' || (h === 'ﷺ' && c.id === 'muhammad'));
      return h !== undefined;
    });
    expect(wrong.map((c) => `${c.id} (${c.kind}): ${c.honorific ?? 'none'}`)).toEqual([]);
    expect(raw.find((c) => c.id === 'muhammad')?.honorific).toBe('ﷺ');
  });

  it('keeps the honorific out of the name, so the app does not write it twice', () => {
    const doubled = raw.filter((c) => /رضي الله|عليهما? السلام|عليها السلام|ﷺ|رحمه الله/.test(c.name));
    expect(doubled.map((c) => c.id)).toEqual([]);
  });
});
