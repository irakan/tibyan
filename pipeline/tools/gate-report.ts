// Run the gate's content rules over every ready verse (and ready surah introduction) and list the hits,
// grouped by rule, for a fix pass. Exact-quote and schema errors are listed too, under "other". The card rules
// (pipeline/check/cards.ts: person cards, stories, groups, places) follow in their own section.
// Usage: node pipeline/tools/gate-report.ts [out.md] [surah …]   (default: $TIBYAN_WORK/gate-report.md, surahs 1 2)
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { contentDir, workDir } from '../lib/paths.ts';
import { checkVerse } from '../check/verse.ts';
import { levelOf, RULES, type RuleId } from '../check/rules.ts';
import { CARD_RULES, cardIssues } from '../check/cards.ts';

const args = process.argv.slice(2);
const out = args[0]?.endsWith('.md') ? args.shift()! : path.join(workDir, 'gate-report.md');
const surahs = args.length ? args.map(Number) : [1, 2];

const keys: string[] = [];
for (const s of surahs) {
  const files = (await readdir(path.join(contentDir, 'verses', String(s)))).filter((f) => f.endsWith('.json'));
  const ready: number[] = [];
  for (const f of files) {
    const c = JSON.parse(await readFile(path.join(contentDir, 'verses', String(s), f), 'utf8')) as { status: string };
    if (c.status === 'ready') ready.push(Number(f.replace('.json', '')));
  }
  keys.push(...ready.sort((x, y) => x - y).map((a) => `${s}:${a}`));
  try {
    const intro = JSON.parse(await readFile(path.join(contentDir, 'surahs', `${s}.json`), 'utf8')) as { status: string };
    if (intro.status === 'ready') keys.push(`${s}:intro`);
  } catch {
    /* no introduction yet */
  }
}

type Row = { key: string; where: string; message: string; text: string; level: string };
const byRule = new Map<RuleId | 'other', Row[]>();
const verses = new Map<RuleId | 'other', Set<string>>();
for (const key of keys) {
  const r = await checkVerse(key);
  const push = (rule: RuleId | 'other', row: Row) => {
    byRule.set(rule, [...(byRule.get(rule) ?? []), row]);
    verses.set(rule, (verses.get(rule) ?? new Set()).add(key));
  };
  for (const i of r.issues) push(i.rule, { key, where: i.where, message: i.message, text: i.text, level: i.level });
  const ruleErrors = new Set(r.issues.map((i) => i.where));
  for (const e of r.errors)
    if (!/\[[a-z-]+\]/.test(e)) {
      const [where, ...rest] = e.split(': ');
      if (!ruleErrors.has(where!)) push('other', { key, where: where!, message: rest.join(': '), text: '', level: 'error' });
    }
}

const esc = (s: string) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');
const lines: string[] = [
  `# Gate report: content rules over the ready content`,
  '',
  `Generated ${new Date().toISOString().slice(0, 16)}Z by \`pipeline/tools/gate-report.ts\` over ${keys.length} ready files (${keys.filter((k) => k.endsWith(':intro')).length} introductions). No content was edited.`,
  '',
  '| Rule | Level | Hits | Verses |',
  '|---|---|---|---|',
];
for (const rule of [...RULES, 'other' as const]) {
  const rows = byRule.get(rule) ?? [];
  lines.push(`| ${rule} | ${rows[0]?.level ?? (rule === 'other' ? 'error' : levelOf(rule))} | ${rows.length} | ${verses.get(rule)?.size ?? 0} |`);
}
for (const rule of [...RULES, 'other' as const]) {
  const rows = byRule.get(rule) ?? [];
  if (!rows.length) continue;
  // one rule can fail in several ways (a framed quote vs a paraphrase; the segment vs the full text): number them
  const template = (m: string) => m.replace(/«[^»]*»/g, '«…»');
  const kinds = [...new Set(rows.map((r) => template(r.message)))];
  lines.push('', `## ${rule} (${rows.length})`, '');
  if (kinds.length === 1) lines.push(kinds[0]!, '', '| Verse | Path | Text |', '|---|---|---|');
  else {
    for (const [k, m] of kinds.entries()) lines.push(`${k + 1}. ${m} (${rows.filter((r) => template(r.message) === m).length})`);
    lines.push('', '| Verse | Path | Kind | Text |', '|---|---|---|---|');
  }
  for (const r of rows)
    lines.push(`| ${r.key} | \`${r.where}\` |${kinds.length > 1 ? ` ${kinds.indexOf(template(r.message)) + 1} |` : ''} ${esc(r.text || r.message)} |`);
}
// the card files
const cards = await cardIssues();
lines.push('', '## Cards', '', '| Rule | Hits |', '|---|---|');
for (const rule of CARD_RULES) lines.push(`| ${rule} | ${cards.filter((i) => i.rule === rule).length} |`);
for (const rule of CARD_RULES) {
  const rows = cards.filter((i) => i.rule === rule);
  if (!rows.length) continue;
  lines.push('', `### ${rule} (${rows.length}, ${rows[0]!.level})`, '', '| Where | Message | Text |', '|---|---|---|');
  for (const r of rows) lines.push(`| \`${r.where}\` | ${esc(r.message)} | ${esc(r.text)} |`);
}
await mkdir(path.dirname(out), { recursive: true });
await writeFile(out, lines.join('\n') + '\n');
console.log(lines.slice(0, 8 + RULES.length).join('\n'));
console.log(`→ ${out}`);
