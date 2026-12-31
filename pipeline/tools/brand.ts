// Write the wordmark files in brand/ from the app's own logo (src/lib/components/Logo.svelte), so the two never drift.
// The app draws the logo with CSS colours; these files carry the colours fixed, for use outside the app.
// Usage: node pipeline/tools/brand.ts
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../lib/paths.ts';

const logo = readFileSync(path.join(repoRoot, 'src/lib/components/Logo.svelte'), 'utf8');
const viewBox = /viewBox="([^"]+)"/.exec(logo)?.[1];
const letters = /<path\s+fill="currentColor"\s+d="([^"]+)"/.exec(logo)?.[1];
const dots = [...logo.matchAll(/<circle class="dot" ([^/]+)\/>/g)].map((m) => m[1]!.trim());
const strokes = [...logo.matchAll(/<rect class="stroke" ([^/]+)\/>/g)].map((m) => m[1]!.trim());
if (!viewBox || !letters || dots.length !== 2 || strokes.length !== 2) throw new Error('Logo.svelte no longer has the shape this tool reads');

// the colours of src/app.css: --ink and --red, light and dark
const themes = {
  wordmark: { ink: '#1e1e1e', red: '#c52719' },
  'wordmark-dark': { ink: '#d4d4d4', red: '#e26c5e' },
};
const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="تبيان">`;
for (const [name, c] of Object.entries(themes)) {
  const body = [`<path fill="${c.ink}" d="${letters}"/>`, ...dots.map((d) => `<circle fill="${c.red}" ${d}/>`)];
  writeFileSync(path.join(repoRoot, 'brand', `${name}.svg`), `${head}${body.join('')}</svg>\n`);
}
// one ink: al-Khalil's vowel strokes instead of the dots, so the vowels never read as letter dots (one-colour print and
// forced colours only: every other use has the red dots, D98)
const mono = [`<path fill="#1e1e1e" d="${letters}"/>`, ...strokes.map((r) => `<rect fill="#1e1e1e" ${r}/>`)];
writeFileSync(path.join(repoRoot, 'brand', 'wordmark-mono.svg'), `${head}${mono.join('')}</svg>\n`);
console.log('brand/wordmark.svg, brand/wordmark-dark.svg, brand/wordmark-mono.svg');
