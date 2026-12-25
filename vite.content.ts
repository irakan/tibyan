// Serves the repo's content/ folder at /content/ in dev, and copies it into the build.
// There is one copy of the data (content/); nothing is duplicated into static/.
// With TIBYAN_FIXTURES=1, tests/fixtures/content/ is laid over content/ (fixtures win), for tests and demos.
// A build ships only finished verse and intro files (releasable): drafts still being written or checked stay out,
// so the app treats them as not written yet. The dev server serves everything. From the verse files it ships, the
// build also writes the browse index, /content/fihris/… (content/fihris.ts), with its lists (content/lists.ts: the
// calls, the prayers, the verses that seem to conflict…, from the verses, the introductions and the card files), the explanations' search files and
// each surah's mushaf words for search results, /content/search/… (search/explained.ts), and last the content-hash manifest of
// everything under /content/ and the page fonts (content/manifest.ts), with which installed apps refresh their copies.
// Before the index, it checks the Quran data it is about to ship, whole (quran/schema.ts): the build fails on a
// malformed, truncated or partial file rather than ship a missing verse or a wrong page.
// It also provides `virtual:tibyan/surahs`: the surah list from content/quran/meta.json, packed into one string
// (every screen needs it, so it ships in the first-load JavaScript; packed, it is a third of the JSON's size).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import * as v from 'valibot';
import type { Plugin, Connect } from 'vite';
import { buildFihris, fihrisFiles, type Words } from './src/lib/content/fihris.ts';
import { buildLists, listFiles, type QWord, type QuranData } from './src/lib/content/lists.ts';
import { dkWords, explainedFiles } from './src/lib/search/explained.ts';
import { buildManifest, groupUrl, MANIFEST } from './src/lib/content/manifest.ts';
import { Communities, People, Places, Stories, SurahIntro, VerseContent } from './src/lib/content/schema.ts';
import { checkQuran } from './src/lib/quran/schema.ts';
import { quotedText } from './src/lib/content/tokens.ts';

const SURAHS = 'virtual:tibyan/surahs';
type MetaSurah = { s: number; name: string; type: string; verses: number; pages: [number, number]; basmala: boolean };

/** "name|type index|verses|first page|last page|basmala" per surah, joined with ";" (decoded in quran/surahs.ts). */
function packSurahs(metaFile: string): string {
  const list = (JSON.parse(readFileSync(metaFile, 'utf8')) as { surahs: MetaSurah[] }).surahs;
  const types = [...new Set(list.map((x) => x.type))];
  const rows = list.map((x) => [x.name, types.indexOf(x.type), x.verses, x.pages[0], x.pages[1], x.basmala ? 1 : 0].join('|'));
  return `export default ${JSON.stringify({ types, rows: rows.join(';') })};`;
}

/**
 * Whether a file of content/ (path relative to it, with "/") goes into a build. Verse explanations
 * (verses/{s}/{a}.json) and surah introductions (surahs/{s}.json) go only when finished: status «ready» or
 * «originals», and valid against the schema. Every other file goes as it is.
 */
export function releasable(rel: string, read: () => unknown): boolean {
  const schema = /^verses\/\d+\/\d+\.json$/.test(rel) ? VerseContent : /^surahs\/\d+\.json$/.test(rel) ? SurahIntro : null;
  if (!schema) return true;
  let data: unknown;
  try {
    data = read();
  } catch {
    return false;
  }
  const parsed = v.safeParse(schema, data);
  return parsed.success && (parsed.output.status === 'ready' || parsed.output.status === 'originals');
}

/** The finished verse files under content folders (later folders win, as in the build), parsed. */
export function releasedVerses(...dirs: string[]): VerseContent[] {
  const files = new Map<string, string>();
  for (const dir of dirs) {
    const verses = path.join(dir, 'verses');
    if (!existsSync(verses)) continue;
    for (const s of readdirSync(verses)) for (const f of readdirSync(path.join(verses, s))) files.set(`verses/${s}/${f}`, path.join(verses, s, f));
  }
  const out: VerseContent[] = [];
  for (const [rel, file] of files) {
    const read = () => JSON.parse(readFileSync(file, 'utf8')) as unknown;
    if (releasable(rel, read)) out.push(v.parse(VerseContent, read()));
  }
  return out;
}

/** The Quran words of a token, from the surah data under a content folder (the index writes them into headings). */
export function quranWords(dir: string): Words {
  return quranData(dir).words;
}

/** The Quran data under a content folder as the lists read it (content/lists.ts): a verse's words, a token's words. */
export function quranData(dir: string): QuranData {
  const surahs = new Map<number, { verses: { words: QWord[] }[] }>();
  const surah = (s: number) => {
    if (!surahs.has(s)) surahs.set(s, JSON.parse(readFileSync(path.join(dir, 'quran', `surah-${s}.json`), 'utf8')));
    return surahs.get(s)!;
  };
  return {
    verse: (key) => {
      const [s, a] = key.split(':').map(Number) as [number, number];
      return surah(s).verses[a - 1]?.words ?? [];
    },
    words: (t) => quotedText(surah(t.s).verses[t.a - 1]?.words ?? [], t),
  };
}

/** The finished surah introductions under content folders (later folders win), parsed. */
export function releasedIntros(...dirs: string[]): SurahIntro[] {
  const files = new Map<string, string>();
  for (const dir of dirs) {
    const surahs = path.join(dir, 'surahs');
    if (existsSync(surahs)) for (const f of readdirSync(surahs)) files.set(f, path.join(surahs, f));
  }
  const out: SurahIntro[] = [];
  for (const [f, file] of files) {
    const read = () => JSON.parse(readFileSync(file, 'utf8')) as unknown;
    if (releasable(`surahs/${f}`, read)) out.push(v.parse(SurahIntro, read()));
  }
  return out;
}

/** The lists' files (content/lists.ts) for these verses, from the introductions and the card files under the content
 *  folders: stories, places, groups of people, people (later folders win; a card file not yet written gives no list). */
export function listsOf(verses: VerseContent[], dirs: string[], quran: QuranData): ReturnType<typeof listFiles> {
  const card = <T>(name: string, schema: v.GenericSchema<unknown, T>): T | undefined => {
    const file = dirs.map((d) => path.join(d, name)).findLast((f) => existsSync(f));
    return file ? v.parse(schema, JSON.parse(readFileSync(file, 'utf8'))) : undefined;
  };
  const cards = {
    stories: card('stories.json', Stories),
    places: card('places.json', Places),
    communities: card('communities.json', Communities),
    people: card('people.json', People),
  };
  const found = Object.fromEntries(Object.entries(cards).filter(([, x]) => x)) as Partial<typeof cards>;
  return listFiles(buildLists({ verses, intros: releasedIntros(...dirs), ...found }, quran), verses);
}

/** Writes /content/manifest.json and its group lists for the files under content/ (dest) and the page fonts. */
async function writeManifest(dest: string, qcf: string): Promise<void> {
  const files = new Map<string, Uint8Array<ArrayBuffer>>();
  // synchronous on purpose: thousands of files, read one at a time, never too many open at once
  const walk = (dir: string, url: string) => {
    for (const e of readdirSync(dir, { recursive: true, withFileTypes: true })) {
      if (!e.isFile()) continue;
      const full = path.join(e.parentPath, e.name);
      files.set(`${url}/${path.relative(dir, full).split(path.sep).join('/')}`, new Uint8Array(readFileSync(full)));
    }
  };
  walk(dest, '/content');
  if (existsSync(qcf)) walk(qcf, '/fonts/qcf');
  const { groups, lists } = await buildManifest(files);
  await mkdir(path.join(dest, 'manifest'), { recursive: true });
  await Promise.all([...lists].map(([g, list]) => writeFile(path.join(dest, groupUrl(g).replace('/content/', '')), JSON.stringify(list))));
  await writeFile(path.join(dest, MANIFEST.replace('/content/', '')), JSON.stringify({ groups }));
}

const TYPES: Record<string, string> = { '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };

export function content(opts: { root: string; fixtures: boolean }): Plugin {
  const roots = [...(opts.fixtures ? [path.join(opts.root, 'tests', 'fixtures', 'content')] : []), path.join(opts.root, 'content')];
  const resolve = (rel: string) => roots.map((r) => path.join(r, rel)).find((f) => existsSync(f) && statSync(f).isFile());

  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const rel = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname).replace(/^\/+/, '');
    if (rel.includes('..')) return next();
    const dk = /^search\/dk-(\d+)\.json$/.exec(rel);
    if (rel.startsWith('fihris/') || /^search\/ex[-.]/.test(rel) || dk) {
      const verses = () => releasedVerses(...roots.toReversed());
      const quran = quranData(path.join(opts.root, 'content'));
      const words = quran.words;
      const surah = dk && resolve(`quran/surah-${dk[1]}.json`);
      const data = dk
        ? surah && dkWords(JSON.parse(readFileSync(surah, 'utf8')))
        : rel.startsWith('fihris/')
          ? (fihrisFiles(buildFihris(verses(), words)).get(rel) ?? listsOf(verses(), roots.toReversed(), quran).get(rel))
          : explainedFiles(verses(), words).get(rel);
      res.statusCode = data ? 200 : 404;
      res.setHeader('content-type', TYPES['.json']!);
      res.setHeader('cache-control', 'no-cache');
      return res.end(data ? JSON.stringify(data) : undefined);
    }
    const file = resolve(rel);
    if (!file) {
      res.statusCode = 404;
      return res.end();
    }
    res.setHeader('content-type', TYPES[path.extname(rel)] ?? 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(readFileSync(file));
  };

  return {
    name: 'tibyan-content',
    configureServer(server) {
      server.middlewares.use('/content', middleware);
    },
    resolveId(id) {
      return id === SURAHS ? `\0${SURAHS}` : undefined;
    },
    load(id) {
      if (id !== `\0${SURAHS}`) return;
      const meta = path.join(opts.root, 'content', 'quran', 'meta.json');
      this.addWatchFile(meta);
      return packSurahs(meta);
    },
    async writeBundle(output) {
      if (this.environment.name !== 'client' || !output.dir) return;
      const dest = path.join(output.dir, 'content');
      await mkdir(dest, { recursive: true });
      const left: string[] = [];
      // content first, then the fixtures over it: in order, on purpose
      for (const root of roots.toReversed()) {
        if (!existsSync(root)) continue;
        const filter = (src: string) => {
          const rel = path.relative(root, src).split(path.sep).join('/');
          if (statSync(src).isDirectory() || releasable(rel, () => JSON.parse(readFileSync(src, 'utf8')))) return true;
          left.push(rel);
          return false;
        };
        // oxlint-disable-next-line no-await-in-loop
        await cp(root, dest, { recursive: true, filter });
      }
      const problems = checkQuran((rel) => {
        const f = path.join(dest, rel);
        return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined;
      });
      if (problems.length)
        throw new Error(
          `content: the Quran data is not sound (${problems.length === 1 ? 'one problem' : `${problems.length} problems`}):\n${problems.slice(0, 20).join('\n')}${problems.length > 20 ? '\n…' : ''}`,
        );
      const shipped = releasedVerses(dest);
      const quran = quranData(dest);
      const words = quran.words;
      const index = new Map<string, unknown>([
        ...fihrisFiles(buildFihris(shipped, words)),
        ...listsOf(shipped, [dest], quran),
        ...explainedFiles(shipped, words),
      ]);
      for (const f of readdirSync(path.join(dest, 'quran'))) {
        const m = /^surah-(\d+)\.json$/.exec(f);
        if (m) index.set(`search/dk-${m[1]}.json`, dkWords(JSON.parse(readFileSync(path.join(dest, 'quran', f), 'utf8'))));
      }
      await Promise.all(
        [...index].map(async ([rel, data]) => {
          await mkdir(path.dirname(path.join(dest, rel)), { recursive: true });
          await writeFile(path.join(dest, rel), JSON.stringify(data));
        }),
      );
      await writeManifest(dest, path.join(opts.root, 'static', 'fonts', 'qcf'));
      if (left.length)
        this.environment.logger.info(`content: ${left.length} unfinished files left out (${left.slice(0, 5).join(', ')}${left.length > 5 ? ', …' : ''})`);
    },
  };
}
