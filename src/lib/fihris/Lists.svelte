<script lang="ts">
  // «فهرس» → «قوائم الآيات» and «قصص وأشخاص وأماكن» (knowledge-layer spec §2.3, §3): the lists of verses built from
  // checked content (content/lists.ts). First the lists, each with its count; a list's own page shows its groups,
  // folded when there are several, each row a verse that opens at its point. A row's link carries the list and the
  // group (?l=call&g=0), so the verse page shows where it stands in them, with the verses before and after it.
  // Loaded with the tab: not first-load code of the index.
  import Icon from '../components/Icon.svelte';
  import { coverage } from './coverage.ts';
  import { CARD_LISTS } from '../content/labels.ts';
  import type { List, ListCount, ListGroup, Row } from '../content/lists.ts';
  import { loadFihris } from '../quran/data.ts';
  import { parseKey, surahInfo } from '../quran/surahs.ts';
  import { ar, counted, verseRef, versesCount } from '../text/arabic.ts';
  import Heading from './Heading.svelte';

  let {
    cards,
    open,
    group,
    href,
    onopen,
  }: {
    /** the tab: «قصص وأشخاص وأماكن» (true) or «قوائم الآيات» */
    cards: boolean;
    /** the list whose page is shown, from the address */
    open: string | null;
    /** the group open on it, from the address */
    group: number | null;
    /** the index's address for a list and group */
    href: (list: string | null, group?: number | null) => string;
    /** a group opened by the reader: the address keeps it, so «رجوع» from a verse finds it open */
    onopen: (group: number) => void;
  } = $props();

  const STEP = 50;
  let counts = $state.raw<ListCount[] | null>(null);
  let list = $state.raw<List | null>(null);
  let failed = $state(false);
  let shown = $state<Record<number, number>>({});

  const mine = (id: string) => (CARD_LISTS as readonly string[]).includes(id) === cards;
  const here = $derived((counts ?? []).filter((c) => mine(c.id)));

  $effect(() => {
    failed = false;
    loadFihris<ListCount[]>('lists.json').then(
      (x) => (counts = x),
      () => (failed = true),
    );
  });
  $effect(() => {
    const id = open;
    list = null;
    if (!id) return;
    loadFihris<List>(`list/${id}.json`).then(
      (x) => {
        if (open === id) list = x;
      },
      () => {
        if (open === id) failed = true;
      },
    );
  });

  // a list opened from the index: focus goes to its heading once it is drawn (the list arrives after the move, so the
  // page's own focus on its level misses it); a list in the address the page opened on keeps the page's focus
  let heading = $state<HTMLElement>();
  // svelte-ignore state_referenced_locally
  let landed: string | null = open;
  $effect(() => {
    if (!heading || !list) return;
    if (list.id === landed) landed = null;
    else heading.focus({ preventScroll: true });
  });

  /** «البقرة ٦٧–٧٣»: a story's verses, with the surah's name (the index is not inside a surah) */
  function range(r: [string, string]): string {
    const [f, t] = r.map(parseKey) as [{ s: number; a: number }, { s: number; a: number }];
    return f.a === t.a ? verseRef(f.s, f.a) : `${surahInfo(f.s).name} ${ar(f.a)}–${ar(t.a)}`;
  }
  /** a row's verse, opening at its point, with the list and group it came from; a surah's introduction (verse 0, as
   *  «أحاديث في فضل آيات وسور» lists it) opens at its question, whose ids there are «a…» */
  function rowHref(r: Row, gi: number): string {
    const { s, a } = parseKey(r.key);
    if (a === 0) return `/${s}/intro${r.point ? `#${r.point.replace(/^p/, 'a')}` : ''}`;
    return `/${s}/${a}?l=${list!.id}&g=${gi}${r.point ? `#${r.point}` : ''}`;
  }
  /** «البقرة ٤٨», or «عن سورة البقرة» for its introduction */
  const where = (k: { s: number; a: number }) => (k.a === 0 ? `عن سورة ${surahInfo(k.s).name}` : verseRef(k.s, k.a));
  /** a list's size in the index: its verses, and its surahs where it holds introductions («٦ آيات وسورتان») */
  const surahsCount = (n: number) => counted(n, { one: 'سورة واحدة', two: 'سورتان', few: 'سور', many: 'سورة' });
  const size = (c: ListCount) =>
    [c.verses ? versesCount(c.verses) : '', c.surahs ? surahsCount(c.surahs) : ''].filter(Boolean).join(' و') || surahsCount(c.rows);
  const rest = (n: number) => (n > STEP ? `اعرض ${ar(STEP)} أخرى` : `اعرض الـ${ar(n)} الباقية`);
  const verses = (g: ListGroup) => new Set(g.rows.flatMap((r) => [r.key, ...(r.pair ? [r.pair] : [])])).size;
</script>

{#if failed}
  <div class="state err" role="alert">
    <h2>تعذّر تحميل هذه القائمة</h2>
    <p>تحقّق من الاتصال، ثم جرّب مرة أخرى.</p>
    <a class="btn" href={href(open, group)} data-sveltekit-reload>جرّب مرة أخرى</a>
  </div>
{:else if open}
  {#if list}
    <h2 class="level" tabindex="-1" id="list-h" bind:this={heading}>{list.title}</h2>
    {#if list.sub}<p class="sub">{list.sub}</p>{/if}
    <!-- inside a list the index's opening lines are not shown: say here too which surahs it holds -->
    {#if coverage()}<p class="note">{coverage()}</p>{/if}
    {#if list.groups.length === 1 && !list.groups[0]!.title}
      {@render rows(list.groups[0]!, 0)}
    {:else}
      {#each list.groups as g, gi (gi)}
        <details class="f-group" id="g-{gi}" open={group === gi} ontoggle={(e) => e.currentTarget.open && onopen(gi)}>
          <summary>
            <span class="grow">
              {#if g.title}<Heading q={g.title} />{:else}غير ذلك{/if}
              {#if g.range}<span class="range">{range(g.range)}</span>{/if}
            </span>
            <span class="count">{versesCount(verses(g))}</span>
            <Icon name="down" />
          </summary>
          <div class="body">
            {#if g.about}<p class="about"><Heading q={g.about} /></p>{/if}
            {@render rows(g, gi)}
          </div>
        </details>
      {/each}
    {/if}
  {:else}
    {@render waiting()}
  {/if}
{:else if counts}
  <ul class="f-list">
    {#each here as c (c.id)}
      <li>
        <a class="f-row" href={href(c.id)}>
          <span class="grow">{c.name}</span>
          <span class="count">{size(c)}</span>
          <Icon name="forward" />
        </a>
      </li>
    {:else}
      <li class="note">لا قوائم هنا بعد في الآيات التي شُرحت.</li>
    {/each}
  </ul>
{:else}
  {@render waiting()}
{/if}

{#snippet rows(g: ListGroup, gi: number)}
  {const n = $derived(shown[gi] ?? STEP)}
  <ul class="qs">
    {#each g.rows.slice(0, n) as r, i (i)}
      {const v = $derived(parseKey(r.key))}
      {const p = $derived(r.pair ? parseKey(r.pair) : null)}
      <li>
        <a class="f-q" href={rowHref(r, gi)}>
          <span class="where">
            {where(v)}{#if p}{' و'}{where(p)}{/if}{#if r.label || r.note}<span class="sep">{' · '}</span>{/if}
          </span>
          {#if r.label}<Heading q={r.label} />{/if}{#if r.note}<span class="rnote">{r.label ? ` (${r.note})` : r.note}</span>{/if}
        </a>
      </li>
    {/each}
  </ul>
  {#if g.rows.length > n}<button type="button" class="more" onclick={() => (shown[gi] = n + STEP)}>{rest(g.rows.length - n)}</button>{/if}
{/snippet}

{#snippet waiting()}
  <div class="wait" aria-busy="true" aria-label="جارٍ التحميل">
    {#each [0, 1, 2, 3] as i (i)}<span class="sk"></span>{/each}
  </div>
{/snippet}

<style>
  .level {
    margin-block: 14px 2px;
    font-size: 1.0625rem;
    font-weight: 700;
    outline-offset: 4px;
  }
  .sub,
  .note {
    margin-block: 4px;
    color: var(--ink-2);
    font-size: 0.875rem;
  }
  .f-list {
    margin-block-start: 4px;
  }
  .f-row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-block-size: 56px;
    padding: 10px 4px;
    border-block-end: 1px solid var(--line);
    color: var(--ink);
    text-decoration: none;
  }
  .f-row .grow {
    flex: 1;
    min-inline-size: 0;
    font-weight: 600;
  }
  .count {
    flex: none;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 500;
  }
  .f-row :global(svg),
  summary :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    flex: none;
    color: var(--ink-2);
  }
  .f-group {
    border-block-end: 1px solid var(--line);
    scroll-margin-block-start: calc(var(--bar) + 8px);
  }
  summary {
    display: flex;
    align-items: center;
    gap: 10px;
    min-block-size: 56px;
    padding: 10px 4px;
    border-radius: var(--r-s);
    font-size: 1.0625rem;
    font-weight: 700;
    line-height: 1.7;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary .grow {
    flex: 1;
    min-inline-size: 0;
  }
  summary :global(svg) {
    transition: rotate 220ms var(--ease-settle);
  }
  [open] > summary :global(svg) {
    rotate: 180deg;
  }
  .range {
    display: block;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 500;
  }
  .body {
    padding-block-end: 12px;
  }
  .about {
    margin-block: 2px 8px;
    color: var(--ink-2);
    font-size: 0.9375rem;
    line-height: 1.8;
  }
  .qs {
    margin-block-start: 4px;
  }
  .f-q {
    display: block;
    min-block-size: 44px;
    margin-inline: -10px;
    padding: 8px 10px;
    border-radius: var(--r-s);
    color: var(--ink);
    line-height: 1.8;
    text-decoration: none;
  }
  .where {
    color: var(--ink-2);
    font-size: 0.8125rem;
    font-weight: 600;
  }
  .rnote {
    color: var(--ink-2);
    font-size: 0.875rem;
  }
  @media (hover: hover) {
    .f-row:hover,
    .f-q:hover,
    summary:hover {
      background: var(--wash);
    }
  }
  .f-row:active,
  .f-q:active {
    background: var(--wash);
  }
  .more {
    margin-block-start: 8px;
  }
  .wait {
    display: grid;
    gap: 14px;
    margin-block-start: 14px;
  }
  .wait .sk {
    block-size: 2.25rem;
  }
  .wait .sk:nth-child(even) {
    inline-size: 82%;
  }
  .state.err {
    margin-block-start: 18px;
  }
  @media (prefers-reduced-motion: reduce) {
    summary :global(svg) {
      transition: none;
    }
  }
</style>
