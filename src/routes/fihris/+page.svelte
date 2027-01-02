<script lang="ts">
  // «الفهرس» (D64, D68; spec §7, UX 11): the explained verses' questions, device names and lists, all from checked
  // content (content/fihris.ts, content/lists.ts). It grows with every verse explained, so nothing is one long list:
  // - «الأسئلة» drills down: surahs → a surah's verses, each with its count → one verse's questions by section. The
  //   section chips narrow every level; the filter searches the headings (all surahs, or the surah open).
  // - «أسماء الأساليب»: one folded group per name, its places loaded when opened.
  // - «قوائم الآيات» and «قصص وأشخاص وأماكن» (knowledge-layer spec, C4): the lists, then a list's page with its groups
  //   (fihris/Lists.svelte, loaded with the tab).
  // Lists are drawn 50 rows at a time. Each level is its own address (/fihris?s=2&a=102, /fihris?by=list&l=call), so
  // Back climbs it, and the choices (tab, section, filter, open group) are kept in it, so it can be shared.
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import AppBar from '#lib/components/AppBar.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import { appName } from '#lib/config.ts';
  import { coverage } from '#lib/fihris/coverage.ts';
  import {
    indexQuestions,
    searchQuestions,
    type FihrisCounts,
    type FihrisEntry,
    type FihrisItem,
    type QuestionIndex,
    type VerseRow,
  } from '#lib/content/fihris.ts';
  import { CARDS_TAB, LISTS_TAB } from '#lib/content/labels.ts';
  import { HEADINGS } from '#lib/explain/glance.ts';
  import Heading from '#lib/fihris/Heading.svelte';
  import { loadFihris } from '#lib/quran/data.ts';
  import { surahInfo } from '#lib/quran/surahs.ts';
  import { ar, counted, versesCount } from '#lib/text/arabic.ts';
  import { normaliseLoose } from '#lib/text/normalise.ts';
  import { settled } from '#lib/settled.svelte.ts';
  import { keepScroll } from '#lib/nav/scroll.ts';

  type By = 'q' | 'device' | 'list' | 'cards';
  type Sec = 'all' | 'p' | 'l' | 'e';
  const tabs: [By, string][] = [
    ['q', 'الأسئلة'],
    ['device', 'أسماء الأساليب'],
    ['list', LISTS_TAB],
    ['cards', CARDS_TAB],
  ];
  const secs: [Sec, string][] = [
    ['all', 'الكل'],
    ['p', HEADINGS.points],
    ['l', HEADINGS.lessons],
    ['e', HEADINGS.eloquence],
  ];
  const STEP = 50;

  // where the reader is: read from the address on every navigation
  let by = $state<By>('q');
  let s = $state<number | null>(null);
  let a = $state<number | null>(null);
  let sec = $state<Sec>('all');
  let query = $state('');
  let group = $state<string | null>(null);
  /** on a list's page (by=list, by=cards): the group open, from the address */
  let lgroup = $state<number | null>(null);

  let counts = $state.raw<FihrisCounts | null>(null);
  let failed = $state(false);
  let rows = $state.raw<VerseRow[] | null>(null);
  let items = $state.raw<FihrisItem[] | null>(null);
  let levelFailed = $state(false);
  let shown = $state(STEP);
  let level = $state<HTMLElement>();

  const needle = $derived(normaliseLoose(query).trim());
  const filtering = $derived(by === 'q' && needle.length >= 2);
  const inSec = (id: string) => sec === 'all' || id[0] === sec;
  /** a count's question total in the chosen section (p, l, e are at 1, 2, 3, after the verses) */
  const inCount = (c: readonly number[]) => (sec === 'all' ? c[1]! + c[2]! + c[3]! : c[secs.findIndex(([x]) => x === sec)]!);
  const questionsCount = (n: number) => counted(n, { one: 'سؤال واحد', two: 'سؤالان', few: 'أسئلة', many: 'سؤالًا' });
  const rest = (n: number) => (n > STEP ? `اعرض ${ar(STEP)} أخرى` : `اعرض الـ${ar(n)} الباقية`);
  const name = (n: number) => surahInfo(n).name;

  /** the surahs with questions in the section chosen, in mushaf order */
  const surahs = $derived(
    counts
      ? Object.entries(counts.questions)
          .map(([k, c]) => ({ s: Number(k), verses: c[0], n: inCount(c) }))
          .filter((x) => x.n > 0)
          .toSorted((x, y) => x.s - y.s)
      : [],
  );
  const verseRows = $derived((rows ?? []).filter((r) => inCount([0, r[1], r[2], r[3]]) > 0));
  const bySection = $derived(
    secs.slice(1).flatMap(([id, label]) => {
      const list = (items ?? []).filter((x) => x.id[0] === id && inSec(x.id));
      return list.length ? [{ id, label, list }] : [];
    }),
  );

  // ---------- the address ----------
  /** a list tab's address: its lists, a list's page, the group open on it */
  function listAddress(list: string | null, g?: number | null) {
    return `/fihris?by=${by}${list ? `&l=${list}` : ''}${list && g != null ? `&g=${g}` : ''}`;
  }
  function address(next: { s?: number | null; a?: number | null } = {}) {
    if (by === 'list' || by === 'cards') return listAddress(group, lgroup);
    const p = new URLSearchParams();
    if (by !== 'q') p.set('by', by);
    const ss = next.s === undefined ? s : next.s;
    const aa = next.a === undefined ? a : next.a;
    if (by === 'q') {
      if (ss) p.set('s', String(ss));
      if (ss && aa) p.set('a', String(aa));
      if (sec !== 'all') p.set('sec', sec);
    }
    if (by === 'device' && group) p.set('d', group);
    const q = p.toString();
    return `/fihris${q ? `?${q}` : ''}`;
  }
  /** the address with the filter, written in place (no new history entry; the entry's opener kept) */
  function keep() {
    const url = address();
    const next = filtering ? `${url}${url.includes('?') ? '&' : '?'}q=${encodeURIComponent(query.trim())}` : url;
    void goto(next, { state: page.state, shallow: true, replace: true, persistState: true });
  }

  function read(url: URL) {
    const p = url.searchParams;
    const b = p.get('by');
    by = b === 'device' || b === 'list' || b === 'cards' ? b : 'q';
    const n = Number(p.get('s'));
    s = Number.isInteger(n) && n >= 1 && n <= 114 ? n : null;
    const v = Number(p.get('a'));
    a = s && Number.isInteger(v) && v >= 1 && v <= surahInfo(s).verses ? v : null;
    const c = p.get('sec');
    sec = c === 'p' || c === 'l' || c === 'e' ? c : 'all';
    query = p.get('q') ?? '';
    group = p.get(by === 'device' ? 'd' : 'l');
    if ((by === 'list' || by === 'cards') && group && !/^[a-z]+$/.test(group)) group = null;
    const g = Number(p.get('g'));
    lgroup = group && p.has('g') && Number.isInteger(g) && g >= 0 ? g : null;
    shown = STEP;
  }

  // ---------- loading: each file once, kept for the visit ----------
  const files = new Map<string, Promise<unknown>>();
  function load<T>(rel: string): Promise<T> {
    let p = files.get(rel);
    if (!p) {
      p = loadFihris<T>(rel);
      p.catch(() => files.delete(rel));
      files.set(rel, p);
    }
    return p as Promise<T>;
  }

  async function start() {
    failed = false;
    try {
      counts = await load<FihrisCounts>('index.json');
    } catch {
      failed = true;
    }
  }

  // a surah's verse rows, then a verse's questions, when the address names them
  $effect(() => {
    const want = s;
    const verse = a;
    rows = null;
    items = null;
    levelFailed = false;
    if (by !== 'q' || !want) return;
    const p = verse
      ? load<FihrisItem[]>(`verse/${want}-${verse}.json`).then((x) => (items = x))
      : load<VerseRow[]>(`rows/${want}.json`).then((x) => (rows = x));
    p.catch(() => {
      if (s === want && a === verse) levelFailed = true;
    });
  });

  // ---------- the filter: the headings of every surah (or the one open), one file after another ----------
  let hits = $state.raw<{ key: string; x: FihrisItem }[]>([]);
  let searching = $state(false);
  let run = 0;
  const indexes = new Map<number, Promise<QuestionIndex>>();
  const indexOf = (n: number) => {
    let p = indexes.get(n);
    if (!p) {
      p = load<FihrisEntry[]>(`questions/${n}.json`).then(indexQuestions);
      p.catch(() => indexes.delete(n));
      indexes.set(n, p);
    }
    return p;
  };
  async function search() {
    const mine = ++run;
    hits = [];
    shown = STEP;
    searching = filtering;
    if (!filtering || !counts) return;
    const scope = s ? [s] : surahs.map((x) => x.s);
    try {
      for (const [i, n] of scope.entries()) {
        // one surah after another on purpose: the results come in mushaf order, and show as they come
        // oxlint-disable-next-line no-await-in-loop
        const ix = await indexOf(n);
        if (mine !== run) return;
        if (scope[i + 1]) void indexOf(scope[i + 1]!).catch(() => {});
        const found = searchQuestions(ix, needle).flatMap((e) => e.items.filter((x) => inSec(x.id)).map((x) => ({ key: e.key, x })));
        if (found.length) hits = [...hits, ...found];
      }
    } catch {
      if (mine === run) levelFailed = true;
    } finally {
      if (mine === run) searching = false;
    }
  }
  let typing: ReturnType<typeof setTimeout> | undefined;
  function typed() {
    clearTimeout(typing);
    // «searching» from the first key, so the pause before the search never flashes «no questions»
    searching = filtering;
    typing = setTimeout(() => {
      keep();
      void search();
    }, 250);
  }

  function pickTab(next: By) {
    if (next === by && !group) return;
    by = next;
    group = null;
    lgroup = null;
    shown = STEP;
    keep();
  }
  function pickSec(next: Sec) {
    sec = next;
    shown = STEP;
    keep();
    if (filtering) void search();
  }
  function opened(id: string) {
    group = id;
    keep();
  }

  // On each move between levels, focus goes to the new level's heading (spec §7: jumps move focus to their target);
  // an address that names a group opens it and brings it into view.
  let first = true;
  afterNavigate(({ from, to, type, shallow }) => {
    // an address written in place (keep, the root layout's opener) says what the page already shows; Back to such an
    // address is shallow too, but it must be read
    if (!to || (shallow && type === 'goto')) return;
    read(to.url);
    if (first) {
      first = false;
      void start().then(() => {
        if (filtering) void search();
      });
    } else if (from?.url.pathname === '/fihris') {
      if (filtering) void search();
      requestAnimationFrame(() => level?.focus({ preventScroll: true }));
    }
  });

  const href = (key: string, id?: string) => `/${key.replace(':', '/')}${id ? `#${id}` : ''}`;
  const listing = $derived((by === 'list' || by === 'cards') && !!group);
  const back = $derived(
    by === 'q' && s
      ? a
        ? { href: address({ a: null }), label: `سورة ${name(s)}` }
        : { href: address({ s: null, a: null }), label: 'الفهرس' }
      : listing
        ? { href: listAddress(null), label: 'الفهرس' }
        : { href: '/', label: 'الرئيسية' },
  );
  /** the devices' and the lists' code, asked for when their tab is first shown: on a yes or no, so moving between
   *  the lists and the cards keeps the lists drawn */
  const devicesShown = $derived(by === 'device' && !!counts);
  const listsShown = $derived(by === 'list' || by === 'cards');
  const devicesCode = settled(() => (devicesShown ? import('#lib/fihris/Devices.svelte') : null));
  const listsCode = settled(() => (listsShown ? import('#lib/fihris/Lists.svelte') : null));

  // Back to this screen puts it where it was, once its lists are drawn again (lib/nav/scroll.ts)
  keepScroll();
</script>

<svelte:head><title>الفهرس · {appName}</title></svelte:head>

<AppBar {back} title="الفهرس" />

<main id="main" class="fihris">
  {#if (by === 'q' && s) || listing}
    <!-- inside a surah or a list the bar and the crumbs say where this is: the list starts high on the screen -->
    <h1 class="sr-only">الفهرس</h1>
    {#if listing}
      <nav class="crumbs" aria-label="مكانك في الفهرس">
        <ol>
          <li><a href={listAddress(null)}>{by === 'cards' ? CARDS_TAB : LISTS_TAB}</a></li>
        </ol>
      </nav>
    {/if}
  {:else}
    <h1>الفهرس</h1>
    <!-- the sentence never changes once drawn; the count arrives on a line of its own, kept open and short enough never
         to wrap, so nothing moves when it comes (added to the sentence, it could take a new line and push the page) -->
    <p class="lead">أسئلة الشرح، وأسماء أساليب التعبير فيه، وقوائم بآياته وقصصه.</p>
    {#if coverage()}<p class="lead">{coverage()}</p>{/if}
    <p class="lead lead-n">
      {#if counts}عدد الآيات المشروحة: {ar(counts.verses)}.{/if}
    </p>

    <div class="seg full f-tabs" role="group" aria-label="طريقة التصفح">
      {#each tabs as [id, label] (id)}<button type="button" aria-pressed={by === id} onclick={() => pickTab(id)}>{label}</button>{/each}
    </div>
  {/if}

  {#if failed}
    <div class="state err" role="alert">
      <h2>تعذّر تحميل الفهرس</h2>
      <p>تحقّق من الاتصال، ثم جرّب مرة أخرى.</p>
      <button type="button" class="btn" onclick={start}>جرّب مرة أخرى</button>
    </div>
  {:else if by === 'device'}
    {#if counts}
      {#if devicesCode.current.done}
        {const Devices = $derived(devicesCode.current.value.default)}
        <Devices counts={counts.devices} open={group} onopen={opened} />
      {/if}
    {:else}
      {@render waiting()}
    {/if}
  {:else if by === 'list' || by === 'cards'}
    {#if listsCode.current.done}
      {const Lists = $derived(listsCode.current.value.default)}
      <Lists cards={by === 'cards'} open={group} group={lgroup} href={listAddress} onopen={(g) => ((lgroup = g), keep())} />
    {:else}
      {@render waiting()}
    {/if}
  {:else}
    <label class="field f-filter">
      <Icon name="search" />
      <input
        type="search"
        value={query}
        oninput={(e) => ((query = e.currentTarget.value), typed())}
        placeholder={s ? `ابحث في أسئلة سورة ${name(s)}` : 'ابحث في الأسئلة'}
        aria-label={s ? `ابحث في أسئلة سورة ${name(s)}` : 'ابحث في الأسئلة'}
        enterkeyhint="search"
        autocomplete="off"
      />
      {#if query}<button type="button" class="clear" onclick={() => ((query = ''), keep(), search())}>امسح</button>{/if}
    </label>

    {#if s && !filtering}
      <nav class="crumbs" aria-label="مكانك في الفهرس">
        <ol>
          <li><a href={address({ s: null, a: null })}>الفهرس</a></li>
          <li>
            {#if a}<a href={address({ a: null })}>سورة {name(s)}</a>{:else}<span aria-current="page">سورة {name(s)}</span>{/if}
          </li>
          {#if a}<li><span aria-current="page">الآية {ar(a)}</span></li>{/if}
        </ol>
      </nav>
    {/if}

    <div class="chips f-secs" role="group" aria-label="القسم">
      {#each secs as [id, label] (id)}<button type="button" class="chip" aria-pressed={sec === id} onclick={() => pickSec(id)}>{label}</button>{/each}
    </div>

    {#if !counts}
      {@render waiting()}
    {:else if filtering}
      <p class="note" role="status">
        {searching ? 'جارٍ البحث…' : hits.length ? `${questionsCount(hits.length)} فيها «${query.trim()}»` : `لا أسئلة فيها «${query.trim()}»`}
      </p>
      <ul class="f-list qs">
        {#each hits.slice(0, shown) as h (`${h.key}#${h.x.id}`)}
          {const [hs, ha] = $derived(h.key.split(':').map(Number) as [number, number])}
          <li>
            <a class="f-q" href={href(h.key, h.x.id)}><span class="where">{name(hs)} {ar(ha)}<span class="sep">{' · '}</span></span><Heading q={h.x.q} /></a>
          </li>
        {/each}
      </ul>
      {#if hits.length > shown}<button type="button" class="more" onclick={() => (shown += STEP)}>{rest(hits.length - shown)}</button>{/if}
    {:else if s && a}
      <h2 class="level" tabindex="-1" bind:this={level}>أسئلة الآية {ar(a)} من سورة {name(s)}</h2>
      {#if levelFailed}
        {@render levelError()}
      {:else if items}
        {#each bySection as g (g.id)}
          <h3 class="sec">{g.label}</h3>
          <ul class="qs">
            {#each g.list as x (x.id)}<li><a class="f-q" href={href(`${s}:${a}`, x.id)}><Heading q={x.q} /></a></li>{/each}
          </ul>
        {:else}
          <p class="note">لا أسئلة من هذا القسم في هذه الآية.</p>
        {/each}
        <a class="btn open" href="/{s}/{a}">افتح شرح الآية<Icon name="next" /></a>
      {:else}
        {@render waiting()}
      {/if}
    {:else if s}
      <h2 class="level" tabindex="-1" bind:this={level}>الآيات المشروحة من سورة {name(s)}</h2>
      {#if levelFailed}
        {@render levelError()}
      {:else if rows}
        <ul class="f-list">
          {#each verseRows.slice(0, shown) as r (r[0])}
            <li>
              <a class="f-row" href={address({ a: r[0] })}>
                <span class="grow">الآية {ar(r[0])}</span>
                <span class="count">{questionsCount(inCount([0, r[1], r[2], r[3]]))}</span>
                <Icon name="forward" />
              </a>
            </li>
          {:else}
            <li class="note">لا أسئلة من هذا القسم في هذه السورة.</li>
          {/each}
        </ul>
        {#if verseRows.length > shown}<button type="button" class="more" onclick={() => (shown += STEP)}>{rest(verseRows.length - shown)}</button>{/if}
      {:else}
        {@render waiting()}
      {/if}
    {:else}
      <h2 class="sr-only level" tabindex="-1" bind:this={level}>السور</h2>
      <ul class="f-list">
        {#each surahs as x (x.s)}
          <li>
            <a class="f-row" href={address({ s: x.s, a: null })}>
              <span class="grow">سورة {name(x.s)}</span>
              <span class="count">{questionsCount(x.n)} في {versesCount(x.verses)}</span>
              <Icon name="forward" />
            </a>
          </li>
        {/each}
      </ul>
    {/if}
  {/if}
</main>

{#snippet waiting()}
  <div class="wait" aria-busy="true" aria-label="جارٍ التحميل">
    {#each [0, 1, 2, 3] as i (i)}<span class="sk"></span>{/each}
  </div>
{/snippet}

{#snippet levelError()}
  <div class="state err" role="alert">
    <h2>تعذّر تحميل هذه القائمة</h2>
    <p>تحقّق من الاتصال، ثم جرّب مرة أخرى.</p>
    <a class="btn" href={address()} data-sveltekit-reload>جرّب مرة أخرى</a>
  </div>
{/snippet}

<style>
  .fihris {
    container-type: inline-size;
    max-inline-size: 600px;
    margin-inline: auto;
    padding: 8px 20px 48px;
  }
  h1 {
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.4;
  }
  .lead {
    margin-block-start: 4px;
    color: var(--ink-2);
    font-size: 0.9375rem;
    line-height: 1.7;
  }
  .lead-n {
    margin-block-start: 0;
    min-block-size: 1lh;
  }
  /* four tabs: two by two on a phone, in one row from 36rem; equal columns, so a tab's place never depends on the
     width of its name (nothing moves when the interface font arrives) */
  .f-tabs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-block: 16px 12px;
  }
  .f-tabs > button {
    padding-inline: 8px;
    line-height: 1.35;
  }
  @container (min-width: 36rem) {
    .f-tabs {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  /* zoomed in far (200 % on a phone): one tab under another */
  @container (max-width: 16rem) {
    .f-tabs {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .f-filter {
    margin-block-start: 6px;
  }
  .clear {
    min-block-size: 44px;
    padding-inline: 8px;
    border: 0;
    background: none;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 600;
  }
  .crumbs ol {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 6px;
    margin-block-start: 10px;
    color: var(--ink-2);
    font-size: 0.875rem;
  }
  .crumbs li + li::before {
    content: '‹';
    margin-inline-end: 6px;
    color: var(--ink-2);
  }
  .crumbs a {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 5px;
  }
  .crumbs [aria-current] {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-block: 12px 6px;
  }
  /* the four sections: equal columns (two by two on a phone, one row from 34rem), so no chip's place depends on the
     width of the names before it: with the interface font late (held back past its 3 s block), the names change width
     when it lands, and in a wrapping row every chip after the first moved (CLS 0.075 at 360 px, measured) */
  .f-secs {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .f-secs > .chip {
    justify-content: center;
    padding-inline: 8px;
    line-height: 1.35;
    text-align: center;
  }
  @container (min-width: 34rem) {
    .f-secs {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  @container (max-width: 16rem) {
    .f-secs {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .level {
    margin-block: 14px 2px;
    font-size: 1.0625rem;
    font-weight: 700;
    outline-offset: 4px;
  }
  .note {
    margin-block: 6px;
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
  @media (hover: hover) {
    .f-row:hover,
    .f-q:hover {
      background: var(--wash);
    }
  }
  .f-row:active,
  .f-q:active {
    background: var(--wash);
  }
  .f-row .grow {
    flex: 1;
    min-inline-size: 0;
    font-weight: 600;
  }
  .count {
    color: var(--ink-2);
    font-size: 0.875rem;
  }
  .f-row :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    flex: none;
    color: var(--ink-2);
  }
  .sec {
    margin-block-start: 18px;
    color: var(--ink-2);
    font-size: 0.9375rem;
    font-weight: 700;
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
  .more {
    margin-block-start: 8px;
  }
  .open {
    margin-block-start: 18px;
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
</style>
