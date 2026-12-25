// The hosting files (docs/hosting.md): the headers every host applies, the Cloudflare Workers script and its
// configuration, and the Netlify rules. Each host must answer as tests/serve.ts does: a page path gets the app (the reader shell for a
// reader URL) with a 200, a missing data file or asset a real 404, and every response the security headers.
/* oxlint-disable no-await-in-loop -- requests one after another, so a failure names its path */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import worker from '../../hosting/cloudflare/worker.js';
import { root } from './data.ts';
import { appName } from '../../src/lib/config.ts';

const read = (rel: string) => readFileSync(path.join(root, rel), 'utf8');

/** _headers: path pattern → headers, as Cloudflare and Netlify read it */
function headerRules(): { path: string; headers: [string, string][] }[] {
  const rules: { path: string; headers: [string, string][] }[] = [];
  for (const line of read('static/_headers').split('\n')) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) rules.push({ path: line.trim(), headers: [] });
    else rules.at(-1)!.headers.push([line.slice(0, line.indexOf(':')).trim(), line.slice(line.indexOf(':') + 1).trim()]);
  }
  return rules;
}
const matches = (pattern: string, p: string) => new RegExp(`^${pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`).test(p);

describe('_headers', () => {
  const rules = headerRules();
  const cacheControl = (p: string) =>
    rules.filter((r) => matches(r.path, p)).flatMap((r) => r.headers.filter(([k]) => k.toLowerCase() === 'cache-control').map(([, v]) => v));

  it('keeps hashed files for good, and has the service worker and manifest asked for again', () => {
    expect(cacheControl('/_app/immutable/chunks/x.js')).toEqual(['public, max-age=31536000, immutable']);
    expect(cacheControl('/service-worker.js')).toEqual(['no-cache']);
    expect(cacheControl('/manifest.webmanifest')).toEqual(['no-cache']);
    // Cloudflare joins the values of two matching rules with a comma: no path may get two
    for (const p of ['/', '/2/255', '/200.html', '/_app/version.json', '/content/quran/surah-1.json', '/fonts/qcf/p1.woff2'])
      expect(cacheControl(p).length).toBeLessThanOrEqual(1);
  });

  it('gives every path the security headers', () => {
    const all = rules.find((r) => r.path === '/*')!;
    expect(Object.fromEntries(all.headers)).toMatchObject({ 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' });
    expect(all.headers.find(([k]) => k === 'Content-Security-Policy')![1]).toContain("frame-ancestors 'none'");
  });
});

describe('Cloudflare Workers', () => {
  const files: Record<string, string> = {
    '/200': 'the reader shell',
    '/404': 'the not-found page',
    '/method': 'the method page',
    '/content/quran/surah-1.json': '{}',
  };
  // what the asset binding answers with no not_found_handling set (wrangler.jsonc): the file, or a 404 with no body
  const env = {
    ASSETS: {
      fetch: async (r: Request | URL) => {
        const p = new URL(r instanceof URL ? r : r.url).pathname;
        return p in files ? new Response(files[p], { headers: { 'content-type': 'text/html', etag: '"x"' } }) : new Response(null, { status: 404 });
      },
    },
  };
  const get = (p: string, method = 'GET') => worker.fetch(new Request(`https://tibyan.example${p}`, { method }), env);
  const security = Object.fromEntries(
    headerRules()
      .find((r) => r.path === '/*')!
      .headers.map(([k, v]) => [k.toLowerCase(), v]),
  );

  it('answers a reader URL with the shell and a 200', async () => {
    for (const p of ['/2', '/2/255', '/2/intro', '/114/6/']) {
      const res = await get(p);
      expect(res.status, p).toBe(200);
      expect(await res.text()).toBe('the reader shell');
    }
    const head = await get('/2/255', 'HEAD');
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });

  it('passes files through, and answers a missing data file or asset with 404.html and a 404', async () => {
    expect(await (await get('/method')).text()).toBe('the method page');
    for (const p of [
      '/content/verses/2/999.json',
      '/content/quran/surah-115.json',
      '/_app/immutable/chunks/gone.js',
      '/fonts/x.woff2',
      '/icons/x.png',
      '/x.png',
    ]) {
      const res = await get(p);
      expect(res.status, p).toBe(404);
      expect(await res.text(), p).toBe('the not-found page');
    }
  });

  it('sets the headers of _headers itself, since Cloudflare does not apply them to its responses', async () => {
    for (const p of ['/2/255', '/method', '/content/verses/2/999.json']) {
      const res = await get(p);
      for (const [k, v] of Object.entries(security)) expect(res.headers.get(k), `${p} ${k}`).toBe(v);
    }
    expect((await get('/2/255')).headers.get('content-type')).toBe('text/html');
  });

  it('is configured to serve build/ and run this script for a path with no file', () => {
    // comments and trailing commas allowed, as wrangler reads it
    const config = JSON.parse(
      read('wrangler.jsonc')
        .replace(/^\s*\/\/.*$/gm, '')
        .replace(/,(\s*[}\]])/g, '$1'),
    ) as {
      main: string;
      assets: { directory: string; binding: string; not_found_handling?: string; run_worker_first?: unknown };
    };
    expect(config.main).toBe('hosting/cloudflare/worker.js');
    expect(config.assets).toMatchObject({ directory: './build', binding: 'ASSETS' });
    // with Cloudflare's own 404 setting, a page visit that matches no file never reaches the script
    expect(config.assets.not_found_handling).toBeUndefined();
    // with run_worker_first, files would run the script too, and lose the headers of _headers
    expect(config.assets.run_worker_first).toBeUndefined();
  });

  it('keeps the script out of the published files', () => {
    expect(existsSync(path.join(root, 'static', '_worker.js'))).toBe(false);
  });

  it('has no _redirects file, whose rules Cloudflare runs before its files', () => {
    expect(existsSync(path.join(root, 'static', '_redirects'))).toBe(false);
  });
});

describe('Netlify', () => {
  const rules = [...read('netlify.toml').matchAll(/\[\[redirects\]\]\s+from = "([^"]+)"\s+to = "([^"]+)"\s+status = (\d+)/g)].map((m) => ({
    from: m[1]!,
    to: m[2]!,
    status: Number(m[3]),
  }));

  it('makes a missing data file or asset a 404 before the catch-all sends any other path to the reader shell', () => {
    const all = rules.findIndex((r) => r.from === '/*');
    expect(rules[all]).toEqual({ from: '/*', to: '/200.html', status: 200 });
    expect(all).toBe(rules.length - 1);
    for (const dir of ['/content/*', '/_app/*', '/fonts/*', '/icons/*'])
      expect(rules.slice(0, all)).toContainEqual({ from: dir, to: '/404.html', status: 404 });
  });

  it('builds the app into the folder it publishes', () => {
    expect(read('netlify.toml')).toMatch(/command = "pnpm build"\s+publish = "build"/);
    expect(read('vite.config.ts')).toContain("pages: fixtures ? 'build-test' : 'build'");
  });
});

describe('a VPS with nginx', () => {
  const conf = read('hosting/nginx/tibyan.conf');
  const snippet = read('hosting/nginx/tibyan-headers.conf');

  it('sends the security headers of _headers, with the same values, on every response', () => {
    const all = headerRules().find((r) => r.path === '/*')!;
    const sent = [...snippet.matchAll(/^add_header (\S+) "(.*)" always;$/gm)].map((m) => [m[1], m[2]]);
    expect(sent).toEqual(all.headers);
    // in the server, and in every location that sets a header of its own (nginx drops the server's there)
    const locations = conf.split(/\n\s*location /).slice(1);
    for (const l of locations.filter((x) => x.includes('add_header'))) expect(l).toContain('include snippets/tibyan-headers.conf;');
    expect(conf.split(/\n\s*location /)[0]).toContain('include snippets/tibyan-headers.conf;');
  });

  it('answers as tests/serve.ts does: the shell for a page, a real 404 for a missing file', () => {
    expect(conf).toContain('error_page 404 /404.html;');
    expect(conf).toContain('location ~ ^/(content|_app|icons)/ {');
    expect(conf).toContain('location ^~ /fonts/ {');
    expect(conf).toContain('try_files $uri $uri.html $uri/index.html @reader;');
    expect(conf).toContain('rewrite ^ /200.html break;');
    // the immutable rule must win over the data-and-assets one
    expect(conf).toContain('location ^~ /_app/immutable/ {');
  });

  it('caches as _headers says', () => {
    for (const r of headerRules().filter((x) => x.path !== '/*')) {
      const cache = r.headers.find(([k]) => k === 'Cache-Control')![1];
      const at = conf.indexOf(r.path.replace(/\*$/, ''));
      expect(at, r.path).toBeGreaterThan(-1);
      expect(conf.slice(at, conf.indexOf('}', at)), r.path).toContain(`add_header Cache-Control "${cache}";`);
    }
  });
});

describe('the static 404 page', () => {
  // a static file the build copies as it is, so the app's name is written there by hand: this keeps it the one in
  // config.ts (D20), and its words the not-found page's (+error.svelte)
  const html = readFileSync(path.join(import.meta.dirname, '..', '..', 'static', '404.html'), 'utf8');
  it('names the app as config.ts does, and says what the app’s own not-found page says', () => {
    expect(html).toContain(`<title>هذه الصفحة غير موجودة · ${appName}</title>`);
    expect(html).toContain('<h1>هذه الصفحة غير موجودة</h1>');
    expect(html).toContain('<p>قد يكون الرابط ناقصًا.</p>');
    expect(html).toContain('<a href="/">الرئيسية</a>');
  });
});
