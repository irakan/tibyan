// The names the explanation's text holds, and the cards they open (spec §6; knowledge-layer spec §2.5): people
// (content/people.json), groups of people (communities.json: «community» in code only, never to the reader) and
// places (places.json); the story cards (stories.json) come with them, for the sheet. A name is dotted the first time
// the page shows it, never in a question heading or a view's label, and never for the five source authors (their
// book buttons in the source lines open their cards). People's names that are also everyday words («الحكم», «مالك»,
// «الحسن») are not looked for in running text; in a «قال به» line, where nothing else is meant, they are. The names
// of groups and places are looked for wherever they stand, like the Quran's figures: «بني إسرائيل» is a name in any
// sentence. A name may carry a clitic (و ف ب ك ل), and one that starts with «ال» may stand as «لل» («للمنافقين»).
// A mark is part of its word: «نوحّد» is not Noah, «تَنوح» is not either, and a name with marks inside it is not
// looked for, since the writer's marks are what tell «مُصِرّ» from «مصر»; after a name, marks («نوحٍ») and the
// accusative «ًا» («مجاهدًا») may stand.
// Loaded once the explanation is on screen; the files are kept by the service worker. A card file not written yet
// gives no names of its kind.
import type { Community, Person, Place, Point, Story, VerseContent } from '../content/schema.ts';
import { parseTokens } from '../content/tokens.ts';
import { loadFile } from '../quran/data.ts';
import { order } from './point.ts';
import type { Card } from './state.svelte.ts';

export type { Person };

/**
 * A name with the card's honorific after it («ابن عباس رضي الله عنهما»), in the holder lines and on card titles;
 * the name as it is when the card has none, or already says it («آدم عليه السلام»).
 */
export const honored = (name: string, p?: Person | null): string => (p?.honorific && !name.includes(p.honorific) ? `${name} ${p.honorific}` : name);

/** the source books' authors: never dotted in running text */
const SOURCE_AUTHORS = new Set(['tabari', 'ibn-kathir', 'saadi', 'ibn-uthaymin', 'muyassar']);
/** names that are also everyday words («عروة»: a handle; «عبد الله»: Allah's servant, or «مَن عبد الله»), or a book's short name */
const COMMON = new Set([
  ...(
    'علي عليا عمر جابر عطاء مالك أحمد مسلم الأسود الصديق أنس الحسن الحكم الخليل إسرائيل عامر أبي زر الحاكم هاجر يحيى ' +
    'نافع مسروق عطية حمزة مروان وهب سعد أيوب عبيدة أبان الليث شقيق معمر القاسم مصعب اليسير سارة البراء الموفق سالم ' +
    'حماد منصور حميد ربيعة زفر سمرة الربيع الميسر المختصر محمد معاذ مقسم عروة'
  ).split(' '),
  'عبد الله',
]);
/** the letters, the Quran script's own among them («ٱ») */
const LETTER = '\u0621-\u063f\u0641-\u064a\u066e\u066f\u0671-\u06d3\u06d5\u06ee\u06ef\u06fa-\u06ff';
/** the harakat, shadda and sukun, the small alif, the Quran script's small signs, and the stretching tatweel */
const MARK = '\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff';

export type Names = {
  /** the person cards */
  byId: Map<string, Person>;
  communities: Map<string, Community>;
  places: Map<string, Place>;
  stories: Map<string, Story>;
  /** the card a «قال به» holder names: «مالك في رواية» is Malik, «الإمام أحمد» is Ahmad */
  holder: (h: string) => Person | undefined;
  /** what a holder says after the name, kept beside the card's name: «في رواية» of «مالك في رواية», «في قول قديم» */
  qualifier: (h: string) => string;
  /** the names in running text, in order: offset, length, and the name's id (a person's card id; a group's or a
   *  place's with its kind before it, «community:munafiqun», «place:babil») */
  find: (text: string) => { at: number; len: number; id: string }[];
  /** the card a name found in the text opens */
  card: (id: string, tapped?: string) => Card;
};

const esc = (a: string) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The cards to look for: people, and the groups of people and places once their files are written. */
export type NameCards = { people: Person[]; communities?: Community[]; places?: Place[]; stories?: Story[] };

export function indexNames(cards: NameCards): Names {
  const { people: list, communities = [], places = [], stories = [] } = cards;
  const byId = new Map(list.map((p) => [p.id, p]));
  const alias = new Map<string, string>();
  for (const p of list) for (const a of p.aliases) if (!alias.has(a)) alias.set(a, p.id);
  const all = [...alias.keys()].toSorted((x, y) => y.length - x.length);
  // the groups' and places' names: looked for wherever they stand (no everyday-word rule)
  const own = new Map<string, string>();
  for (const c of communities) for (const a of c.aliases) if (!own.has(a)) own.set(a, `community:${c.id}`);
  for (const pl of places) for (const a of pl.aliases) if (!own.has(a)) own.set(a, `place:${pl.id}`);
  const named = new Map([...own, ...[...alias].filter(([a]) => !SOURCE_AUTHORS.has(alias.get(a)!) && !COMMON.has(a) && !own.has(a))]);
  // a kunya as it stands after «عن» or «يا»: «أبي يوسف», «أبا هريرة»
  for (const [a, id] of named) for (const k of ['أبي', 'أبا']) if (a.startsWith('أبو ') && !named.has(`${k}${a.slice(3)}`)) named.set(`${k}${a.slice(3)}`, id);
  // «ال» names also as «لل» («للمنافقين», «للملائكة»): «ل» before «ال» drops its alif (an entry added here starts
  // with «لل», so the loop, which visits it too, adds nothing more)
  for (const [a, id] of named) if (a.startsWith('ال') && !named.has(`لل${a.slice(2)}`)) named.set(`لل${a.slice(2)}`, id);
  const inText = [...named.keys()].toSorted((x, y) => y.length - x.length);
  // a name after a word boundary, with a clitic («و», «ف», «ب», «ك», «ل», with its mark) allowed before it; then the
  // word's end, which the name's span takes in: marks only, or the accusative «ًا»; not when the text carries the
  // name on with «بن» (a longer name the cards do not know). Not a surah's name («سورة يوسف»), and not the second
  // half of a longer name the cards do not know: «أبي يوسف» is not يوسف, «فلان بن كعب» not كعب, «ابن مريم» not مريم.
  const re = new RegExp(
    `(^|[^${LETTER}${MARK}])((?:[وفبكل][${MARK}]*)?)(?<!(?:سورة|سورتي|أبو|أبي|أبا|أم|ابن|بن|بنت|ابنة)[${MARK}]*\\s+)(${inText.map(esc).join('|')})` +
      `((?:\u064bا|ا\u064b|[${MARK}]*)(?![${MARK}]*[${LETTER}]))(?!\\s+(?:بن|ابن)\\s)`,
    'g',
  );
  return {
    byId,
    communities: new Map(communities.map((c) => [c.id, c])),
    places: new Map(places.map((p) => [p.id, p])),
    stories: new Map(stories.map((x) => [x.id, x])),
    holder(h) {
      const t = h.replace(/^الإمام /, '');
      const a = all.find((x) => t === x || t.startsWith(`${x} `));
      return a ? byId.get(alias.get(a)!) : undefined;
    },
    qualifier(h) {
      const t = h.replace(/^الإمام /, '');
      const a = all.find((x) => t === x || t.startsWith(`${x} `));
      return a ? t.slice(a.length).trim() : '';
    },
    find(text) {
      if (!inText.length) return [];
      const out: { at: number; len: number; id: string }[] = [];
      for (const m of text.matchAll(re)) {
        const id = named.get(m[3]!)!;
        // a place takes no «ًا»: «مصرًا» is any town, not Egypt (a group may: «يهودًا»)
        if (m[4]!.includes('ا') && id.startsWith('place:')) continue;
        out.push({ at: m.index + m[1]!.length + m[2]!.length, len: m[3]!.length + m[4]!.length, id });
      }
      return out;
    },
    card(id, tapped) {
      const [kind, rest] = id.split(':') as [string, string | undefined];
      if (rest && (kind === 'community' || kind === 'place')) return { kind, id: rest };
      return tapped ? { kind: 'person', id, tapped } : { kind: 'person', id };
    },
  };
}

/** Only the people (tests, and the holder lines' callers that need no other card). */
export const indexPeople = (list: Person[]): Names => indexNames({ people: list });

/** a card file, or none when it is not written yet or does not parse */
const cardFile = <T>(name: string): Promise<T[]> =>
  loadFile<T[]>(name).then(
    (x) => (Array.isArray(x) ? x : []),
    () => [],
  );

let loading: Promise<Names | null> | null = null;
/** The cards, once per visit; null offline before the people file was ever kept, or when it does not parse. */
export function names(): Promise<Names | null> {
  loading ??= Promise.all([loadFile<Person[]>('people'), cardFile<Community>('communities'), cardFile<Place>('places'), cardFile<Story>('stories')]).then(
    ([people, communities, places, stories]) => (Array.isArray(people) ? indexNames({ people, communities, places, stories }) : null),
    () => null,
  );
  return loading;
}

/**
 * Where each name is first seen on the page: sentence id → the names first found in it. The page's order: the
 * link to the verse before, the summary, then each section's points as drawn (a reason for revelation first), each
 * point's own sentences before its views', then the related verses' notes. Text inside a term is the term's.
 */
export function firstSights(c: VerseContent, ids: Map<object, string>, idx: Names): Map<string, Set<string>> {
  const seen = new Set<string>();
  const out = new Map<string, Set<string>>();
  const visit = (s: { text: string }) => {
    const id = ids.get(s);
    if (!id) return;
    for (const t of parseTokens(s.text)) {
      if (t.kind !== 'text') continue;
      for (const n of idx.find(t.text)) {
        if (seen.has(n.id)) continue;
        seen.add(n.id);
        out.set(id, (out.get(id) ?? new Set()).add(n.id));
      }
    }
  };
  const points = (list: Point[]) => {
    for (const i of order(list)) {
      list[i]!.sentences.forEach(visit);
      list[i]!.views?.forEach((v) => v.sentences.forEach(visit));
    }
  };
  (c.connections.previous ?? []).forEach(visit);
  c.summary.forEach(visit);
  points(c.points);
  points(c.lessons);
  points(c.eloquence);
  c.connections.verses.forEach((l) => l.note && visit(l.note));
  return out;
}
