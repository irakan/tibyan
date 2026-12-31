<script lang="ts">
  // Questions and their answers (D25, D68, spec §5). Each is a <details>: the question in an h3 inside the summary,
  // the tag on its own line under it, the chevron; at least 52 px, one tab stop. A long verse starts with every
  // question closed (fold.ts); find-in-page still opens them. A reason for revelation comes first.
  // A disagreement says how many views the scholars hold («للعلماء فيها قولان»); from three views a numbered map of them comes first,
  // each row a jump to its view; from five, each view's body folds under its label. Each view says who held it
  // («قال به», the names tappable but not dotted, then «مَن هؤلاء؟») and who chose it («اختاره»). Every answer ends
  // with its source line. An introduction's points (fold: false) stay open, under the page's h1 (level 2).
  // Someone or something the Quran leaves unnamed (knowledge-layer spec K5): the tag «لم يسمّه القرآن», the answer first
  // (the point's own sentences), then the identifications reported, folded under «الأقوال التي رُويت في تعيينه (٦)».
  // A report from the books of the Jews and Christians carries «منقول من كتب اليهود والنصارى» (K6): beside a view's
  // label when the whole view is one, after the sentences that are (Marked.svelte).
  import Icon from '../components/Icon.svelte';
  import { explainers, type ExplainerId } from '../content/explainers.ts';
  import { ISR_TAG, SCHOLARS_HOLD, UNNAMED_FOLD, UNNAMED_TAG } from '../content/labels.ts';
  import type { Point, Sentence, View } from '../content/schema.ts';
  import { bookHolder, titles } from '../content/titles.ts';
  import { ar } from '../text/arabic.ts';
  import { jump, setOpen } from './fold.ts';
  import { reasonTag } from './glance.ts';
  import { honored } from './names.ts';
  import { andList, andSplit } from '../text/lists.ts';
  import Marked from './Marked.svelte';
  import { heldAndChosen, order, pointSentences, viewsLabel } from './point.ts';
  import Prose from './Prose.svelte';
  import Rich from './Rich.svelte';
  import SrcLine from './SrcLine.svelte';
  import { settled } from '../settled.svelte.ts';
  import { useExplain } from './state.svelte.ts';

  let {
    list,
    prefix,
    fold = true,
    level = 3,
  }: {
    list: Point[];
    prefix: string;
    fold?: boolean;
    /** the level of a question's heading: under a section's h2 (an explanation), or right under the page's h1 (an introduction) */
    level?: 2 | 3;
  } = $props();
  const ex = useExplain();
  const shown = $derived(order(list));
  /** the devices' code, asked for when one of these points names a device */
  const devicesCode = settled(() => (list.some((p) => p.device?.length) ? import('./Devices.svelte') : null));

  /** what a closed question says under it: only what its heading does not say, and only what the point's own cited
   *  sentences bear out. That the Quran leaves it unnamed (the point leads with the cited «لم يسمِّ الله…»), and how
   *  many views the scholars hold (each view below with who held it). Never the point's kind: «سبب نزول الآية» under
   *  «ما الحادثة التي نزلت الآية بسببها؟» and «قراءة أخرى» under «هل في … قراءة أخرى؟» say the heading again, and «حكم
   *  شرعي» was the writer's own sorting of a lesson, from no book. The glance line and «فهرس» still find those points. */
  function tag(p: Point): string {
    if (p.unnamed) return UNNAMED_TAG[p.unnamed];
    if (p.views?.length) return SCHOLARS_HOLD(viewsLabel(p.views.length));
    return '';
  }
  const GLOSS: Partial<Record<Point['kind'], string>> = {
    reason: 'ما رُوي في الحادثة التي نزلت الآية بسببها، وما قاله العلماء في صحة روايته.',
    reading: 'قراءة أخرى صحيحة للآية، غير القراءة المكتوبة في أكثر المصاحف اليوم.',
  };
  /** a holder that means a committee's book (titles.ts bookHolder: «الميسر» is «التفسير الميسر») held the view as a book,
   *  not a person: said after the people, as «ومن الكتب: «التفسير الميسر»» (alone: «قال به «التفسير الميسر»»); a book's
   *  title is always in «» */
  const people = (v: View) => v.holders.filter((h) => !bookHolder(h));
  /** the books among a view's holders */
  const booksOf = (v: View) => [...new Set(v.holders.map(bookHolder).filter((b) => b !== undefined))];
  /** what the holder says after the name («في رواية», «في قول قديم»): never dropped, or one scholar would stand on
   *  both sides of a question with nothing to say why */
  const also = (h: string) => {
    const q = ex.people?.qualifier(h);
    return q ? ` ${q}` : '';
  };
  /** a holder as the app writes the person: the card's name («ابن عباس» for «عبد الله بن عباس»), else as given */
  const named = (h: string) => {
    const p = ex.people?.holder(h);
    return p ? p.name + also(h) : h;
  };
  /** the same, with the card's honorific after the name (holder lines; the map's rows stay bare) */
  const honoredName = (h: string) => {
    const p = ex.people?.holder(h);
    return p ? honored(p.name, p) + also(h) : h;
  };
  /** the person alone, with the honorific and without what the holder said after the name */
  const personOnly = (h: string) => {
    const p = ex.people?.holder(h);
    return p ? honored(p.name, p) : h;
  };
  /** whether two names are one person: the same words, or the same card */
  const samePerson = (a: string, b: string) => {
    if (a === b) return true;
    const x = ex.people?.holder(a);
    return !!x && x.id === ex.people?.holder(b)?.id;
  };
  /** the view's one holder when that person also chose it (never a book): said once */
  const sole = (v: View) => (people(v).length === v.holders.length ? heldAndChosen(v, samePerson) : null);
  /** a view in the map: its first two holders, «وغيرهما» after them */
  function holderShort(v: View): string {
    const ps = people(v);
    if (ps.length) return `${andList(ps.slice(0, 2).map(named))}${ps.length > 2 ? ' وغيرهما' : ''}`;
    const books = booksOf(v);
    return books.length ? andList(books.map((b) => titles[b]!.title)) : 'قولٌ لم يُسمَّ قائله';
  }
  /** holders under two or more views of one point: one note after the map */
  function underMany(p: Point): string[] {
    // one person, whatever the wording: «مالك في رواية» and «مالك في الرواية الأخرى» are Malik twice
    const count = new Map<string, { h: string; n: number }>();
    for (const v of p.views ?? [])
      for (const k of new Set(people(v).map((h) => ex.people?.holder(h)?.id ?? h))) {
        const h = people(v).find((x) => (ex.people?.holder(x)?.id ?? x) === k)!;
        count.set(k, { h: count.get(k)?.h ?? h, n: (count.get(k)?.n ?? 0) + 1 });
      }
    return [...count.values()].filter((c) => c.n >= 2).map((c) => c.h);
  }
  const preferredAll = (p: Point) => (p as Point & { preferredAll?: string[] }).preferredAll ?? [];

  /** the explainer card a point raises (explainers.ts): the one it names (`explainer`); what is left unnamed; a reconciling of texts that seem to
   *  conflict (the point says what it sets its verse against, `against`, as the «فهرس» list reads it); a ruling lifted */
  function explainerOf(p: Point): ExplainerId | null {
    if (p.explainer) return p.explainer;
    if (p.unnamed) return 'unnamed';
    if (p.against) return 'conflict';
    return p.lists?.includes('abrogation') ? 'naskh' : null;
  }
  const explainerTitle = (id: ExplainerId) => explainers.find((x) => x.id === id)?.title ?? '';

  function toggled(d: HTMLDetailsElement, id: string) {
    if (d.open === !!ex.opened[id]) return; // set from the state (open all, a jump): nothing to do
    setOpen(ex, [id], d.open);
  }
  function go(e: MouseEvent, id: string) {
    e.preventDefault();
    void jump(ex, id);
  }
</script>

{#each shown as i (i)}
  {const p = $derived(list[i]!)}
  {const id = $derived(`${prefix}${i}`)}
  {#if fold}
    <details class="pt" {id} open={ex.opened[id]} ontoggle={(e) => toggled(e.currentTarget, id)}>
      <summary>
        <span class="qh">
          <svelte:element this={`h${level}`} class="q"><Rich text={p.q} plain /></svelte:element>
          {#if tag(p)}<span class="tag">{tag(p)}</span>{/if}
        </span>
        <Icon name="down" />
      </summary>
      <!-- the bodies of closed questions come a frame after the questions (which fill the first screen), or at once when opened -->
      {#if ex.rest || ex.opened[id]}<div class="body">{@render body(p, id)}</div>{/if}
    </details>
  {:else}
    <section class="pt open" {id}>
      <svelte:element this={`h${level}`} class="q"><Rich text={p.q} /></svelte:element>
      {#if tag(p)}<span class="tag">{tag(p)}</span>{/if}
      <div class="body">{@render body(p, id)}</div>
    </section>
  {/if}
{/each}

{#snippet names(list: string[])}
  {#each list as h, k (k)}{const card = $derived(ex.people?.holder(h))}{const group = $derived(card ? undefined : ex.holderTerm(h))}{const [lead, waw] =
      $derived(andSplit(k, list.length))}{lead}{#if card}<span class="and">
        {waw}<button type="button" class="hd" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'person', id: card.id, tapped: h }, e.currentTarget)}>
          {card.name}
        </button>
      </span>{honored(card.name, card).slice(card.name.length)}{also(h)}{:else if group}<span class="and">
        {waw}<button type="button" class="hd" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'term', term: group }, e.currentTarget)}>{h}</button>
      </span>{:else}{waw}{h}{/if}{/each}
{/snippet}

{#snippet who(v: View)}
  {const ps = $derived(people(v))}
  {const books = $derived(booksOf(v))}
  {const one = $derived(sole(v))}
  {#if !ps.length && !books.length}
    <span class="who">قولٌ لم يُسمَّ قائله</span>
  {:else}
    <span class="who">
      {#if one}قاله {@render names([one])} واختاره{:else if ps.length}قال به {@render names(ps)}{/if}{#if books.length}{ps.length ? '، ومن الكتب:' : 'قال به'}
        {#each books as b, k (b)}{const [lead, waw] = $derived(andSplit(k, books.length))}{lead}{waw}<button
            type="button"
            class="hd bkh"
            aria-haspopup="dialog"
            onclick={(e) => ex.show({ kind: 'book', id: b }, e.currentTarget)}
          >
            «{titles[b]!.title}»
          </button>{/each}{/if}{#if ps.length}<button
          type="button"
          class="who-q"
          aria-haspopup="dialog"
          onclick={(e) => ex.show({ kind: 'holders', label: v.label, holders: v.holders }, e.currentTarget)}
        >
          مَن هؤلاء؟
        </button>{/if}
    </span>
  {/if}
  {#if v.preferredBy?.length && !one}<span class="who pref">اختاره {@render names(v.preferredBy)}</span>{/if}
{/snippet}

{#snippet views(p: Point, id: string)}
  {const vs = $derived(p.views ?? [])}
  {const nv = $derived(vs.length)}
  {#if nv >= 3}
    <div class="vmap">
      {#each preferredAll(p) as x, k (k)}<p class="vmap-all">ويرى {x} أن الآية تشمل هذه الأقوال كلها</p>{/each}
      <ol>
        {#each vs as v, j (j)}
          <li>
            <a href="#{id}-v{j}" onclick={(e) => go(e, `${id}-v${j}`)}>
              <span class="n">{ar(j + 1)}</span>
              <span class="l">
                <Rich text={v.label} plain />{#if !sole(v)}<span class="w">
                    <span class="sep">{' · '}</span>{holderShort(v)}
                  </span>{/if}{#if v.preferredBy?.length}<span class="pref">
                    <span class="sep">{' · '}</span>اختاره {andList(v.preferredBy.map(named))}
                  </span>{/if}
              </span>
            </a>
          </li>
        {/each}
      </ol>
    </div>
    {const many = $derived(underMany(p))}
    {#if many.length}<p class="vnote">رُويت عن {andList(many.map(personOnly), false)} أقوال مختلفة في هذا.</p>{/if}
  {/if}
  <ol class="views">
    {#each vs as v, j (j)}
      <li id="{id}-v{j}" tabindex="-1">
        <p class="view-h">
          <span class="view-l"><Rich text={v.label} /></span>{#if v.isr}{' '}<button
              type="button"
              class="isr-tag"
              aria-haspopup="dialog"
              onclick={(e) => ex.show({ kind: 'explainer', id: 'isr' }, e.currentTarget)}
            >
              {ISR_TAG}
            </button>{/if}{@render who(v)}
        </p>
        {#if nv >= 5}
          <details class="vfold">
            <summary><span class="vf-l">تفصيله</span><Icon name="down" /></summary>
            {@render prose(v.sentences, !v.isr)}
          </details>
        {:else}
          {@render prose(v.sentences, !v.isr)}
        {/if}
      </li>
    {/each}
  </ol>
{/snippet}

<!-- the question the point raises, answered once for every verse (explainers.ts): it opens that card -->
{#snippet explainer(xid: ExplainerId)}
  <p class="xp">
    <button type="button" class="xp-b" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'explainer', id: xid }, e.currentTarget)}>
      {explainerTitle(xid)}
    </button>
  </p>
{/snippet}

<!-- the sentences of a view tagged as a whole carry no tag of their own -->
{#snippet prose(list: Sentence[], tags = true)}
  {#if tags && list.some((x) => x.isr)}<Marked {list} />{:else}<Prose {list} />{/if}
{/snippet}

{#snippet body(p: Point, id: string)}
  <!-- the gloss explains the tag, so it goes with it: a reason point al-Muharrar does not establish has neither (its
       gloss speaks of «الحادثة التي نزلت الآية بسببها», an event the book does not establish) -->
  {#if GLOSS[p.kind] && (p.kind !== 'reason' || reasonTag(p))}<p class="gloss-line">{GLOSS[p.kind]}</p>{/if}
  {#if p.sentences.length}{@render prose(p.sentences)}{/if}
  {const xp = $derived(explainerOf(p))}
  {#if xp === 'unnamed'}{@render explainer(xp)}{/if}
  {#if p.views && p.unnamed}
    <!-- the answer is above; the identifications reported come folded, opened by a tap or Enter -->
    <details class="ufold">
      <summary><span class="uf-l">{UNNAMED_FOLD[p.unnamed]} ({ar(p.views.length)})</span><Icon name="down" /></summary>
      <div class="uf-body">{@render views(p, id)}</div>
    </details>
  {:else if p.views}
    {@render views(p, id)}
  {/if}
  {#if p.device?.length}
    {const ids = $derived(p.device)}
    {#if devicesCode.current.done}{const Devices = $derived(devicesCode.current.value.default)}<Devices {ids} />{/if}
  {/if}
  {#if xp && xp !== 'unnamed'}{@render explainer(xp)}{/if}
  {#if pointSentences(p).length}
    <SrcLine q={p.q} groups={[{ sentences: p.sentences }, ...(p.views ?? []).map((v) => ({ label: v.label, sentences: v.sentences }))]} />
  {/if}
{/snippet}

<style>
  .pt {
    border-block-start: 1px solid var(--line);
    scroll-margin-block-start: calc(var(--bar) + 8px);
  }
  .pt > summary {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    min-block-size: 52px;
    padding-block: 12px;
    cursor: pointer;
    list-style: none;
    border-radius: var(--r-s);
  }
  .pt > summary::-webkit-details-marker {
    display: none;
  }
  .qh {
    flex: 1;
    min-inline-size: 0;
  }
  @media (hover: hover) {
    .pt > summary:hover .q {
      text-decoration: underline 1px var(--line-strong);
      text-underline-offset: 6px;
    }
  }
  .q {
    display: block;
    font-size: calc(1.0625rem * var(--r));
    font-weight: 600;
    line-height: 1.7;
  }
  .q :global(.qr .dk) {
    font-weight: 400;
  }
  .tag {
    display: block;
    margin-block-start: 1px;
    font-size: calc(0.8125rem * var(--r));
    line-height: 1.6;
    color: var(--ink-2);
  }
  .pt > summary > :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    margin-block-start: 6px;
    color: var(--ink-2);
    flex: none;
    transition: rotate 220ms var(--ease-settle);
  }
  .pt[open] > summary > :global(svg) {
    rotate: 180deg;
  }
  .body {
    padding-block-end: 18px;
  }
  .body > :global(* + *) {
    margin-block-start: 12px;
  }
  .pt.open {
    padding-block: 12px 0;
  }
  .pt:global(.flash) > summary {
    background: var(--wash);
    transition: background-color 900ms linear 400ms;
  }
  .gloss-line {
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
  }

  /* a disagreement: the map of its views (three or more), then the views, each with who held it */
  .vmap {
    padding: 4px 0;
    border-block: 1px solid var(--line);
  }
  .vmap-all {
    padding-block: 8px 4px;
    font-size: calc(0.9375rem * var(--r));
    font-weight: 600;
  }
  .vmap li + li {
    border-block-start: 1px dashed var(--line);
  }
  .vmap a {
    display: flex;
    gap: 8px;
    align-items: baseline;
    min-block-size: 44px;
    padding: 9px 4px;
    border-radius: var(--r-s);
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.6;
    text-decoration: none;
  }
  @media (hover: hover) {
    .vmap a:hover {
      background: var(--wash);
    }
  }
  .n {
    flex: none;
    min-inline-size: 1.2em;
    font-weight: 700;
    color: var(--ink-2);
  }
  .l {
    flex: 1;
    min-inline-size: 0;
  }
  .w {
    color: var(--ink-2);
  }
  .vmap .pref {
    color: var(--ink-2);
    font-weight: 700;
  }
  .vnote {
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
  }
  .views {
    counter-reset: v;
  }
  .views > li {
    counter-increment: v;
    position: relative;
    padding-inline-start: 28px;
    scroll-margin-block-start: calc(var(--bar) + 52px);
  }
  .views > li + li {
    margin-block-start: 16px;
  }
  .views > li::before {
    content: counter(v, arabic-indic);
    position: absolute;
    inset-inline-start: 2px;
    inset-block-start: 1px;
    font-weight: 700;
    color: var(--ink-2);
    font-size: calc(1rem * var(--r));
  }
  .views > li > :global(* + *) {
    margin-block-start: 6px;
  }
  .view-h {
    font-size: calc(1rem * var(--r));
    line-height: 1.7;
  }
  .view-l {
    font-weight: 600;
  }
  .who {
    display: block;
    color: var(--ink-2);
    font-size: calc(0.875rem * var(--r));
    line-height: 1.9;
  }
  .who.pref {
    color: var(--ink);
    font-weight: 600;
  }
  /* a holder's name: tappable, not dotted, with a 44 px target */
  .hd {
    display: inline-block;
    padding-block: 10px;
    margin-block: -10px;
    color: var(--ink-2);
    border-radius: 4px;
  }
  .who.pref .hd {
    color: var(--ink);
  }
  .bkh {
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
  }
  @media (hover: hover) {
    .hd:hover {
      color: var(--ink);
      background: var(--wash);
    }
  }
  .who-q {
    display: inline-block;
    padding-block: 10px;
    margin-block: -10px;
    margin-inline-start: 6px;
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
  }
  /* the identifications of someone the Quran leaves unnamed: folded under one line, after the answer */
  .ufold {
    border-block: 1px solid var(--line);
  }
  .ufold > summary {
    display: flex;
    align-items: center;
    gap: 8px;
    min-block-size: 48px;
    padding-block: 8px;
    border-radius: var(--r-s);
    font-size: calc(0.9375rem * var(--r));
    font-weight: 600;
    cursor: pointer;
    list-style: none;
  }
  .ufold > summary::-webkit-details-marker {
    display: none;
  }
  .uf-l {
    flex: 1;
    min-inline-size: 0;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
  }
  .ufold > summary > :global(svg) {
    inline-size: 16px;
    block-size: 16px;
    flex: none;
    color: var(--ink-2);
    transition: rotate 220ms var(--ease-settle);
  }
  @media (hover: hover) {
    .ufold > summary:hover {
      background: var(--wash);
    }
  }
  .ufold[open] > summary > :global(svg) {
    rotate: 180deg;
  }
  .uf-body {
    padding-block: 4px 14px;
  }
  .uf-body > :global(* + *) {
    margin-block-start: 12px;
  }
  /* the question a point raises: a plain link-like line that opens its card */
  .xp {
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.8;
  }
  .xp-b {
    display: inline;
    padding-block: 10px;
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    text-align: start;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
  }
  @media (hover: hover) {
    .xp-b:hover {
      background: var(--wash);
    }
  }
  /* a view that is a report from the books of the Jews and Christians (Marked.svelte draws the same tag): it opens the
     card that says how such reports are taken */
  .isr-tag {
    display: inline-block;
    padding: 0 8px;
    border: 1px solid var(--line-strong);
    border-radius: 999px;
    color: var(--ink-2);
    font-size: calc(0.8125rem * var(--r));
    font-weight: 600;
    line-height: 1.7;
  }

  /* five views or more: each view's body folds under its label */
  .vfold > summary {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-block-size: 44px;
    padding-inline-end: 6px;
    border-radius: var(--r-s);
    font-size: calc(0.875rem * var(--r));
    font-weight: 600;
    color: var(--ink);
    cursor: pointer;
    list-style: none;
  }
  .vfold > summary::-webkit-details-marker {
    display: none;
  }
  .vf-l {
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
  }
  .vfold > summary > :global(svg) {
    inline-size: 16px;
    block-size: 16px;
    color: var(--ink-2);
    transition: rotate 220ms var(--ease-settle);
  }
  @media (hover: hover) {
    .vfold > summary:hover {
      background: var(--wash);
    }
  }
  .vfold[open] > summary > :global(svg) {
    rotate: 180deg;
  }
</style>
