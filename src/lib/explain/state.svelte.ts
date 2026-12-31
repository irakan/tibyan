// The state of one open explanation, shared by its components through context.
import { getContext, setContext } from 'svelte';
import type { DeviceId } from '../content/devices.ts';
import type { VerseLists } from '../content/lists.ts';
import type { GlossaryTerm, HardWord, Segment, Sentence, Term, VerseContent } from '../content/schema.ts';
import { orderSegments, sentences } from './model.ts';
import { isLong } from './outline.ts';
import type OriginalsView from './Originals.svelte';
import type { Names } from './names.ts';

/**
 * What the explanation's sheet shows (ExSheet.svelte): one sentence's quotes, all the quotes of an answer, or a
 * card (a person, the holders of a view, a book, a term, a hard word, a device, a related verse, the sections; and
 * the knowledge layer's: a group of people, a place, a story, an explainer). Cards opened from inside the sheet
 * stack, with «رجوع». A group of people is `community` in code only: the reader never sees that word.
 */
export type Card =
  | { kind: 'quotes'; id: string; sentence: Sentence }
  | { kind: 'answer'; q: string; groups: { label?: string; sentences: Sentence[] }[] }
  | { kind: 'person'; id: string; tapped?: string }
  | { kind: 'holders'; label: string; holders: string[] }
  | { kind: 'book'; id: string }
  | { kind: 'term'; term: Term | GlossaryTerm }
  | { kind: 'word'; run: [number, number] }
  | { kind: 'device'; id: DeviceId }
  | { kind: 'link'; key: string; note?: Sentence }
  | { kind: 'sections' }
  | { kind: 'community'; id: string }
  | { kind: 'place'; id: string }
  | { kind: 'story'; id: string }
  | { kind: 'explainer'; id: string };

let originalsCode: Promise<{ default: typeof OriginalsView }> | null = null;
/** Word highlighting, loaded with the first selection (or when idle, see ExplainBody): not first-load code. */
export const highlighter = () => import('../highlight.ts');

export class Explain {
  readonly s: number;
  /** the verse; 0 for the surah's introduction */
  readonly a: number;
  readonly content: VerseContent | null;
  readonly segments: Segment[];
  /** texts of other verses that the sentences cite, shown after the verse's own; they may come after the first
   *  frame (more), with the sections that show them */
  elsewhere: Segment[] = $state.raw([]);
  readonly segById: Map<string, Segment>;
  /** what the sections after the first frame need besides their code (the other surahs quoted, the texts of
   *  other verses cited): fetched once the first frame is drawn (ExplainBody), and waited for with the code */
  more: () => Promise<void> = () => Promise.resolve();
  /** each sentence's id, for selection and its source spans */
  readonly ids: Map<Sentence, string>;
  readonly terms: Map<string, Term>;
  readonly hardWords: HardWord[];

  /** the selected sentence's id */
  active: string | null = $state(null);
  /** expanded source blocks, by segment id */
  open: Record<string, boolean> = $state({});
  /** the sheet's cards, the one shown last; empty when the sheet is closed. Raw: a card holds the content's own
   *  objects (a sentence), which must stay themselves to be looked up (ids), not become proxies */
  cards: Card[] = $state.raw([]);
  /** what was tapped to open the sheet: shaded while it is open */
  #picked: Element | null = null;
  /** a short note at the foot of the screen («سُجّلت · تراجع»), with its undo */
  toast: { text: string; undo?: () => void } | null = $state(null);
  /** «اضغط الجملة لترى نصوص الكتب التي أُخذت منها»: shown until the first sentence is tapped (ExplainBody, Sentence) */
  hint = $state(false);
  /** the question being read (nearest the top), for the contents and the sticky question */
  at: string | null = $state(null);
  /** the cards of the names the page finds (people, groups of people, places), once loaded (names.ts), and where
   *  each is first seen on the page */
  people: Names | null = $state.raw(null);
  sights: Map<string, Set<string>> = $state.raw(new Map());
  /** the glossary (content/glossary.json, D92), loaded with the names: a term this verse's books do not define opens
   *  its definition from there */
  glossary: Map<string, GlossaryTerm> = $state.raw(new Map());
  /** the definition a term mark opens: this verse's own, else the glossary's */
  term(id: string): Term | GlossaryTerm | undefined {
    return this.terms.get(id) ?? this.glossary.get(id);
  }
  /** the glossary entry a group holder opens («الأئمة الأربعة»): the one whose `holders` lists the form exactly */
  holderTerm(h: string): GlossaryTerm | undefined {
    for (const t of this.glossary.values()) if (t.holders?.includes(h)) return t;
    return undefined;
  }
  /** where to return after jumping to a source span (view.ts) */
  returnTo: HTMLElement | null = $state(null);
  /** the original texts' component, once its code is in (see showOriginals) */
  originals: typeof OriginalsView | null = $state(null);
  /** a long verse: its points and lessons fold to their headings (outline.ts) */
  readonly long: boolean;
  /** each folded point (`p3`, `l0`), open or not: kept per verse for the session (fold.ts) */
  opened: Record<string, boolean> = $state({});
  /** the code of the sections after the first frame, once asked for (ExplainBody), for jumps that wait for it */
  restCode: Promise<unknown> | null = null;
  /** folded points' bodies may be drawn: a frame after their headings (Rest.svelte) */
  rest = $state(false);
  /** the lists the verse is in, fetched with the sections (more), which draw them once: not reactive */
  lists: VerseLists | null = null;

  constructor(s: number, a: number, content: VerseContent | null, segments: Segment[], hardWords: HardWord[], elsewhere: Segment[] = []) {
    this.s = s;
    this.a = a;
    this.content = content;
    this.segments = orderSegments(segments);
    this.elsewhere = orderSegments(elsewhere);
    this.segById = new Map([...segments, ...elsewhere].map((x) => [x.id, x]));
    this.ids = new Map(content ? sentences(content).map((x) => [x.sentence, x.id]) : []);
    this.terms = new Map((content?.terms ?? []).map((t) => [t.id, t]));
    this.hardWords = hardWords;
    this.long = !!content && isLong(content);
  }

  get key() {
    return `${this.s}:${this.a}`;
  }

  /**
   * Loads and shows the original texts. Called at once when they are the content (an unprepared verse), and
   * otherwise when the explanation is drawn and the browser idle, since they sit below it (first-load budget).
   */
  /** Texts of other verses, arrived after the first frame: shown after the verse's own, and found by their id. */
  addElsewhere(list: Segment[]): void {
    for (const x of list) this.segById.set(x.id, x);
    this.elsewhere = orderSegments([...this.elsewhere, ...list]);
  }

  async showOriginals(): Promise<void> {
    originalsCode ??= import('./Originals.svelte');
    this.originals ??= (await originalsCode).default;
  }

  /** Selects a sentence: its verse words and its source spans are highlighted. Selecting it again clears it. */
  select(id: string, sentence: Sentence): void {
    const on = this.active !== id;
    this.active = on ? id : null;
    const w = on ? sentence.words : undefined;
    const keys: string[] = [];
    if (w) for (let p = w[0]; p <= w[1]; p++) keys.push(`${this.key}:${p}`);
    void highlighter().then((h) => h.highlightWords('explain', keys));
  }

  /** Opens a card: on top of the sheet's when tapped inside it (with «رجوع»), else in a fresh sheet. */
  show(card: Card, from?: Element | null): void {
    if (from?.closest('dialog')) {
      this.cards = [...this.cards, card];
      return;
    }
    this.#picked?.classList.remove('sel');
    this.#picked = from ?? null;
    this.#picked?.classList.add('sel');
    this.cards = [card];
  }

  /** The sheet closed: what was tapped is no longer shaded, and the sentence it showed is let go. */
  closeCards(keepSentence = false): void {
    this.#picked?.classList.remove('sel');
    this.#picked = null;
    this.cards = [];
    if (!keepSentence && this.active) this.clear();
  }

  clear(): void {
    this.active = null;
    void highlighter().then((h) => h.highlightWords('explain', []));
  }
}

const KEY = Symbol('explain');
export const provideExplain = (e: Explain) => setContext(KEY, e);
export const useExplain = () => getContext<Explain>(KEY);
