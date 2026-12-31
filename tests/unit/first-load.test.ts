// What keeps every screen's first load under 60 KB of JavaScript (ADR 0021) that a source file can show. The bytes
// themselves are counted by the browser test (tests/e2e/first-load.spec.ts).
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const src = path.resolve(import.meta.dirname, '..', '..', 'src');
const svelteFiles = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.svelte'));

/** template features whose runtime goes into the code every screen loads, even when only one later screen uses
 *  them; each with what does its work instead (about 0.8 KB for the bindings, 1 KB for {#await}, gzip) */
const SHIPPED_TO_EVERY_SCREEN: { feature: string; use: RegExp; instead: string }[] = [
  { feature: '{#await}', use: /\{#await\b/, instead: 'src/lib/settled.svelte.ts' },
  { feature: 'bind:value, bind:checked, bind:group', use: /\bbind:(value|checked|group)\b/, instead: 'value={x} with oninput, checked={x} with onchange' },
  { feature: '<select value>', use: /<select\b[^>]*\svalue=/, instead: 'selected={…} on each <option>' },
];

describe('the first load', () => {
  it('reads every component', () => expect(svelteFiles.length).toBeGreaterThan(50));
  for (const f of SHIPPED_TO_EVERY_SCREEN)
    it(`has no ${f.feature}: ${f.instead} does its work`, () => {
      const using = svelteFiles.filter((file) => f.use.test(readFileSync(path.join(src, file), 'utf8')));
      expect(using).toEqual([]);
    });
});
