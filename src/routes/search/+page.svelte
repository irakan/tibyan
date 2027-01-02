<script lang="ts">
  // Search (spec §7, UX 11): the Quran and the explanations, from one field.
  // - A reference («البقرة ٥», «2:255») goes straight to the verse; a surah's name offers the surah.
  // - In the verses: Tanzil's plain («Simple Clean») text is searched without diacritics; each verse found is shown
  //   in the mushaf's own words (search/dk-{surah}.json), the phrase around the match for a long one (spec §2).
  // - In the explanations: every heading, summary and answer (search/explained.ts), loaded 25 verses at a time as the
  //   search goes, grouped by verse («البقرة ١٠٢ · ٤٥ موضعًا»), the best two shown, the rest one tap away.
  // Matches are drawn in ink: underlined in the Quran's words, bold in the explanation's.
  import { beforeNavigate, goto } from '$app/navigation';
  import { held } from '#lib/nav/back.ts';
  import { onMount } from 'svelte';
  import AppBar from '#lib/components/AppBar.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import { appName, releasedSurahs } from '#lib/config.ts';
  import { listRef } from '#lib/quran/part.ts';
  import { loadSearch, loadText } from '#lib/quran/data.ts';
  import { parseKey, surahInfo } from '#lib/quran/surahs.ts';
  import VerseShown from '#lib/quran/VerseShown.svelte';
  import { indexChunk, searchChunk, snippet, type ExChunk, type ExGroup, type ExVerse } from '#lib/search/explained.ts';
  import { alignWords, matchedWords, matchSurahs, parseCorpus, parseRef, search, type Line } from '#lib/search/search.ts';
  import { ar, counted, verseRef, versesCount } from '#lib/text/arabic.ts';
  import { normaliseLoose } from '#lib/text/normalise.ts';
  import { done, loadUser } from '#lib/user/progress.svelte.ts';
  import { keepScroll } from '#lib/nav/scroll.ts';

  const FIRST = 20;
  const STEP = 50;
  let query = $state('');
  let corpus = $state.raw<Line[] | null>(null);
  let byKey = $state.raw(new Map<string, Line>());
  let failed = $state(false);
  let shownVerses = $state(FIRST);
  let shownGroups = $state(FIRST);
  let open = $state<Record<string, boolean>>({});
  let input: HTMLInputElement;

  const needle = $derived(normaliseLoose(query));
  const asked = $derived(needle.length >= 2);
  const ref = $derived(parseRef(query));
  const named = $derived(query.trim() && !ref ? matchSurahs(query).slice(0, 6) : []);
  const result = $derived(corpus && asked ? search(corpus, query, 2000) : { hits: [], total: 0 });

  const placesCount = (n: number) => counted(n, { one: 'موضع واحد', two: 'موضعان', few: 'مواضع', many: 'موضعًا' });
  const rest = (n: number, step: number) => (n > step ? `اعرض ${ar(step)} أخرى` : `اعرض الـ${ar(n)} الباقية`);

  async function loadCorpus() {
    if (corpus) return;
    try {
      const txt = await loadText('/content/search/tanzil-simple-clean.txt');
      if (!txt) throw new Error('missing');
      const lines = parseCorpus(txt);
      byKey = new Map(lines.map((l) => [`${l.s}:${l.a}`, l]));
      corpus = lines;
    } catch {
      failed = true;
    }
  }

  // ---------- the verses found, in the mushaf's words: one small file per surah, loaded for the verses shown ----------
  let dk = $state.raw(new Map<number, string[][]>());
  const asking = new Set<number>();
  function needDk(s: number) {
    if (dk.has(s) || asking.has(s)) return;
    asking.add(s);
    loadSearch<string[][]>(`dk-${s}.json`)
      .then((x) => (dk = new Map(dk).set(s, x)))
      .catch(() => {})
      .finally(() => asking.delete(s));
  }
  $effect(() => {
    for (const h of result.hits.slice(0, shownVerses)) needDk(h.s);
  });
  /** a verse found: its mushaf words, which of them the match covers and where it starts (lined up with the plain
   *  text by alignWords; where they cannot be, the verse is shown without the match drawn) */
  function found(s: number, a: number, at: number) {
    const words = dk.get(s)?.[a - 1];
    if (!words) return null;
    const list = words.map((t, i) => ({ p: i + 1, dk: t, ...(i === words.length - 1 ? { end: true as const } : {}) }));
    const line = byKey.get(`${s}:${a}`)!;
    const map = alignWords(line.normWords, words.slice(0, -1).map(normaliseLoose));
    if (!map) return { list, marked: undefined, from: undefined };
    const covered = [...matchedWords(line, at, needle.length)].map((i) => map[i]!);
    return { list, marked: new Set(covered.map((j) => j + 1)), from: Math.min(...covered) };
  }

  // ---------- the explanations: chunk after chunk, results as they come ----------
  const chunks = new Map<string, Promise<ExChunk>>();
  const chunk = (id: string) => {
    let p = chunks.get(id);
    if (!p) {
      p = loadSearch<ExVerse[]>(`ex-${id}.json`).then(indexChunk);
      p.catch(() => chunks.delete(id));
      chunks.set(id, p);
    }
    return p;
  };
  let groups = $state.raw<ExGroup[]>([]);
  let searching = $state(false);
  let exFailed = $state(false);
  let run = 0;
  async function searchExplained() {
    const mine = ++run;
    groups = [];
    shownGroups = FIRST;
    open = {};
    exFailed = false;
    searching = asked;
    if (!asked) return;
    const want = needle;
    try {
      const list = await loadSearch<string[]>('ex.json');
      for (const [i, id] of list.entries()) {
        // one chunk after another on purpose: the results come in mushaf order and show as they come
        // oxlint-disable-next-line no-await-in-loop
        const c = await chunk(id);
        if (mine !== run) return;
        if (list[i + 1]) void chunk(list[i + 1]!).catch(() => {});
        const more = searchChunk(c, want);
        if (more.length) groups = [...groups, ...more];
      }
    } catch {
      if (mine === run) exFailed = true;
    } finally {
      if (mine === run) searching = false;
    }
  }
  const places = $derived(groups.reduce((n, g) => n + g.hits.length, 0));

  // The query is kept in the URL (so Back to the results shows them), written once typing pauses. Leaving the
  // page cancels a pending write: a result tapped within the pause must not be undone by it.
  let timer: ReturnType<typeof setTimeout> | undefined;
  function oninput() {
    shownVerses = FIRST;
    searching = asked;
    clearTimeout(timer);
    timer = setTimeout(() => {
      void searchExplained();
      void goto(query ? `/search?q=${encodeURIComponent(query)}` : '/search', { replace: true, reset: false, state: held(), persistState: true });
    }, 300);
  }
  function clear() {
    query = '';
    oninput();
    input.focus();
  }
  beforeNavigate(({ to }) => {
    if (to?.url.pathname !== '/search') clearTimeout(timer);
  });

  onMount(() => {
    query = new URL(location.href).searchParams.get('q') ?? '';
    void loadCorpus();
    void loadUser();
    if (asked) void searchExplained();
    input.focus();
    return () => clearTimeout(timer);
  });

  const kindOf = (h: { id: string; q: boolean }) => (h.q ? 'في سؤال' : h.id ? 'في جواب' : 'في الخلاصة');
  const said = $derived(
    failed
      ? 'البحث في الآيات غير متاح دون اتصال.'
      : !asked || !corpus
        ? ''
        : searching
          ? 'جارٍ البحث…'
          : result.total || places
            ? `${versesCount(result.total)} في القرآن، و${placesCount(places)} في الشرح`
            : 'لا نتائج',
  );

  // Back to this screen puts it where it was, once its lists are drawn again (lib/nav/scroll.ts)
  keepScroll();
</script>

<svelte:head><title>البحث · {appName}</title></svelte:head>

<AppBar back={{ href: '/', label: 'الرئيسية' }} title="البحث" />

<main id="main" class="search-page">
  <h1 class="sr-only">البحث في القرآن والشرح</h1>
  <form role="search" onsubmit={(e) => e.preventDefault()}>
    <div class="field">
      <Icon name="search" />
      <input
        bind:this={input}
        value={query}
        oninput={(e) => ((query = e.currentTarget.value), oninput())}
        type="search"
        enterkeyhint="search"
        placeholder="كلمة من آية أو من الشرح، أو «البقرة ٥»"
        aria-label="ابحث في القرآن والشرح"
        autocomplete="off"
      />
      {#if query}<button type="button" class="tool clear" onclick={clear}><Icon name="close" /><span class="tool-l">امسح</span></button>{/if}
    </div>
  </form>

  <!-- what screen readers hear as the query changes: the counts, not the lists -->
  <p class="sr-only" role="status">{said}</p>

  {#if ref}
    <a class="row go-row" href="/{ref.s}/{ref.a}"><span class="grow">اذهب إلى {verseRef(ref.s, ref.a)}</span><Icon name="next" /></a>
  {/if}
  {#if named.length}
    <ul class="surahs">
      {#each named as s (s)}
        <li><a class="chip" href="/{s}">سورة {surahInfo(s).name}<span>{versesCount(surahInfo(s).verses)}</span></a></li>
      {/each}
    </ul>
  {/if}

  {#if !asked}
    {#if !ref && !named.length}<p class="help">اكتب الكلمة كما تكتبها عادة، بلا تشكيل. أو اكتب اسم السورة ورقم الآية، مثل «البقرة ٥».</p>{/if}
  {:else if corpus && !searching && !result.total && !places && !ref && !named.length && !exFailed}
    <div class="state">
      <Icon name="search" />
      <h2>لا شيء يطابق «{query.trim()}»</h2>
      <p>جرّب كلمة أقصر، أو اكتب اسم السورة ورقم الآية، مثل «البقرة ٥».</p>
    </div>
  {:else}
    {#if failed}
      <p class="note">البحث في الآيات لم يُحفظ على الجهاز بعد، ويحتاج إلى اتصال.</p>
    {:else if !corpus}
      <div class="wait" aria-busy="true"><span class="sk"></span><span class="sk"></span></div>
    {:else if result.total}
      <section class="hits" aria-labelledby="h-verses">
        <h2 id="h-verses">في الآيات <span class="n">{versesCount(result.total)}</span></h2>
        <ol>
          {#each result.hits.slice(0, shownVerses) as h (`${h.s}:${h.a}`)}
            {const f = $derived(found(h.s, h.a, h.at))}
            {const k = $derived(`${h.s}:${h.a}`)}
            <li>
              <a class="hit" href="/{h.s}/{h.a}">
                <span class="ref">
                  {#if done.has(k)}<i class="mk" aria-hidden="true"></i>{/if}{listRef(h.s, h.a, !!f && f.list.length - 1 > 25)}{#if done.has(k)}<span
                      class="mk-l"
                    >
                      <span class="sr-only">، </span>مفهومة
                    </span>{/if}{#if h.s > releasedSurahs}<span class="not-yet">لم يُعدّ الشرح بعد</span>{/if}
                </span>
                {#if f}
                  <VerseShown words={f.list} marked={f.marked} at={f.from ?? 0} />
                {:else}
                  <span class="vs-wait" aria-hidden="true"><span class="sk"></span></span>
                {/if}
              </a>
            </li>
          {/each}
        </ol>
        {#if result.hits.length > shownVerses}<button type="button" class="more" onclick={() => (shownVerses += STEP)}>
            {rest(result.hits.length - shownVerses, STEP)}
          </button>{/if}
      </section>
    {/if}

    {#if groups.length || searching || exFailed}
      <section class="hits" aria-labelledby="h-ex" aria-busy={searching}>
        <h2 id="h-ex">
          في الشرح {#if groups.length}<span class="n">{placesCount(places)} في {versesCount(groups.length)}</span>{/if}
        </h2>
        {#if groups.length}
          <ol class="groups">
            {#each groups.slice(0, shownGroups) as g (g.key)}
              {const v = $derived(parseKey(g.key))}
              {const all = $derived(open[g.key] || g.hits.length <= 2)}
              <li class="group">
                <a class="gh" href="/{v.s}/{v.a}">
                  {#if done.has(g.key)}<i class="mk" aria-hidden="true"></i>{/if}<span>{verseRef(v.s, v.a)}</span><span class="n">
                    <span class="sep">·</span>{' '}{placesCount(g.hits.length)}
                  </span>{#if done.has(g.key)}<span class="mk-l"><span class="sr-only">، </span>مفهومة</span>{/if}
                </a>
                <ul>
                  {#each all ? g.hits : g.hits.slice(0, 2) as h, i (i)}
                    {const sn = $derived(snippet(h.text, needle))}
                    <li>
                      <a class="hit ex" href="/{v.s}/{v.a}{h.id ? `#${h.id}` : ''}">
                        <span class="kind">{kindOf(h)}</span>
                        <span class="t">
                          {#if sn.cutStart}…{' '}{/if}{#each sn.pieces as x, j (j)}{const openQ = $derived(x.quran && !sn.pieces[j - 1]?.quran)}{const closeQ =
                              $derived(x.quran && !sn.pieces[j + 1]?.quran)}{x.sp ? ' ' : ''}{#if openQ}<span class="orn">﴿</span>{/if}<span
                              class={{ quran: x.quran }}
                            >
                              {#if x.mark}<mark>{x.t}</mark>{:else}{x.t}{/if}
                            </span>{#if closeQ}<span class="orn">﴾</span>{/if}{/each}{#if sn.cutEnd}{' '}…{/if}
                        </span>
                      </a>
                    </li>
                  {/each}
                </ul>
                {#if !all}<button type="button" class="more" onclick={() => (open[g.key] = true)}>اعرضها كلها ({ar(g.hits.length)})</button>{/if}
              </li>
            {/each}
          </ol>
          {#if groups.length > shownGroups}<button type="button" class="more" onclick={() => (shownGroups += STEP)}>
              {rest(groups.length - shownGroups, STEP)}
            </button>{/if}
        {/if}
        {#if searching}
          <p class="note" aria-hidden="true">يُبحث في الشرح…</p>
        {:else if exFailed}
          <p class="note">البحث في الشرح غير متاح دون اتصال.</p>
        {/if}
      </section>
    {/if}
  {/if}

  <p class="credit">نص القرآن بالإملاء المعتاد، للبحث: <a href="https://tanzil.net" rel="noopener">Tanzil.net</a></p>
</main>

<style>
  .search-page {
    container-type: inline-size;
    max-inline-size: 600px;
    margin-inline: auto;
    padding: 8px 20px 48px;
  }
  .clear {
    margin-inline-end: -8px;
  }
  .help {
    margin-block-start: 16px;
    color: var(--ink-2);
    font-size: 0.9375rem;
    line-height: 1.8;
  }
  .go-row {
    margin-block-start: 10px;
    padding-inline: 14px;
    box-shadow: inset 0 0 0 1px var(--line);
    font-weight: 700;
  }
  .surahs {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-block-start: 12px;
  }
  .surahs .chip {
    gap: 6px;
    color: var(--ink);
  }
  .surahs .chip span {
    color: var(--ink-2);
    font-weight: 500;
  }
  .hits {
    margin-block-start: 22px;
  }
  .hits h2 {
    font-size: 1rem;
    font-weight: 700;
  }
  .n {
    margin-inline-start: 6px;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 500;
  }
  .hits ol {
    margin-block-start: 4px;
  }
  .hits ol > li + li {
    border-block-start: 1px solid var(--line);
  }
  .hit {
    display: block;
    padding: 12px 4px;
    border-radius: var(--r-s);
    color: var(--ink);
    text-decoration: none;
  }
  @media (hover: hover) {
    .hit:hover,
    .gh:hover {
      background: var(--wash);
    }
  }
  .hit:active {
    background: var(--wash);
  }
  .ref,
  .kind {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 600;
  }
  .hit :global(.vs) {
    margin-block-start: 2px;
  }
  .vs-wait {
    display: block;
    padding-block: 0.5em;
  }
  .vs-wait .sk {
    block-size: 1.6em;
    inline-size: 86%;
  }
  .group {
    padding-block: 10px 6px;
  }
  .gh {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    min-block-size: 44px;
    padding-inline: 4px;
    border-radius: var(--r-s);
    color: var(--ink);
    font-weight: 700;
    text-decoration: none;
  }
  .gh .n {
    margin: 0;
  }
  .group ul > li + li {
    border-block-start: 1px dashed var(--line);
  }
  .hit.ex {
    padding-block: 8px;
  }
  .t {
    display: block;
    margin-block-start: 4px;
    line-height: 1.85;
  }
  /* the match: bold ink, never red (finding is not explaining) */
  .t mark {
    background: none;
    color: var(--ink);
    font-weight: 700;
  }
  .t .quran {
    font-family: var(--quran);
    font-size: var(--q-quote);
    line-height: 1;
    word-spacing: var(--q-space);
    color: var(--ink);
  }
  .t .quran mark {
    font-weight: inherit;
    text-decoration: underline 2px var(--ink);
    text-underline-offset: 0.45em;
  }
  /* ﴿ ﴾ as in the explanation (Rich.svelte): the interface face, a little above the text, firm and in full ink, so
     where Allah's words begin and end is seen in a snippet too */
  .orn {
    font-family: var(--ui);
    font-size: 1.1em;
    font-weight: 600;
    line-height: 1;
    color: var(--ink);
  }
  .more {
    margin-block-start: 4px;
  }
  .note {
    margin-block: 10px;
    color: var(--ink-2);
    font-size: 0.875rem;
  }
  .wait {
    display: grid;
    gap: 12px;
    margin-block-start: 22px;
  }
  .wait .sk {
    block-size: 2.4rem;
  }
  .credit {
    margin-block-start: 40px;
    color: var(--ink-2);
    font-size: 0.8125rem;
  }
</style>
