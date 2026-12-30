// The names the explanation's text holds, and the cards they open (spec §6; knowledge-layer spec §2.5): people
// (content/people.json), groups of people (communities.json: «community» in code only, never to the reader) and
// places (places.json); the story cards (stories.json) come with them, for the sheet. A name is a mark the writer made
// (⟦n:id⟧…⟦/n⟧, tokens.ts), never found by matching words (D92): «نوحّد» is not Noah because nobody marked it. A
// marked name is dotted the first time the page shows it, never in a question heading or a view's label.
// Loaded once the explanation is on screen; the files are kept by the service worker. A card file not written yet
// gives no cards of its kind.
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
  /** the card a marked name opens: a person's card id, or a group's or a place's with its kind before it
   *  («community:munafiqun», «place:babil») */
  card: (id: string, tapped?: string) => Card;
};

/** The cards: people, and the groups of people and places once their files are written. */
export type NameCards = { people: Person[]; communities?: Community[]; places?: Place[]; stories?: Story[] };

export function indexNames(cards: NameCards): Names {
  const { people: list, communities = [], places = [], stories = [] } = cards;
  const byId = new Map(list.map((p) => [p.id, p]));
  const alias = new Map<string, string>();
  for (const p of list) for (const a of p.aliases) if (!alias.has(a)) alias.set(a, p.id);
  const all = [...alias.keys()].toSorted((x, y) => y.length - x.length);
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
 * Where each name is first seen on the page: sentence id → the names first marked in it. The page's order: the
 * link to the verse before, the summary, then each section's points as drawn (a reason for revelation first), each
 * point's own sentences before its views', then the related verses' notes.
 */
export function firstSights(c: VerseContent, ids: Map<object, string>): Map<string, Set<string>> {
  const seen = new Set<string>();
  const out = new Map<string, Set<string>>();
  const visit = (s: { text: string }) => {
    const id = ids.get(s);
    if (!id) return;
    for (const t of parseTokens(s.text)) {
      if (t.kind !== 'name' || seen.has(t.id)) continue;
      seen.add(t.id);
      out.set(id, (out.get(id) ?? new Set()).add(t.id));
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
