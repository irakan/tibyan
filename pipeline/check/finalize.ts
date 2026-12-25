// The final gate for a verse or a surah introduction (D34, D36). Combines:
//   - the script checks (schema, exact quotes, Quran tokens): pipeline/check/verse.ts;
//   - the checker model's verdict: $TIBYAN_WORK/checks/{s}/{a|intro}.json (backing, completeness, attributes).
// It writes meta.checks into the content file. For verses it also fills hardWords from
// content/hardwords/{s}.json (script-matched, never AI-written).
// All pass → status "ready". Otherwise the AI text is moved to $TIBYAN_WORK/rejected/ and the file is
// published as "originals" (the scholars' texts only), so nothing unchecked reaches the reader.
// Usage: node pipeline/check/finalize.ts 2:1 2:2 2:intro …   |   --surah 2 (all verses + intro)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { contentDir, workDir } from '../lib/paths.ts';
import { verseCounts } from '../lib/quran-meta.ts';
import { checkVerse } from './verse.ts';
import type { HardWord } from '../../src/lib/content/schema.ts';

type Verdict = {
  checker?: string;
  backing?: { pass: boolean; failures?: { where: string; reason: string }[] };
  completeness?: { pass: boolean; missing?: { book: string; what: string }[] };
  attributes?: { applies: boolean; pass: boolean; issues?: string[] };
};
type Check = { pass: boolean; notes?: string[] };
type Draft = { status: string; meta: { writer?: string; checker?: string; attempts?: number; checks: unknown }; hardWords?: HardWord[] } & Record<
  string,
  unknown
>;

const readJson = async <T>(f: string): Promise<T | null> => {
  try {
    return JSON.parse(await readFile(f, 'utf8')) as T;
  } catch {
    return null;
  }
};
const write = async (f: string, data: unknown) => {
  await mkdir(path.dirname(f), { recursive: true });
  await writeFile(f, JSON.stringify(data, null, 1) + '\n');
};

function checksFrom(script: { pass: boolean; errors: string[] }, verdict: Verdict) {
  const schemaErrors = script.errors.filter((e) => e.startsWith('schema') || e.startsWith('cannot read'));
  const quoteErrors = script.errors.filter((e) => !schemaErrors.includes(e));
  const res = (pass: boolean, notes: string[] | undefined): Check => (pass ? { pass } : { pass, notes: notes ?? [] });
  const checks: Record<string, Check> = {
    schema: res(schemaErrors.length === 0, schemaErrors),
    exactQuote: res(quoteErrors.length === 0, quoteErrors),
    backing: res(verdict.backing?.pass === true, verdict.backing ? verdict.backing.failures?.map((f) => `${f.where}: ${f.reason}`) : ['not checked']),
    completeness: res(
      verdict.completeness?.pass === true,
      verdict.completeness ? verdict.completeness.missing?.map((m) => `${m.book}: ${m.what}`) : ['not checked'],
    ),
  };
  if (verdict.attributes?.applies) checks.attributes = res(verdict.attributes.pass, verdict.attributes.issues);
  const allPass = Object.values(checks).every((c) => c.pass);
  return {
    checks,
    allPass,
    failed: Object.entries(checks)
      .filter(([, c]) => !c.pass)
      .map(([k]) => k),
  };
}

function metaStub(prev: Draft | null, why: string[]) {
  const fail = { pass: false, notes: why };
  return {
    generatedAt: new Date().toISOString(),
    writer: prev?.meta.writer ?? 'none',
    checker: prev?.meta.checker ?? 'none',
    attempts: prev?.meta.attempts ?? 0,
    checks: { schema: fail, exactQuote: fail, backing: fail, completeness: fail },
  };
}

const hardCache = new Map<number, Record<string, HardWord[]>>();
async function hardWords(s: number, key: string): Promise<HardWord[]> {
  if (!hardCache.has(s)) hardCache.set(s, (await readJson<Record<string, HardWord[]>>(path.join(contentDir, 'hardwords', `${s}.json`))) ?? {});
  return hardCache.get(s)![key] ?? [];
}

/** finalize one unit; returns true when it is published as ready */
async function finalize(key: string): Promise<boolean> {
  const [sStr, aStr] = key.split(':') as [string, string];
  const s = Number(sStr);
  const intro = aStr === 'intro';
  const file = intro ? path.join(contentDir, 'surahs', `${s}.json`) : path.join(contentDir, 'verses', sStr, `${aStr}.json`);
  const draft = await readJson<Draft>(file);
  const hw = intro ? [] : await hardWords(s, key);
  const originals = (why: string[]) =>
    intro
      ? { surah: s, status: 'originals', points: [], meta: metaStub(draft, why) }
      : {
          key,
          status: 'originals',
          summary: [],
          points: [],
          lessons: [],
          eloquence: [],
          connections: { verses: [] },
          terms: [],
          hardWords: hw,
          meta: metaStub(draft, why),
        };

  if (!draft || draft.status === 'originals') {
    await write(file, originals(draft ? ['kept as originals'] : ['not written']));
    console.log(`${key}\toriginals\t${draft ? 'kept' : 'no draft'}`);
    return false;
  }
  if (!intro) {
    draft.hardWords = hw;
    await write(file, draft);
  }
  const verdict = (await readJson<Verdict>(path.join(workDir, 'checks', sStr, `${aStr}.json`))) ?? {};
  const { checks, allPass, failed } = checksFrom(await checkVerse(key), verdict);
  if (allPass) {
    draft.status = 'ready';
    draft.meta.checks = checks;
    if (verdict.checker) draft.meta.checker = verdict.checker;
    await write(file, draft);
    console.log(`${key}\tready`);
    return true;
  }
  await write(path.join(workDir, 'rejected', sStr, `${aStr}.json`), { draft, checks });
  await write(file, originals(failed));
  console.log(`${key}\toriginals\tfailed: ${failed.join(', ')}`);
  return false;
}

const args = process.argv.slice(2);
const keys = args[0] === '--surah' ? [`${args[1]}:intro`, ...Array.from({ length: verseCounts[Number(args[1]) - 1]! }, (_, i) => `${args[1]}:${i + 1}`)] : args;
let ready = 0;
for (const key of keys) if (await finalize(key)) ready++;
console.log(`ready ${ready}, originals ${keys.length - ready}`);
