// The knowledge layer's card files (D85): the person cards
// (content/people.json) and, as their authoring packages land, the stories, groups and places (content/stories.json,
// communities.json, places.json; none yet). Each rule the spec makes an error starts as a warning until its switch in
// rules.ts LAYER_ERRORS is turned on:
//   card-yasir       a person card whose source cites `ibn-kathir:` without naming «اليسير في اختصار تفسير ابن كثير» (D82)
//   card-unnamed     a person card with `identifies` that does not say the Quran did not name him («لم يسمِّ»; K5)
//   card-source      a person card that shows the reader no source (every part of its `source` is a repo file), unless
//                    it is an author's card made from the library's record of his book; and never one that speaks of
//                    creed: a word on anyone's creed rests on a book the reader can check (ADR 0006)
//   card-cites       a story intro, group or place sentence, or a glossary definition, whose cite does not quote its
//                    segment exactly (K8, D92)
//   holder-card      a view's holder or preferredBy name that opens no card, a person's or a glossary group's (D92)
//   card-marks       a name mark in a card (glossary, group, place, story, person) that names no card, is left open,
//                    or names one of the five tafsir authors, who are never marked (D92)
//   story-file       a story whose range runs outside the finished verses, names a person with no card, or whose title
//                    or intro breaks a verse rule (isr-phrase and the rest of rules.ts)
//   place-file       a place named at a verse that is not finished or at words outside it, or disputed at a point that
//                    does not exist (not in the spec's table: the place card's own structure, as story-file is the story's)
//   place-dispute    a place named at a verse whose point holds two or more views on where it is, with no `disputed`
//                    (warning)
//   community-scope  a group card sentence that speaks of today («اليوم», «في زماننا», «الآن»; warning)
//   card-quran       Quran words typed by hand in a card's own text (a person card, its source outside the books' «…»,
//                    a group, place or story sentence, a glossary definition), or a token pointing to no such words: the
//                    app draws the Quran from the mushaf data, never from text anyone typed (D37, the method page)
//   card-named       a person's or a group's `named` row at a verse that is not finished, or at words outside it; or
//                    on a person the Quran does not name (any kind but quran) (D92)
//   named-unlisted   a finished verse whose own words hold a person's (kinds quran, story) or a group's alias that the
//                    card's `named` does not list (warning: an early warning only, named.ts; the lists read `named`)
// Usage: node pipeline/check/cards.ts  → prints each issue; exit 1 if any is an error.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import * as v from 'valibot';
import { contentDir } from '../lib/paths.ts';
import { checkRules, fiveAuthorIds, fold, LAYER_ERRORS, levelOf, type LayerRule, type RulesContext } from './rules.ts';
import { namedIn } from './named.ts';
import { quoteError } from './verse.ts';
import { holderLookup } from '../../src/lib/content/holders.ts';
import {
  Communities,
  Glossary,
  People,
  Places,
  Stories,
  type Community,
  type GlossaryTerm,
  type Person,
  type Place,
  type Sentence,
  type Story,
  type VerseContent,
} from '../../src/lib/content/schema.ts';
import type { QWord } from '../../src/lib/content/lists.ts';
import { spanFree, type Spanned } from '../../src/lib/content/takhrij-text.ts';
import { nameMarkErrors, withoutNameMarks } from '../../src/lib/content/tokens.ts';

export type CardRule =
  | 'card-yasir'
  | 'card-unnamed'
  | 'card-source'
  | 'card-cites'
  | 'holder-card'
  | 'card-marks'
  | 'story-file'
  | 'place-file'
  | 'place-dispute'
  | 'community-scope'
  | 'card-named'
  | 'named-unlisted'
  | 'card-quran';
export const CARD_RULES: CardRule[] = [
  'card-yasir',
  'card-unnamed',
  'card-source',
  'card-cites',
  'holder-card',
  'card-marks',
  'story-file',
  'place-file',
  'place-dispute',
  'community-scope',
  'card-named',
  'named-unlisted',
  'card-quran',
];
const WARN_ONLY = new Set<CardRule>(['place-dispute', 'community-scope', 'named-unlisted']);
export type CardIssue = { rule: CardRule; level: 'error' | 'warning'; where: string; message: string; text: string };

export type CardsInput = {
  people: Person[];
  stories?: Story[];
  communities?: Community[];
  places?: Place[];
  /** the glossary (content/glossary.json, D92): every definition's cites are checked like a card's */
  glossary?: GlossaryTerm[];
  /** the finished verses, by key */
  verses: Map<string, Pick<VerseContent, 'key' | 'points' | 'lessons' | 'eloquence'>>;
};
export type CardsContext = {
  /** a segment by id, or null when there is none */
  segment: (id: string) => Promise<Spanned | null> | Spanned | null;
  /** a verse's word count, or null when the verse is unknown */
  verseWords: (key: string) => Promise<number | null> | number | null;
  /** what the verse rules need, for a story's intro (rules.ts) */
  rules: RulesContext;
  /** a verse's Quran words (content/quran), for named-unlisted; skipped without it */
  quran?: (key: string) => Promise<readonly QWord[] | null> | readonly QWord[] | null;
};

const YASIR = 'اليسير في اختصار تفسير ابن كثير';
/** the parts of a card's source a reader sees: the repo's own files are left out (ExSheet sourceOf) */
const shown = (source: string) => source.split('؛').filter((x) => x.trim() && !x.includes('src/'));
/** A card's own words, without the books' words it quotes in «…» (a book may print a verse as ﴿…﴾). */
const ownWords = (text: string) => text.replace(/«[^«»]*»/g, '');
const QURAN_TOKEN = /⟦(\d+):(\d+)(?::(\d+)(?:-(\d+))?)?⟧/g;
/**
 * Does a card speak of someone's creed or school (D92: the glossary's creed entries, not a list of word stems)? Its text,
 * folded, marks an entry whose `creed` is set (⟦t:id⟧), or carries one's label as a word, with a clitic and «ال» or none
 * before it and any ending after it («المعتزلي», «ببدعة», «اهل السنة»); a label of several words counts by its words
 * before «و» («أهل السنة» of «أهل السنة والجماعة»). Besides the glossary, two words: «العقيدة», the word for creed itself,
 * and the Maturidis, who have no entry yet. «أبو موسى الأشعري» is a name, not a school: the sect's label is «الأشاعرة».
 */
const LETTER = '[\\u0621-\\u064a]';
const creedCache = new WeakMap<GlossaryTerm[], (card: string) => boolean>();
function speaksOfCreed(glossary: GlossaryTerm[] = []): (card: string) => boolean {
  let test = creedCache.get(glossary);
  if (test) return test;
  const entries = glossary.filter((t) => t.creed);
  const ids = new Set(entries.map((t) => t.id));
  const cores = entries.map((t) => {
    const words = fold(t.label).split(' ');
    const cut = words.findIndex((w, i) => i > 0 && w.startsWith('و'));
    return (cut > 0 ? words.slice(0, cut) : words).join(' ').replace(/^ال/, '').replace(/ه$/, '');
  });
  const rx = new RegExp(
    `(?<!${LETTER})(?:[وفبلك]|وب|ول|فب|فل|وك)?(?:ال|لل)?(?:${[...cores, 'عقيد', 'ماتريدي'].map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
  );
  test = (card) => [...card.matchAll(/⟦t:([a-z0-9-]+)⟧/g)].some((m) => ids.has(m[1]!)) || rx.test(fold(card));
  creedCache.set(glossary, test);
  return test;
}
const TODAY = /(?:^|[^\u0621-\u064a])(?:[وف]?اليوم|في زماننا|[وف]?الان)(?![\u0621-\u064a])/;
const order = (key: string) => key.split(':').map(Number) as [number, number];
const own = (text: string) =>
  fold(text.replace(/⟦t:[a-z0-9-]+⟧|⟦\/t⟧/g, ''))
    .replace(/«[^»]*»/g, ' ')
    .replace(/⟦[^⟧]*⟧/g, ' ');
const clip = (s: string, n = 160) => (s.length > n ? s.slice(0, n) + '…' : s);
const pointOf = (c: Pick<VerseContent, 'points' | 'lessons' | 'eloquence'>, ref: string) => {
  const m = /^([ple])(\d+)$/.exec(ref);
  if (!m) return undefined;
  return ({ p: c.points, l: c.lessons, e: c.eloquence } as const)[m[1] as 'p' | 'l' | 'e'][Number(m[2])];
};

/** Every card rule over the card files (pure, given its lookups). */
export async function checkCards(input: CardsInput, ctx: CardsContext): Promise<CardIssue[]> {
  const out: CardIssue[] = [];
  const add = (rule: CardRule, where: string, message: string, text: string, warn = false) =>
    out.push({ rule, level: warn || WARN_ONLY.has(rule) ? 'warning' : levelOf(rule as LayerRule), where, message, text: clip(text) });
  const cited = async (where: string, sentences: Sentence[]) => {
    for (const [j, s] of sentences.entries())
      for (const [k, cite] of s.cites.entries()) {
        const seg = await ctx.segment(cite.seg);
        const wrong = seg ? quoteError(seg, cite.seg, cite.quote) : `unknown segment ${cite.seg}`;
        if (wrong) add('card-cites', `${where}[${j}].cites[${k}]`, wrong, s.text);
      }
  };

  // the person cards (§4.6, F11)
  const creed = speaksOfCreed(input.glossary);
  input.people.forEach((p) => {
    if (p.source.includes('ibn-kathir:') && !p.source.includes(YASIR))
      add('card-yasir', `people:${p.id}.source`, `cites ibn-kathir: as «ابن كثير»: name the book it quotes, «${YASIR}» (D82)`, p.source);
    if (!shown(p.source).length && (p.kind !== 'author' || creed(p.card)))
      add(
        'card-source',
        `people:${p.id}.source`,
        creed(p.card)
          ? 'speaks of creed with no source a reader can check: quote a named scholar with book and page, or say only what is proven'
          : 'shows the reader no source: name the book and page it comes from',
        p.source,
      );
    if (p.identifies?.length && !fold(p.card).includes('لم يسم'))
      add(
        'card-unnamed',
        `people:${p.id}.card`,
        'names someone the Quran left unnamed: say so («والقرآن لم يسمِّ ذلك الرجل») and whose identification it is',
        p.card,
      );
  });
  // card-quran: every card text the reader sees, its own words only; a token must point to real words
  const quranIn = async (where: string, text: string) => {
    if (/[﴿﴾]/.test(ownWords(text)))
      add('card-quran', where, 'Quran words typed by hand: write them as ⟦s:a:w-w⟧, so the app draws them from the mushaf data (D37)', text);
    for (const m of text.matchAll(QURAN_TOKEN)) {
      const n = await ctx.verseWords(`${m[1]}:${m[2]}`);
      const from = m[3] ? Number(m[3]) : null;
      const to = m[4] ? Number(m[4]) : from;
      if (n == null) add('card-quran', where, `token ${m[0]} points to no verse`, text);
      else if (from != null && (from < 1 || to! > n || from > to!)) add('card-quran', where, `token ${m[0]}: words out of range (1–${n})`, text);
    }
  };
  for (const p of input.people) {
    await quranIn(`people:${p.id}.card`, p.card);
    await quranIn(`people:${p.id}.source`, p.source);
    // «سورة البقرة، الآية ٣٦: «بعضكم لبعض عدو»»: a verse's words in «…» right after its number, with no book between
    if (/الآية [٠-٩]+[^؛«(]{0,30}:\s*«/.test(p.source))
      add('card-quran', `people:${p.id}.source`, 'a verse’s words typed after its number: name the verse only (the reader opens it in the mushaf)', p.source);
  }
  for (const g of input.communities ?? []) for (const [j, x] of g.card.entries()) await quranIn(`communities:${g.id}.card[${j}]`, x.text);
  for (const pl of input.places ?? []) for (const [j, x] of pl.card.entries()) await quranIn(`places:${pl.id}.card[${j}]`, x.text);
  for (const st of input.stories ?? []) for (const [j, x] of (st.intro ?? []).entries()) await quranIn(`stories:${st.id}.intro[${j}]`, x.text);
  for (const t of input.glossary ?? []) for (const [j, x] of t.definition.entries()) await quranIn(`glossary:${t.id}.definition[${j}]`, x.text);
  const cards = new Set(input.people.map((p) => p.id));

  // the stories (§3.8)
  for (const st of input.stories ?? []) {
    const where = `stories:${st.id}`;
    const [s, from] = order(st.from);
    const [, to] = order(st.to);
    const missing: string[] = [];
    for (let a = from; a <= to; a++) if (!input.verses.has(`${s}:${a}`)) missing.push(`${s}:${a}`);
    if (missing.length) add('story-file', `${where}.from`, `its range runs over verses not finished: ${missing.join(', ')}`, st.title);
    for (const id of st.people) if (!cards.has(id)) add('story-file', `${where}.people`, `no person card «${id}»`, st.title);
    await cited(`${where}.intro`, st.intro);
    // the title and intro are the app's text like a verse's: every verse rule
    const issues = await checkRules({ key: st.from, summary: [], points: [{ q: st.title, sentences: st.intro }] }, ctx.rules);
    for (const i of issues) {
      const at = i.where.replace(/^points\[0\]\.q/, 'title').replace(/^points\[0\]\.sentences/, 'intro');
      add('story-file', `${where}.${at}`, `[${i.rule}] ${i.message}`, i.text, i.level === 'warning' && !(i.rule in LAYER_ERRORS));
    }
  }

  // the groups (§4.4)
  for (const g of input.communities ?? []) {
    const where = `communities:${g.id}.card`;
    await cited(where, g.card);
    // a passage's quotes say whom its verses are about (the check of a card sentence's cites, over a stand-in sentence)
    for (const [j, p] of (g.passages ?? []).entries())
      await cited(`communities:${g.id}.passages[${j}]`, [{ text: `${p.from}–${p.to}`, cites: p.cites } as Sentence]);
    g.card.forEach((s, j) => {
      if (TODAY.test(` ${own(s.text)} `))
        add('community-scope', `${where}[${j}]`, 'speaks of the group today: a card says how the Quran and our books speak of them at these verses', s.text);
    });
  }

  // the glossary (D92): each definition quotes its book exactly, and each name it marks opens a card
  const cardIds = new Set([
    ...input.people.map((p) => p.id),
    ...(input.communities ?? []).map((c) => `community:${c.id}`),
    ...(input.places ?? []).map((p) => `place:${p.id}`),
  ]);
  const never = fiveAuthorIds(input.people as never);
  const marks = (x: unknown, where: string, label: string) => {
    for (const e of nameMarkErrors(x, cardIds, where, never)) {
      const at = e.indexOf(': ');
      add('card-marks', e.slice(0, at), e.slice(at + 2), label);
    }
  };
  for (const t of input.glossary ?? []) {
    await cited(`glossary:${t.id}.definition`, t.definition);
    marks(t.definition, `glossary:${t.id}.definition`, t.label);
  }
  // and every other card's sentences: a group's, a place's, a story's introduction, a person's
  for (const g of input.communities ?? []) marks(g.card, `communities:${g.id}.card`, g.name);
  for (const pl of input.places ?? []) marks(pl.card, `places:${pl.id}.card`, pl.name);
  for (const st of input.stories ?? []) marks(st.intro ?? [], `stories:${st.id}.intro`, st.title);
  for (const p of input.people) marks((p as { card?: unknown }).card ?? [], `people:${p.id}.card`, p.name);

  // the holders (D92): every name a view is held or preferred by opens a card, by the app's own lookup: a person's
  // (names.ts holder: «مالك في رواية» is Malik), or for a group («الأئمة الأربعة») the glossary entry whose `holders`
  // lists the form exactly. Never a list of exempt words: a holder with neither is an error.
  const names = holderLookup(input.people);
  const groups = new Set((input.glossary ?? []).flatMap((t) => t.holders ?? []));
  for (const [key, c] of input.verses)
    for (const [part, list] of [
      ['points', c.points],
      ['lessons', c.lessons],
      ['eloquence', c.eloquence],
    ] as const)
      for (const [i, p] of list.entries())
        for (const [j, vw] of (p.views ?? []).entries())
          for (const [field, hs] of [
            ['holders', vw.holders],
            ['preferredBy', vw.preferredBy ?? []],
          ] as const)
            for (const h of hs)
              if (!names.holder(h) && !groups.has(h))
                add(
                  'holder-card',
                  `${key}:${part}[${i}].views[${j}].${field}`,
                  'opens no card: give the person a card, or the group a glossary entry that lists this form in `holders`',
                  h,
                );

  // where the Quran names a person or a group (`named`, D92): rows at finished verses, inside them; and, as an early
  // warning only, a finished verse whose words hold one of the card's aliases that the card does not list
  for (const p of input.people)
    if (p.kind !== 'quran' && p.named)
      add('card-named', `people:${p.id}.named`, `a «${p.kind}» card is someone the Quran does not name: only a «quran» card has \`named\``, p.name);
  for (const [kind, cards] of [
    ['people', input.people.filter((p) => p.kind === 'quran' || p.kind === 'story')],
    ['communities', input.communities ?? []],
  ] as const)
    for (const card of cards as readonly (Person | Community)[]) {
      const where = `${kind}:${card.id}.named`;
      for (const [k, nm] of (card.named ?? []).entries()) {
        const n = await ctx.verseWords(nm.key);
        if (!input.verses.has(nm.key)) add('card-named', `${where}[${k}]`, `named at ${nm.key}, which is not a finished verse`, card.name);
        else if (n != null && nm.words[1] > n) add('card-named', `${where}[${k}].words`, `words ${nm.words.join('-')} out of ${nm.key} (1–${n})`, card.name);
      }
      if (!ctx.quran) continue;
      const listed = new Set((card.named ?? []).map((x) => x.key));
      for (const key of input.verses.keys()) {
        const words = listed.has(key) ? null : await ctx.quran(key);
        const span = words && namedIn(words, card.aliases);
        if (span)
          add('named-unlisted', where, `the words of ${key} (${span.join('-')}) hold one of its aliases: list them in \`named\` if they name it`, card.name);
      }
    }

  // the places (§3.10)
  for (const pl of input.places ?? []) {
    const where = `places:${pl.id}`;
    await cited(`${where}.card`, pl.card);
    const names = [pl.name, ...pl.aliases].map((x) => own(x).trim()).filter(Boolean);
    for (const [k, nm] of (pl.named ?? []).entries()) {
      const c = input.verses.get(nm.key);
      const n = await ctx.verseWords(nm.key);
      if (!c) add('place-file', `${where}.named[${k}]`, `named at ${nm.key}, which is not a finished verse`, pl.name);
      else if (n != null && nm.words[1] > n) add('place-file', `${where}.named[${k}].words`, `words ${nm.words.join('-')} out of ${nm.key} (1–${n})`, pl.name);
      if (!c || pl.disputed) continue;
      const [ns, na] = order(nm.key);
      // a question about the place itself: its heading asks what or where the place is, and nothing else («ما المقصود
      // بـ⟦الطور⟧؟», «أين ⟦بابل⟧؟», «ما مقام إبراهيم؟»). A heading that only names the place while asking something
      // else is not a dispute on where it is: «هل كانت مكة حرمًا آمنًا قبل دعاء إبراهيم؟», «إلى أين ينظر المصلي في
      // قيامه؟», «أين يذبح هديَه من مُنع…؟», «ما المقصود بذكر ⟦المسجد الحرام⟧ هنا؟», «حكم السعي بين الصفا والمروة».
      const asksWhere = (q: string) => {
        const quran = [...q.matchAll(/⟦(\d+):(\d+):(\d+)(?:-(\d+))?⟧/g)].find(
          (m) => Number(m[1]) === ns && Number(m[2]) === na && Number(m[3]) <= nm.words[1] && Number(m[4] ?? m[3]) >= nm.words[0],
        );
        const subject = ` ${own(q.replace(quran?.[0] ?? '\u0000', ' PLACE '))
          .replace(/[؟?.،:]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()} `;
        const place = `(?:PLACE|${names.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`;
        return new RegExp(`^ (?:ما المقصود ب(?:ـ)? ?|ما معني |ما |اين (?:كان |كانت |يقع |تقع )?|اي مكان )${place} $`).test(subject);
      };
      const point = [...c.points, ...c.lessons, ...c.eloquence].find((p) => (p.views?.length ?? 0) >= 2 && asksWhere(p.q));
      if (point)
        add('place-dispute', `${where}.disputed`, `«${point.q}» at ${nm.key} gives ${point.views!.length} views: point to it with \`disputed\``, pl.name);
    }
    if (pl.disputed) {
      const c = input.verses.get(pl.disputed.key);
      if (!c || !pointOf(c, pl.disputed.point)) add('place-file', `${where}.disputed`, `no point ${pl.disputed.point} at ${pl.disputed.key}`, pl.name);
    }
  }
  return out;
}

/** The card files as content/ holds them, checked; schema failures throw. */
export async function cardIssues(dir = contentDir, rules?: Partial<RulesContext>): Promise<CardIssue[]> {
  const optional = async <T>(file: string, schema: v.GenericSchema<unknown, T>): Promise<T | undefined> => {
    let raw: string;
    try {
      raw = await readFile(path.join(dir, file), 'utf8');
    } catch {
      return undefined;
    }
    const r = v.safeParse(schema, JSON.parse(raw));
    if (!r.success)
      throw new Error(
        `${file}: ${r.issues
          .slice(0, 5)
          .map((i) => `${v.getDotPath(i) ?? ''} ${i.message}`)
          .join('; ')}`,
      );
    return r.output;
  };
  const people = (await optional('people.json', People)) ?? [];
  const verses = new Map<string, VerseContent>();
  for (const s of await readdir(path.join(dir, 'verses')))
    for (const f of await readdir(path.join(dir, 'verses', s))) {
      const c = withoutNameMarks(JSON.parse(await readFile(path.join(dir, 'verses', s, f), 'utf8')) as VerseContent);
      if (c.status === 'ready') verses.set(c.key, c);
    }
  const sources = new Map<string, (Spanned & { id: string })[] | null>();
  const segment = async (id: string) => {
    const m = /^[a-z-]+:(\d+):(\d+)$/.exec(id);
    if (!m) return null;
    const file = path.join(dir, 'sources', m[1]!, `${m[2]}.json`);
    if (!sources.has(file))
      sources.set(
        file,
        await readFile(file, 'utf8').then(
          (x) => (JSON.parse(x) as { segments: (Spanned & { id: string })[] }).segments,
          () => null,
        ),
      );
    return sources.get(file)?.find((x) => x.id === id) ?? null;
  };
  const quran = new Map<string, { verses: { key: string; words: QWord[] }[] }>();
  const verseQuran = async (key: string) => {
    const s = key.split(':')[0]!;
    if (!quran.has(s)) quran.set(s, JSON.parse(await readFile(path.join(dir, 'quran', `surah-${s}.json`), 'utf8')));
    return quran.get(s)!.verses.find((x) => x.key === key)?.words ?? null;
  };
  const verseWords = async (key: string) => (await verseQuran(key))?.filter((w) => !w.end).length ?? null;
  const stories = await optional('stories.json', Stories);
  const glossary = await optional('glossary.json', Glossary);
  return checkCards(
    {
      people,
      stories,
      communities: await optional('communities.json', Communities),
      places: await optional('places.json', Places),
      glossary,
      verses,
    },
    {
      segment,
      verseWords,
      quran: verseQuran,
      rules: {
        segText: async (id) => {
          const seg = await segment(id);
          return seg ? spanFree(seg).text : null;
        },
        people,
        stories,
        glossary,
        ...rules,
      },
    },
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const issues = await cardIssues();
  for (const i of issues) console.log(`${i.level === 'error' ? 'ERROR' : 'warn '} ${i.where}: [${i.rule}] ${i.message}: «${i.text}»`);
  console.log(`${issues.filter((i) => i.level === 'error').length} errors, ${issues.filter((i) => i.level === 'warning').length} warnings`);
  process.exit(issues.some((i) => i.level === 'error') ? 1 : 0);
}
