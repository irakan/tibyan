<script lang="ts">
  // The explanation's sheet (spec §4, §6, §8), loaded on the first tap: one sentence's quotes, all the quotes of an
  // answer («نصوص هذه الإجابة»), and the cards of one family: a person, the holders of a view, a book, a term, a hard
  // word, a device; and «الأقسام»; and the knowledge layer's: a group of people, a place, a story, an explainer (each
  // sentence with the books' words under it, and the verses the card is about). A card opened from inside the sheet
  // goes on top, with «رجوع».
  // The books' words are in the scholars' face beside the red rule that marks an exact quote, with where they are
  // printed: who, the book's full title (never a shortened one), the volume and page in words, and the edition once in
  // a sheet (UX 9). Ibn Kathir is quoted from «اليسير في اختصار تفسير ابن كثير», with its pages (content/printed.ts),
  // and the first time a sheet names it, a plain line says what it is (books.ts `gist`).
  import Icon from '../components/Icon.svelte';
  import Sheet from '../components/Sheet.svelte';
  import { bookById } from '../content/books.ts';
  import { locate, quotedText } from '../content/cites.ts';
  import { deviceById, type Definition } from '../content/devices.ts';
  import { explainers } from '../content/explainers.ts';
  import type { List } from '../content/lists.ts';
  import { bookHolder, bookName } from '../content/titles.ts';
  import { pagesAt } from '../content/printed.ts';
  import { ADDITION_LABEL, ADDITION_NOTE } from '../content/takhrij.ts';
  import BookText from './BookText.svelte';
  import { rolesText } from '../content/roles.ts';
  import type { Segment, Sentence } from '../content/schema.ts';
  import { parseTokens, quranTokens } from '../content/tokens.ts';
  import { loadFihris, loadSurah, peekSurah } from '../quran/data.ts';
  import { parseKey, surahInfo } from '../quran/surahs.ts';
  import { resolvedTheme, SCALES, settings } from '../settings.svelte.ts';
  import { normaliseLoose } from '../text/normalise.ts';
  import { ar, pagesRef, verseRef, volPage } from '../text/arabic.ts';
  import { disputeAt } from './dispute.ts';
  import { jump } from './fold.ts';
  import { HEADINGS } from './glance.ts';
  import { SCHOLARS_HOLD } from '../content/labels.ts';
  import { glossesIn, type GlossGroup } from './glosses.ts';
  import { honored, type Person } from './names.ts';
  import { appNamePlain } from '../config.ts';
  import { andSplit } from '../text/lists.ts';
  import { order, viewsLabel } from './point.ts';
  import Rich from './Rich.svelte';
  import { useExplain, type Card } from './state.svelte.ts';
  import { reveal as revealIn } from './view.ts';
  import { loadSegments } from './sources.ts';

  const ex = useExplain();
  let open = $state(true);
  let body = $state<HTMLElement>();
  const card = $derived(ex.cards.at(-1)!);
  /** the sentence a quote was revealed from stays selected, so its words stay marked in the book's text */
  let revealing = false;
  $effect(() => {
    if (!open) ex.closeCards(revealing);
  });
  /** Escape or Back on a card opened from another: back to that card, as «رجوع» does */
  function stepBack(): boolean {
    if (ex.cards.length < 2) return false;
    ex.cards = ex.cards.slice(0, -1);
    return true;
  }
  // a card put on top (or back to) starts at its top, with focus on its title: what had focus is gone
  $effect(() => {
    void ex.cards.length;
    const dialog = body?.closest('dialog');
    dialog?.scrollTo({ top: 0 });
    dialog?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  });

  const verseWords = (from: number, to: number) =>
    (peekSurah(ex.s)?.verses[ex.a - 1]?.words ?? [])
      .filter((w) => !w.end && w.p >= from && w.p <= to)
      .map((w) => w.dk.replace(/\u06de\s*/g, ''))
      .join(' ');

  // ---- the knowledge layer's cards: a group of people, a place, a story, an explainer ----
  const community = $derived(card.kind === 'community' ? ex.people?.communities.get(card.id) : undefined);
  const place = $derived(card.kind === 'place' ? ex.people?.places.get(card.id) : undefined);
  const story = $derived(card.kind === 'story' ? ex.people?.stories.get(card.id) : undefined);
  const explainer = $derived(card.kind === 'explainer' ? explainers.find((x) => x.id === card.id) : undefined);
  /** a device's, an explainer's or a person's text quotes verses of any surah: those not loaded yet are loaded, then the card is
   *  drawn again (peekSurah is not reactive), so a verse never shows as raw code or «…» */
  const cardTexts = $derived(
    card.kind === 'device'
      ? [deviceById.get(card.id)?.plain ?? '']
      : card.kind === 'explainer'
        ? (explainer?.body.map((x) => x.text) ?? [])
        : card.kind === 'person'
          ? [ex.people?.byId.get(card.id)?.card ?? '']
          : card.kind === 'holders'
            ? card.holders.map((h) => ex.people?.holder(h)?.card ?? '')
            : [],
  );
  let quotedLoaded = $state(0);
  $effect(() => {
    const want = [...new Set(cardTexts.flatMap((t) => quranTokens(parseTokens(t)).map((q) => q.s)))].filter((n) => !peekSurah(n));
    if (want.length) void Promise.allSettled(want.map((n) => loadSurah(n))).then(() => quotedLoaded++);
  });
  /** the sentences of the card on top, when it is one of these (a term's definition may cite another verse's books) */
  const cardSentences = $derived(community?.card ?? place?.card ?? story?.intro ?? (card.kind === 'term' ? card.term.definition : []));
  /** the texts those sentences cite: other verses' sources, loaded when the card opens (not «نصوص الكتب»'s own) */
  let cardSegs = $state.raw(new Map<string, Segment>());
  $effect(() => {
    const ids = [...new Set(cardSentences.flatMap((x) => x.cites.map((c) => c.seg)))].filter((id) => !ex.segById.has(id) && !cardSegs.has(id));
    if (ids.length) void loadSegments(ids).then((list) => (cardSegs = new Map([...cardSegs, ...list.map((x) => [x.id, x] as const)])));
  });
  /** a list's groups («فئات يذكرها القرآن», …), for the verses a card is about; loaded when such a card opens */
  let lists = $state.raw<Record<string, List | 'failed'>>({});
  $effect(() => {
    const id = card.kind === 'community' ? 'community' : card.kind === 'story' ? 'story' : null;
    if (id && !lists[id])
      loadFihris<List>(`list/${id}.json`).then(
        (l) => (lists = { ...lists, [id]: l }),
        () => (lists = { ...lists, [id]: 'failed' }),
      );
  });
  /** the card's group in its list, and its place there (the verse bar's «من قائمة …» on the verses it links) */
  function groupOf(list: string, id: string) {
    const l = lists[list];
    if (!l || l === 'failed') return null;
    const g = l.groups.findIndex((x) => x.card === id);
    return g >= 0 ? { g, rows: l.groups[g]!.rows } : null;
  }
  /** a verse of a card's list: opens with the list's bar, at the row's point */
  const listVerse = (key: string, list: string, g: number, point?: string) => {
    const { s, a } = parseKey(key);
    return `/${s}/${a}?l=${list}&g=${g}${point ? `#${point}` : ''}`;
  };
  /** the Quran's own words where a place is named, as the mushaf writes them (the surah is loaded: it is this one) */
  const namedWords = (key: string, [from, to]: [number, number]) => {
    const { s, a } = parseKey(key);
    return (peekSurah(s)?.verses[a - 1]?.words ?? [])
      .filter((w) => !w.end && w.p >= from && w.p <= to)
      .map((w) => w.dk.replace(/\u06de\s*/g, ''))
      .join(' ');
  };
  /** a point in this verse opens there; in another verse, the page goes to it */
  function toPoint(e: MouseEvent, key: string, point: string) {
    if (key !== ex.key) return;
    e.preventDefault();
    open = false;
    void jump(ex, point);
  }
  /** «ابن عثيمين، «أصول في التفسير»، الصفحة ٥١»: where an explainer's quote is printed */
  function defSource(d: Definition): string {
    const b = bookById.get(d.book);
    return `${b?.by ?? b?.author ?? ''}، «${b?.title ?? d.book}»، ${volPage(d.vol, d.page)}`;
  }
  /** the surahs some verses are in, for a heading over them: «سورة البقرة», «سورتي الفاتحة والبقرة», «سور الفاتحة
   *  والبقرة وآل عمران»; read from the verses themselves, so a new surah needs no change here */
  function surahsOf(keys: readonly string[]): string {
    const names = [...new Set(keys.map((k) => parseKey(k).s))].toSorted((a, b) => a - b).map((s) => surahInfo(s).name);
    const list = names.join(' و');
    return names.length === 1 ? `سورة ${list}` : names.length === 2 ? `سورتي ${list}` : `سور ${list}`;
  }
  /** «البقرة ٦٧–٧٣» */
  function storyRange(from: string, to: string): string {
    const [f, t] = [parseKey(from), parseKey(to)];
    return f.a === t.a ? verseRef(f.s, f.a) : `${surahInfo(f.s).name} ${ar(f.a)}–${ar(t.a)}`;
  }

  // ---- quotes ----
  type Cite = Sentence['cites'][number];
  /** the first cite of each book in a sheet: its edition is said there, once */
  function firstOfBook(list: Cite[]): Set<Cite> {
    const seen = new Set<string>();
    const out = new Set<Cite>();
    for (const c of list) {
      const id = bookById.get(ex.segById.get(c.seg)?.book ?? c.seg.split(':')[0]!)?.id ?? '';
      if (!seen.has(id)) out.add(c);
      seen.add(id);
    }
    return out;
  }
  /** the first of these quotes that holds the committee's takhrij: the one under which it is said what it is */
  function firstTakhrij(list: Cite[]): Set<Cite> {
    const c = list.find((x) => quoteOf(x).takhrij);
    return new Set(c ? [c] : []);
  }

  /**
   * A cite as the sheet shows it: the words as the edition prints them, where they are (in the pages the reader is
   * shown: al-Yasir's for Ibn Kathir, all of the passage's where the quote's own page is not known), the book by its
   * full title and author (titles.ts `bookName`), and whether the book's text below can show them.
   */
  function quoteOf(cite: Cite) {
    const seg = ex.segById.get(cite.seg) ?? cardSegs.get(cite.seg);
    const book = bookById.get(seg?.book ?? cite.seg.split(':')[0]!);
    const name = bookName(book?.id ?? cite.seg.split(':')[0] ?? '');
    const span = seg ? locate(seg, cite.quote) : null;
    const pages = seg ? pagesAt(seg, span?.start ?? 0) : [];
    // a quote of the words al-Yasir's committee added in brackets is theirs, not Ibn Kathir's (content/takhrij.ts)
    const added = span?.where === 'takhrij';
    return {
      seg,
      book,
      name: added ? ADDITION_LABEL : name,
      // his words as the edition prints them; a quote that reads across a takhrij shows them without it
      text: seg && span ? quotedText(seg, span) : cite.quote,
      takhrij: added,
      vp:
        pages.length > 1
          ? pagesRef(
              pages[0]!.vol,
              pages.map((p) => p.page!),
            )
          : volPage(pages[0]?.vol, pages[0]?.page),
      inText: !!span,
    };
  }

  /** «اعرضه في الكتاب»: the sentence stays selected, the book's text opens at the quote, «العودة إلى الجملة» comes */
  async function reveal(id: string, sentence: Sentence, seg: string) {
    const from = document.querySelector<HTMLElement>(`[data-sentence="${CSS.escape(id)}"]`);
    revealing = true;
    open = false;
    if (from) await revealIn(ex, id, sentence, seg, from);
  }

  /** the sentence a cite belongs to, for «اعرضه في الكتاب» from the answer's list */
  const idOf = (s: Sentence) => ex.ids.get(s) ?? '';

  // ---- people ----
  const KINDS: Record<string, string> = { companion: 'صحابي', successor: 'تابعي: تعلّم من الصحابة', scholar: 'عالم', author: 'صاحب كتاب', quran: 'في القرآن' };
  /** a card's source, as a reader can check it: the book and page, and a link to the page where there is one;
   *  the repo's own files and the content's segment ids left out */
  function sourceOf(p: Person): { text: string; urls: string[] }[] {
    return p.source
      .split('؛')
      .map((x) => x.trim())
      .filter((x) => x && !x.includes('src/'))
      .map((x) => ({
        text: x
          .replace(/https?:\/\/\S+/g, '')
          .replace(/\s*\([a-z0-9-]+:[^)]*\)/g, '')
          .replace(/[\s:،]+$/, '')
          .trim(),
        urls: x.match(/https?:\/\/[^\s؛،]+/g) ?? [],
      }));
  }
  /** a source link's words: the Shamela library by name, any other site as the source's link */
  const linkLabel = (url: string) => (/^https?:\/\/(?:www\.)?shamela\.ws\//.test(url) ? 'في المكتبة الشاملة' : 'رابط المصدر');
  /** the people, groups of people and places a sentence marks, for «في هذه الجملة»: each with the card it opens */
  function namesIn(s: Sentence): { id: string; name: string }[] {
    const n = ex.people;
    if (!n) return [];
    const ids = new Set<string>();
    for (const t of parseTokens(s.text)) if (t.kind === 'name') ids.add(t.id);
    return [...ids].flatMap((id) => {
      const [kind, rest = ''] = id.split(':');
      const name = kind === 'community' ? n.communities.get(rest)?.name : kind === 'place' ? n.places.get(rest)?.name : n.byId.get(id)?.name;
      return name ? [{ id, name }] : [];
    });
  }
  const termsIn = (s: Sentence) => [...new Set([...s.text.matchAll(/⟦t:([a-z0-9-]+)⟧/g)].map((m) => m[1]!))].flatMap((id) => ex.term(id) ?? []);

  // ---- words ----
  /** a term whose label is the word, so one card shows both */
  function termFor(groups: GlossGroup[]) {
    const words = new Set(groups.map((g) => normaliseLoose(g.text)));
    return [...ex.terms.values()].find((t) => words.has(normaliseLoose(t.label)));
  }
  /** a point that gives the meaning of one of the run's words as disputed */
  function disputeIn(run: [number, number]) {
    if (!ex.content) return null;
    for (let p = run[0]; p <= run[1]; p++) {
      const d = disputeAt(ex.content, p);
      if (d) return d;
    }
    return null;
  }

  /** a place the Quran names in these words of the verse (places.json `named`), for «عن هذا المكان» */
  function placeIn(run: [number, number]) {
    for (const pl of ex.people?.places.values() ?? []) if (pl.named?.some((n) => n.key === ex.key && n.words[0] <= run[1] && n.words[1] >= run[0])) return pl;
    return null;
  }

  // ---- «الأقسام» ----
  const sections = $derived(
    ex.content
      ? (
          [
            ['points', 'p', ex.content.points],
            ['lessons', 'l', ex.content.lessons],
            ['eloquence', 'e', ex.content.eloquence],
          ] as const
        ).filter((x) => x[2].length)
      : [],
  );
  function go(e: MouseEvent, id: string) {
    e.preventDefault();
    open = false;
    void jump(ex, id);
  }
  const at = (key: 'scale' | 'quranScale') => Math.max(0, SCALES.indexOf(settings[key] as (typeof SCALES)[number]));
  const dark = $derived(resolvedTheme(settings.theme) === 'dark');

  const title = $derived.by((): string => {
    const c: Card = card;
    switch (c.kind) {
      case 'quotes':
        return c.sentence.cites.length === 1 ? 'نصّ الكتاب' : 'نصوص الكتب';
      case 'answer':
        return 'نصوص هذه الإجابة';
      case 'person':
        return ex.people?.byId.get(c.id) ? honored(ex.people.byId.get(c.id)!.full, ex.people.byId.get(c.id)) : (c.tapped ?? '');
      case 'holders':
        return 'مَن هؤلاء؟';
      case 'book':
        return bookById.get(c.id)?.title ?? '';
      case 'term':
        return c.term.label;
      case 'word':
        return 'معنى الكلمة';
      case 'device':
        return deviceById.get(c.id)?.label ?? '';
      case 'sections':
        return 'الأقسام';
      case 'community':
        return community?.name ?? '';
      case 'place':
        return place?.name ?? '';
      case 'story':
        return story?.title ?? '';
      case 'explainer':
        return explainer?.title ?? '';
      default:
        return '';
    }
  });
</script>

{#snippet quotes(list: Cite[], sentence: Sentence | null, firsts: Set<Cite>, tkh: Set<Cite> = firstTakhrij(list))}
  <ul class="quotes">
    {#each list as cite, i (i)}
      {const q = $derived(quoteOf(cite))}
      {const first = $derived(firsts.has(cite))}
      {const ed = $derived(q.seg?.unprinted ?? (first ? (q.book?.printing ?? '') : ''))}
      <li>
        <blockquote class="quote"><BookText text={q.text} takhrij={q.takhrij ? [{ start: 0, end: q.text.length }] : []} /></blockquote>
        <!-- «جامع البيان عن تأويل آي القرآن» للطبري, then «المجلد ٥، الصفحة ٣٨٦» on its own line (a long name wraps
             inside its button, and the place after it would start a line with its comma), then «طبعة مؤسسة الرسالة»:
             the whole name, wrapped rather than cut short -->
        <p class="src">
          <b>
            {#if q.book}{@render bookBtn(q.book.id, q.name)}{:else}{q.name}{/if}
          </b>{#if q.vp}<span class="sr-only">{'، '}</span><span class="vp">{q.vp}</span>{/if}
          {#if q.seg?.section || ed}<span class="title">
              {[q.seg?.section && `قسم «${q.seg.section}»`, ed].filter(Boolean).join('، ')}
            </span>{/if}
          {#if first && q.book?.gist}<span class="title">{q.book.gist}</span>{/if}
          {#if tkh.has(cite)}<span class="title" data-takhrij-note>{ADDITION_NOTE}</span>{/if}
          {#if sentence && q.inText}
            <button type="button" class="to" onclick={() => reveal(idOf(sentence), sentence, cite.seg)}>اعرضه في الكتاب</button>
          {/if}
        </p>
      </li>
    {/each}
  </ul>
{/snippet}

{#snippet bookBtn(id: string, label: string)}
  <button type="button" class="bk" onclick={(e) => ex.show({ kind: 'book', id }, e.currentTarget)}>{label}</button>
{/snippet}

{#snippet personCard(p: Person, heading: 'h2' | 'h3', tapped?: string)}
  {const books = $derived(p.kind === 'author' && bookById.has(p.id) ? [bookById.get(p.id)!] : [])}
  {#if heading === 'h3' || (tapped && tapped !== p.full) || KINDS[p.kind]}
    <p class="cx-from">
      {#if tapped && tapped !== p.full}<span class="cx-tap">{tapped}</span>{/if}{#if KINDS[p.kind]}<span class="cx-kind">{KINDS[p.kind]}</span>{/if}
    </p>
  {/if}
  {#if heading === 'h3'}<h3 class="cx-h">{honored(p.full, p)}</h3>{/if}
  <!-- a card may quote a verse (⟦s:a:w-w⟧), drawn from the mushaf data like the explanation's; plain: no buttons -->
  {#key quotedLoaded}<p class="cx-line"><Rich text={p.card} plain /></p>{/key}
  {#if books.length}
    <p class="cx-rel"><span class="quiet">كتابه الذي يُؤخذ منه الشرح:</span> «{@render bookBtn(books[0]!.id, books[0]!.title)}»</p>
  {/if}
  <p class="sh-note cx-note">
    {#if sourceOf(p).length}
      تعريف قصير بعبارة الذكاء الاصطناعي، من:
      {#each sourceOf(p) as s, i (i)}{#if i}{'؛ '}{/if}{s.text}{#each s.urls as url (url)}{' '}<a href={url} target="_blank" rel="noopener noreferrer">
            {linkLabel(url)}
          </a>{/each}{/each}
    {:else}
      <!-- an author's card made from the library's own record of the book (books.ts), as the method page shows it -->
      تعريف قصير بعبارة الذكاء الاصطناعي، من بيانات كتابه في صفحة «كيف كُتب الشرح».
    {/if}
  </p>
{/snippet}

<!-- a card's own sentences (a group of people, a place, a story), each with the books' words it was taken from -->
{#snippet cited(list: Sentence[])}
  {const firsts = $derived(firstOfBook(list.flatMap((x) => x.cites)))}
  <p class="sh-note">كل جملة بعبارة الذكاء الاصطناعي، وتحتها نصوص الكتب التي أُخذت منها بحروفها.</p>
  {#each list as x, i (i)}
    <div class="ans-s">
      <p class="sh-text"><Rich text={x.text} /></p>
      {@render quotes(x.cites, null, firsts)}
    </div>
  {/each}
{/snippet}

<Sheet
  bind:open
  {title}
  onback={stepBack}
  tall={card.kind === 'answer' ||
    card.kind === 'holders' ||
    card.kind === 'sections' ||
    card.kind === 'community' ||
    card.kind === 'place' ||
    card.kind === 'story' ||
    card.kind === 'explainer'}
>
  <div class="cards" bind:this={body}>
    {#if card.kind === 'quotes'}
      {const one = $derived(card.sentence.cites.length === 1)}
      <p class="sh-note">
        الجملة بعبارة الذكاء الاصطناعي، و{one ? 'هذا نصّ الكتاب الذي أُخذت منه بحروفه' : 'هذه نصوص الكتب التي أُخذت منها بحروفها'}.
      </p>
      {#if card.sentence.words && ex.a}<p class="sh-words" lang="ar">{verseWords(card.sentence.words[0], card.sentence.words[1])}</p>{/if}
      {@render quotes(card.sentence.cites, card.sentence, firstOfBook(card.sentence.cites))}
    {:else if card.kind === 'answer'}
      {const firsts = $derived(firstOfBook(card.groups.flatMap((g) => g.sentences.flatMap((x) => x.cites))))}
      {const tkhs = $derived(firstTakhrij(card.groups.flatMap((g) => g.sentences.flatMap((x) => x.cites))))}
      <p class="sh-q"><Rich text={card.q} plain /></p>
      <p class="sh-note">كل جملة بعبارة الذكاء الاصطناعي، وتحتها نصوص الكتب التي أُخذت منها بحروفها.</p>
      {#each card.groups as g, gi (gi)}
        {#if g.label}<h3 class="g-label">{ar(gi)}. <Rich text={g.label} plain /></h3>{/if}
        {#each g.sentences as s, si (si)}
          {const terms = $derived(termsIn(s))}
          {const names = $derived(namesIn(s))}
          <div class="ans-s">
            <p class="sh-text"><Rich text={s.text} /></p>
            {#if terms.length || names.length}
              <p class="ans-names">
                في هذه الجملة:
                {#each terms as t, k (t.id)}{const [lead, waw] = $derived(andSplit(k, terms.length + names.length))}{lead}<span class="and">
                    {waw}<button type="button" onclick={(e) => ex.show({ kind: 'term', term: t }, e.currentTarget)}>
                      {t.label}
                    </button>
                  </span>{/each}{#each names as p, k (p.id)}{const [lead, waw] = $derived(andSplit(terms.length + k, terms.length + names.length))}{lead}<span
                    class="and"
                  >
                    {waw}<button type="button" onclick={(e) => ex.show(ex.people!.card(p.id), e.currentTarget)}>
                      {p.name}
                    </button>
                  </span>{/each}
              </p>
            {/if}
            {@render quotes(s.cites, s, firsts, tkhs)}
          </div>
        {/each}
      {/each}
    {:else if card.kind === 'person'}
      {const p = $derived(ex.people?.byId.get(card.id))}
      {#if p}{@render personCard(p, 'h2', card.tapped)}{:else}<p class="sh-note">لم يُكتب تعريفه بعد.</p>{/if}
    {:else if card.kind === 'holders'}
      <p class="sh-q"><Rich text={card.label} plain /></p>
      <ul class="cx-list">
        {#each card.holders as h, i (i)}
          {const book = $derived(bookHolder(h))}
          {const p = $derived(book ? null : ex.people?.holder(h))}
          {const group = $derived(p || book ? undefined : ex.holderTerm(h))}
          <li>
            {#if book}
              <!-- a holder that means a committee's book (titles.ts bookHolder) is the book, not a person -->
              <h3 class="cx-h">{bookById.get(book)?.title ?? book}</h3>
              <p class="cx-line">كتاب كتبته لجنة من العلماء، وليس قول رجل واحد.</p>
              <p class="cx-rel">{@render bookBtn(book, 'عن الكتاب')}</p>
            {:else if p}
              {@render personCard(p, 'h3', h)}
            {:else if group}
              <h3 class="cx-h">{h}</h3>
              <p class="cx-line">
                {#each group.definition as s, j (j)}<Rich text={s.text} />{' '}{/each}
              </p>
              <p class="cx-rel">
                <button type="button" class="bk" onclick={(e) => ex.show({ kind: 'term', term: group }, e.currentTarget)}>نصوص الكتب</button>
              </p>
            {:else}
              <h3 class="cx-h">{h}</h3>
              <p class="sh-note">لم يُكتب تعريفه بعد.</p>
            {/if}
          </li>
        {/each}
      </ul>
    {:else if card.kind === 'book'}
      {const b = $derived(bookById.get(card.id))}
      {const author = $derived(ex.people?.byId.get(card.id))}
      {#if b}
        <!-- the sheet's heading is the book's full title, so nothing here repeats it -->
        <p class="cx-from"><span class="cx-kind">كتاب</span></p>
        <p class="cx-line">{b.about}</p>
        <dl class="cx-meta">
          <div>
            <dt>المؤلف</dt>
            <dd>
              {#if author}<button type="button" class="hd" onclick={(e) => ex.show({ kind: 'person', id: author.id }, e.currentTarget)}>
                  {b.author}
                </button>{:else}{b.author}{/if}{#if b.died}<span class="quiet">، توفي سنة {ar(b.died)} للهجرة</span>{/if}
            </dd>
          </div>
          {#if b.abridgedBy}
            <div>
              <dt>اختصره</dt>
              <dd>{b.abridgedBy}</dd>
            </div>
          {/if}
          <div>
            <dt>يُؤخذ منه</dt>
            <dd>{rolesText(b.roles)}</dd>
          </div>
          <div>
            <dt>الطبعة</dt>
            <dd>
              {b.edition}{#if b.editionNote}<span class="quiet ed-note" data-edition-note>{' '}{b.editionNote}</span>{/if}
            </dd>
          </div>
        </dl>
        {#if b.note}<p class="sh-note cx-note">{b.note}</p>{/if}
      {/if}
    {:else if card.kind === 'term'}
      {const cites = $derived(card.term.definition.flatMap((s) => s.cites))}
      <!-- a glossary definition may rest on a book's page where no tafsir book defines the term (D92) -->
      {const pages = $derived(card.term.definition.flatMap((s) => ('quotes' in s ? s.quotes : undefined) ?? []))}
      <p class="sh-text">
        {#each card.term.definition as s, i (i)}<Rich text={s.text} />{' '}{/each}
      </p>
      <p class="sh-note">
        التعريف بعبارة الذكاء الاصطناعي، و{cites.length + pages.length === 1 ? 'هذا نصّ الكتاب الذي أُخذ منه بحروفه' : 'هذه نصوص الكتب التي أُخذ منها بحروفها'}.
      </p>
      {#if cites.length}{@render quotes(cites, null, firstOfBook(cites))}{/if}
      {#if pages.length}
        <ul class="quotes">
          {#each pages as d, j (j)}
            <li>
              <blockquote class="quote">{d.quote}</blockquote>
              <p class="src">{defSource(d)}</p>
            </li>
          {/each}
        </ul>
      {/if}
    {:else if card.kind === 'word'}
      {const groups = $derived(glossesIn(ex.hardWords, card.run))}
      {const dispute = $derived(disputeIn(card.run))}
      {const term = $derived(termFor(groups))}
      {const placeAt = $derived(placeIn(card.run))}
      {#each groups as g, i (i)}
        <p class="sh-words" lang="ar">{verseWords(g.words[0], g.words[1])}</p>
        <ul class="quotes">
          {#each g.glosses as gl, j (j)}
            <li>
              <blockquote class="quote">{gl.gloss}</blockquote>
              <!-- each book once, by its full title and author (titles.ts `bookName`) -->
              <p class="src">
                {#each gl.books as b, k (b)}{const [lead, waw] = $derived(andSplit(k, gl.books.length))}{lead}<span class="and">
                    {waw}<b>{@render bookBtn(b, bookName(b))}</b>
                  </span>{/each}
              </p>
            </li>
          {/each}
        </ul>
      {/each}
      {#if dispute}
        <p class="dispute">
          في معناها أكثر من قول.
          <button
            type="button"
            onclick={() => {
              open = false;
              void jump(ex, dispute.id);
            }}
          >
            اعرض الأقوال
          </button>
        </p>
      {/if}
      {#if placeAt}
        <p class="dispute">
          <button type="button" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'place', id: placeAt.id }, e.currentTarget)}>
            عن هذا المكان<span class="arr" aria-hidden="true">←</span>
          </button>
        </p>
      {/if}
      {#if term}
        <div class="ans-s">
          <h3 class="cx-h">{term.label}</h3>
          <p class="sh-text">
            {#each term.definition as s, i (i)}<Rich text={s.text} />{' '}{/each}
          </p>
          <p class="sh-note">التعريف بعبارة الذكاء الاصطناعي، من كتب العلماء.</p>
        </div>
      {/if}
      <p class="sh-note">معنى الكلمة من كتب معاني الكلمات، بحروفها.</p>
    {:else if card.kind === 'device'}
      {const d = $derived(deviceById.get(card.id))}
      {#if d}
        {const def = $derived(d.definition)}
        {const by = $derived(def ? bookById.get(def.book) : undefined)}
        <p class="cx-from"><span class="cx-kind">اسم أسلوب</span></p>
        {#key quotedLoaded}<p class="cx-line"><Rich text={d.plain} plain /></p>{/key}
        <p class="sh-note cx-note">
          الشرح أعلاه بعبارة الذكاء الاصطناعي{def && by ? `، والتعريف تحته من كلام ${by.by ?? by.author} بحروفه` : ''}. واسم الأسلوب زيادة لمن يريده، ويُفهم
          الجواب دونه. واختاره {appNamePlain} ليجد القارئ مواضعه الأخرى في الفهرس.
        </p>
        {#if def && by}
          <details class="cx-def">
            <summary><span class="grow">تعريفه عند {by.by ?? by.author}</span><Icon name="down" /></summary>
            <ul class="quotes">
              <li>
                <blockquote class="quote">{def.quote}</blockquote>
                <p class="src"><b>{by.by ?? by.author}</b>، «{by.title}»، {volPage(undefined, def.page)}</p>
              </li>
            </ul>
          </details>
        {/if}
      {/if}
    {:else if card.kind === 'community'}
      {#if community}
        {@render cited(community.card)}
        {const at = $derived(groupOf('community', community.id))}
        {#if at}
          <h3 class="cx-h2">آيات تتحدث عنهم في {surahsOf(at.rows.map((r) => r.key))} ({ar(at.rows.length)})</h3>
          <ul class="cx-verses">
            {#each at.rows as r, i (i)}
              {const v = $derived(parseKey(r.key))}
              <li>
                <a href={listVerse(r.key, 'community', at.g, r.point)} aria-current={r.key === ex.key ? 'page' : undefined}>{verseRef(v.s, v.a)}</a>
              </li>
            {/each}
          </ul>
        {/if}
      {:else}
        <p class="sh-note">لم يُكتب التعريف بهم بعد.</p>
      {/if}
    {:else if card.kind === 'place'}
      {#if place}
        {@render cited(place.card)}
        {#if place.disputed}
          {const d = $derived(place.disputed)}
          {const v = $derived(parseKey(d.key))}
          <p class="dispute">
            <a href="/{v.s}/{v.a}#{d.point}" onclick={(e) => toPoint(e, d.key, d.point)}>
              اختلف العلماء في تحديد هذا المكان<span class="arr" aria-hidden="true">←</span>
            </a>
          </p>
        {/if}
        <!-- each verse that names it, with the words it is named by there -->
        {const keys = $derived([...new Set((place.named ?? []).map((n) => n.key))])}
        {#if keys.length}
          <h3 class="cx-h2">آيات {surahsOf(keys)} التي فيها اسم هذا المكان ({ar(keys.length)})</h3>
          <ul class="cx-named">
            {#each keys as key (key)}
              {const v = $derived(parseKey(key))}
              <li>
                <a href="/{v.s}/{v.a}" aria-current={key === ex.key ? 'page' : undefined}>{verseRef(v.s, v.a)}</a><span class="quiet">:</span>
                {#each (place.named ?? []).filter((n) => n.key === key) as n, j (j)}{j ? '، ' : ' '}<span class="qr" lang="ar">
                    <span class="orn">﴿</span>{namedWords(n.key, n.words)}<span class="orn">﴾</span>
                  </span>{/each}
              </li>
            {/each}
          </ul>
        {/if}
      {:else}
        <p class="sh-note">لم يُكتب التعريف بهذا المكان بعد.</p>
      {/if}
    {:else if card.kind === 'story'}
      {#if story}
        <p class="cx-from"><span class="cx-kind">قصة في {storyRange(story.from, story.to)}</span></p>
        {@render cited(story.intro)}
        {#if story.people.some((id) => ex.people?.byId.has(id))}
          <p class="cx-rel">
            <span class="quiet">فيها:</span>
            {#each story.people.flatMap((id) => ex.people?.byId.get(id) ?? []) as pp, k (pp.id)}{const [lead, waw] = $derived(
                andSplit(k, story.people.length),
              )}{lead}<span class="and">
                {waw}<button type="button" class="hd" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'person', id: pp.id }, e.currentTarget)}>
                  {honored(pp.name, pp)}
                </button>
              </span>{/each}
          </p>
        {/if}
        {const at = $derived(groupOf('story', story.id))}
        {#if at}
          <h3 class="cx-h2">آيات القصة</h3>
          <ul class="cx-verses">
            {#each at.rows as r, i (i)}
              {const v = $derived(parseKey(r.key))}
              <li>
                <a href={listVerse(r.key, 'story', at.g, r.point)} aria-current={r.key === ex.key ? 'page' : undefined}>{verseRef(v.s, v.a)}</a>
              </li>
            {/each}
          </ul>
        {/if}
      {:else}
        <p class="sh-note">لم تُكتب هذه القصة بعد.</p>
      {/if}
    {:else if card.kind === 'explainer'}
      {#if explainer}
        <p class="sh-note">الجواب بعبارة الذكاء الاصطناعي، وتحت كل جملة كلام العالم الذي بُنيت عليه بحروفه.</p>
        {#each explainer.body as x, i (i)}
          <div class="ans-s">
            {#key quotedLoaded}<p class="sh-text"><Rich text={x.text} /></p>{/key}
            <ul class="quotes">
              {#each x.quotes as d, j (j)}
                <li>
                  <blockquote class="quote">{d.quote}</blockquote>
                  <p class="src">{defSource(d)}</p>
                </li>
              {/each}
            </ul>
          </div>
        {/each}
      {/if}
    {:else if card.kind === 'sections'}
      <div class="sec-list">
        {#each sections as [id, prefix, list] (id)}
          <h3>{HEADINGS[id]}</h3>
          <ul>
            {#each order(list) as i (i)}
              <li>
                <a href="#{prefix}{i}" onclick={(e) => go(e, `${prefix}${i}`)}>
                  <span><Rich text={list[i]!.q} plain /></span>{#if list[i]!.views}<span class="quiet">
                      {SCHOLARS_HOLD(viewsLabel(list[i]!.views!.length))}
                    </span>{/if}
                </a>
              </li>
            {/each}
          </ul>
        {/each}
        <h3>وفي الآية أيضًا</h3>
        <ul>
          {#if ex.hardWords.length}<li><a href="#h-words" onclick={(e) => go(e, 'h-words')}><span>معاني الكلمات</span></a></li>{/if}
          {#if ex.content?.connections.verses.length}<li><a href="#h-links" onclick={(e) => go(e, 'h-links')}><span>آيات استشهد بها العلماء</span></a></li>{/if}
          {#if ex.segments.length}<li><a href="#h-originals" onclick={(e) => go(e, 'h-originals')}><span>نصوص الكتب</span></a></li>{/if}
        </ul>
      </div>
      <div class="sheet-set">
        {#each [['scale', 'حجم خط الشرح'], ['quranScale', 'حجم خط القرآن']] as const as [key, label] (key)}
          <p class="set-h">{label}</p>
          <div class="stepper">
            <button type="button" class="btn sm" disabled={at(key) <= 0} onclick={() => (settings[key] = SCALES[at(key) - 1]!)}>أصغر</button>
            <span class="size-dots" aria-hidden="true">
              {#each SCALES as _, i (i)}<i class={{ on: i === at(key) }} style:height="{6 + i * 2}px"></i>{/each}
            </span>
            <button type="button" class="btn sm" disabled={at(key) >= SCALES.length - 1} onclick={() => (settings[key] = SCALES[at(key) + 1]!)}>أكبر</button>
            <span class="size-pc" aria-live="polite">{ar(Math.round(settings[key] * 100))}٪</span>
          </div>
        {/each}
        <button type="button" class="tool theme" aria-pressed={dark} onclick={() => (settings.theme = dark ? 'light' : 'dark')}>
          <Icon name="theme" /><span>الوضع الداكن</span>
        </button>
      </div>
    {/if}
  </div>
  {#snippet foot()}
    {#if card.kind === 'device'}<a class="btn" href="/fihris?by=device&d={card.id}">مواضعه في الفهرس</a>{/if}
    {#if card.kind === 'book'}<a class="btn" href="/method">كل الكتب</a>{/if}
    {#if ex.cards.length > 1}<button type="button" class="btn" onclick={stepBack}>رجوع</button>{/if}
    <button type="button" class="btn" onclick={() => (open = false)}>إغلاق</button>
  {/snippet}
</Sheet>

<style>
  .cards {
    padding-block-end: 4px;
  }
  .sh-note {
    margin-block-start: 4px;
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
    line-height: 1.75;
  }
  .sh-q {
    font-size: calc(1rem * var(--r));
    font-weight: 600;
    line-height: 1.7;
  }
  .sh-text {
    margin-block-start: 12px;
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.85;
    font-weight: var(--body-w);
    color: var(--ink-own);
  }
  .sh-words {
    margin-block-start: 10px;
    font-family: var(--quran);
    font-size: min(calc(1.5rem * var(--q)), 100cqi / 5.2);
    line-height: 2;
    word-spacing: var(--q-space);
  }
  .quotes {
    margin-block-start: 14px;
  }
  .quotes > li + li {
    margin-block-start: 18px;
  }
  /* the quote: the book's own words; the red rule beside it marks the exact words */
  .quote {
    font-family: var(--read);
    font-size: calc(1.125rem * var(--r));
    line-height: 2;
    padding-inline-start: 14px;
    border-inline-start: 2px solid var(--red);
  }
  .src {
    margin-block-start: 6px;
    padding-inline-start: 16px;
    font-size: calc(0.875rem * var(--r));
    line-height: 1.6;
  }
  .src b {
    font-weight: 700;
  }
  .vp {
    display: block;
  }
  .title {
    display: block;
    color: var(--ink-2);
    font-size: calc(0.8125rem * var(--r));
  }
  .to {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    color: var(--ink-2);
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 5px;
  }
  .bk,
  .hd {
    display: inline-block;
    padding-block: 10px;
    margin-block: -10px;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
    border-radius: 2px;
  }
  .g-label {
    margin-block-start: 18px;
    font-size: calc(0.9375rem * var(--r));
    font-weight: 700;
    color: var(--ink-2);
  }
  .ans-s {
    margin-block-start: 16px;
    padding-block-start: 14px;
    border-block-start: 1px solid var(--line);
  }
  .ans-names {
    margin-block-start: 6px;
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
  }
  .ans-names button,
  .dispute button,
  .dispute a {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    padding-inline: 4px;
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
  }
  .dispute {
    margin-block-start: 14px;
    padding: 4px 12px;
    border-radius: var(--r-s);
    background: var(--wash);
    color: var(--ink-2);
    font-size: calc(0.9375rem * var(--r));
  }
  /* the card family: what was tapped and what it is, the one plain line, then what links on */
  .cx-from {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
    margin-block-end: 2px;
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
  }
  .cx-tap {
    color: var(--ink);
    font-weight: 600;
  }
  .cx-kind:not(:first-child)::before {
    content: '·';
    margin-inline-end: 8px;
    color: var(--line-strong);
  }
  .cx-h2 {
    margin-block-start: 20px;
    font-size: calc(0.9375rem * var(--r));
    font-weight: 700;
  }
  .cx-verses {
    display: flex;
    flex-wrap: wrap;
    gap: 0 14px;
    margin-block-start: 2px;
    font-size: calc(0.9375rem * var(--r));
  }
  .cx-verses a {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 5px;
  }
  .cx-verses a[aria-current] {
    color: var(--ink-2);
    text-decoration: none;
  }
  .cx-named {
    margin-block-start: 2px;
  }
  .cx-named li {
    min-block-size: 44px;
  }
  .cx-named a {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    font-size: calc(0.9375rem * var(--r));
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 5px;
  }
  .cx-named a[aria-current] {
    color: var(--ink-2);
    text-decoration: none;
  }
  .cx-named .qr {
    font-family: var(--quran);
    font-size: min(calc(1.375rem * var(--q)), 100cqi / 5.2);
    line-height: 2;
    word-spacing: var(--q-space);
  }
  .cx-named .orn {
    font-family: var(--ui);
    font-size: 0.8em;
    font-weight: 600;
  }
  .arr {
    margin-inline-start: 0.3em;
    color: var(--ink-2);
  }
  .cx-h {
    font-size: calc(1.0625rem * var(--r));
    font-weight: 700;
  }
  .cx-line {
    margin-block-start: 8px;
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.85;
    font-weight: var(--body-w);
  }
  .cx-rel {
    margin-block-start: 12px;
    font-size: calc(0.9375rem * var(--r));
    line-height: 2;
  }
  .cx-note {
    margin-block-start: 14px;
  }
  .cx-note a {
    color: var(--ink-2);
  }
  .cx-meta {
    display: grid;
    gap: 6px;
    margin-block-start: 12px;
    font-size: calc(0.875rem * var(--r));
    line-height: 1.7;
  }
  .cx-meta > div {
    display: grid;
    grid-template-columns: 5.5em 1fr;
    gap: 12px;
  }
  :global(.big-text) .cx-meta > div {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .cx-meta dt {
    color: var(--ink-2);
  }
  .cx-list > li + li {
    margin-block-start: 18px;
    padding-block-start: 16px;
    border-block-start: 1px solid var(--line);
  }
  .cx-list {
    margin-block-start: 14px;
  }
  .cx-def {
    margin-block-start: 10px;
    border-block-start: 1px solid var(--line);
  }
  .cx-def > summary {
    display: flex;
    align-items: center;
    gap: 8px;
    min-block-size: 48px;
    cursor: pointer;
    font-size: 0.9375rem;
    font-weight: 600;
    list-style: none;
  }
  .cx-def > summary::-webkit-details-marker {
    display: none;
  }
  .grow {
    flex: 1;
  }
  .cx-def > summary > :global(svg) {
    inline-size: 20px;
    block-size: 20px;
    color: var(--ink-2);
    transition: rotate 200ms var(--ease-spatial);
  }
  .cx-def[open] > summary > :global(svg) {
    rotate: 180deg;
  }
  .cx-def .quotes {
    margin-block-start: 0;
    padding-block-end: 6px;
  }
  /* «الأقسام»: the questions of this verse, then the text sizes and the theme */
  .sec-list h3 {
    margin-block-start: 14px;
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--ink-2);
  }
  .sec-list a {
    display: flex;
    align-items: center;
    min-block-size: 44px;
    padding: 6px 8px;
    margin-inline: -8px;
    border-radius: var(--r-s);
    font-size: calc(0.9375rem * var(--r));
    font-weight: 600;
    line-height: 1.6;
    text-decoration: none;
  }
  .sec-list a .quiet {
    margin-inline-start: auto;
    padding-inline-start: 8px;
    font-weight: 500;
    font-size: 0.8125rem;
    white-space: nowrap;
  }
  @media (hover: hover) {
    .sec-list a:hover {
      background: var(--wash);
    }
  }
  .sheet-set {
    display: grid;
    gap: 10px;
    margin-block-start: 18px;
    padding-block-start: 14px;
    border-block-start: 1px solid var(--line);
  }
  .set-h {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--ink-2);
  }
  .stepper {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
  }
  .size-dots {
    display: flex;
    align-items: flex-end;
    gap: 3px;
  }
  .size-dots i {
    inline-size: 4px;
    border-radius: 1px;
    background: var(--line-strong);
  }
  .size-dots i.on {
    background: var(--ink);
  }
  .size-pc {
    font-size: 0.875rem;
    color: var(--ink-2);
  }
  .theme {
    justify-self: start;
  }
</style>
