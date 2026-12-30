import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { HONORIFIC_LIGATURES, isHonorific } from '../../pipeline/build/honorifics.ts';

const root = path.resolve(import.meta.dirname, '../..');

/** Every file the app shows a book's words from: content/ (its JSON) and the cards written in code. */
function shownFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true }))
      if (e.isDirectory()) walk(path.join(dir, e.name));
      else if (e.name.endsWith('.json')) out.push(path.join(dir, e.name));
  };
  walk(path.join(root, 'content'));
  return [...out, ...['explainers.ts', 'devices.ts'].map((f) => path.join(root, 'src/lib/content', f))];
}

describe('the quote font (static/fonts/naskh.woff2)', () => {
  it('keeps every honorific ligature the content holds (pipeline/build/honorifics.ts), so none shows as an empty box', () => {
    const found = new Set<number>();
    for (const f of shownFiles()) for (const ch of readFileSync(f, 'utf8')) if (isHonorific(ch.codePointAt(0)!)) found.add(ch.codePointAt(0)!);
    const missing = [...found].filter((cp) => !HONORIFIC_LIGATURES.includes(cp)).map((cp) => `U+${cp.toString(16).toUpperCase()}`);
    expect(missing, 'add these to honorifics.ts, then run: node pipeline/build/assets.ts naskh').toEqual([]);
  });
});
