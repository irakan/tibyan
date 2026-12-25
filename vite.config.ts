import adapter from '@sveltejs/adapter-static';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { content } from './vite.content.ts';
import { preloadDedupe } from './vite.preload.ts';

// TIBYAN_FIXTURES=1 builds with the test fixtures laid over content/, into build-test/ (end-to-end tests).
const fixtures = process.env.TIBYAN_FIXTURES === '1';

// The Content Security Policy, as a <meta> in every page (SvelteKit adds the hashes of its own inline scripts);
// static/_headers sends the same policy as a header, with frame-ancestors, which a <meta> cannot carry. The one
// inline script of src/app.html (theme and preloads before the first paint) is allowed by its hash.
const headScript = /<script>([\s\S]*?)<\/script>/.exec(readFileSync('src/app.html', 'utf8'))![1]!;
const headHash = `sha256-${createHash('sha256').update(headScript).digest('base64')}` as const;

const preload = preloadDedupe();

export default defineConfig({
  build: { modulePreload: { resolveDependencies: preload.resolveDependencies } },
  plugins: [
    preload.plugin,
    content({ root: import.meta.dirname, fixtures }),
    sveltekit({
      adapter: adapter({ pages: fixtures ? 'build-test' : 'build', assets: fixtures ? 'build-test' : 'build', fallback: '200.html' }),
      inlineStyleThreshold: 16_000,
      // absolute /_app/ URLs in every page, so a page served at another path (a host's fallback) still boots
      paths: { relative: false },
      // installed apps learn of a new version within the hour, or when they come back to the front (root layout)
      version: { pollInterval: 30 * 60_000 },
      csp: {
        mode: 'hash',
        directives: {
          'default-src': ['self'],
          'script-src': ['self', headHash],
          'style-src': ['self', 'unsafe-inline'],
          'img-src': ['self', 'data:'],
          'font-src': ['self'],
          'connect-src': ['self'],
          'media-src': ['https://download.quranicaudio.com'],
          'worker-src': ['self'],
          'manifest-src': ['self'],
          'object-src': ['none'],
          'base-uri': ['none'],
          'form-action': ['none'],
        },
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'pipeline/**/*.test.ts', 'tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
