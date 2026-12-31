<script lang="ts">
  // Home (spec §7, UX 10): where you were and the way back there, how far you have come, the way into the Quran by
  // surah, juz' or page, the saved verses and the tools. Progress is a count and a 2 px ink bar per row, so 6236
  // verses never become a wall of marks. Prerendered: what comes from this device (progress, the place, the saved
  // verses) fills boxes of fixed size, so nothing moves when it arrives.
  // On a phone the saved verses come before the long list (the latest three) and the tools after it; from 1100 px
  // both sit in a column beside the list.
  import { onMount } from 'svelte';
  import { appName, appNamePlain, appTagline, releasedSurahs } from '#lib/config.ts';
  import AppBar from '#lib/components/AppBar.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Logo from '#lib/components/Logo.svelte';
  import QText from '#lib/components/QText.svelte';
  import { parseTokens, quranTokens } from '#lib/content/tokens.ts';
  import { loadContent, loadMeta, loadSurah, peekSurah } from '#lib/quran/data.ts';
  import { listRef, versePart } from '#lib/quran/part.ts';
  import { parseKey, stepVerse, surahInfo, surahs, TOTAL_VERSES, verseIndex, versesThrough } from '#lib/quran/surahs.ts';
  import type { Meta } from '#lib/quran/types.ts';
  import VerseShown from '#lib/quran/VerseShown.svelte';
  import { readerHref } from '#lib/reader/nav.ts';
  import { quranFont } from '#lib/ready.ts';
  import { resolvedTheme, settings } from '#lib/settings.svelte.ts';
  import { install, promptInstall, startInstall } from '#lib/install.svelte.ts';
  import { ar, verseRef, versesCount } from '#lib/text/arabic.ts';
  import { readPosition } from '#lib/user/position.ts';
  import { markWelcomed } from '#lib/welcome/seen.ts';
  import { bookmarks, done, doneBySurah, loadUser } from '#lib/user/progress.svelte.ts';
  const installable = $derived(install.event !== null && !install.installed);

  type Tab = 'surahs' | 'juz' | 'pages';
  const TABS: [Tab, string][] = [
    ['surahs', 'السور'],
    ['juz', 'الأجزاء'],
    ['pages', 'الصفحات'],
  ];
  const TAB_KEY = 'tibyan:home-tab';
  let tab = $state<Tab>('surahs');
  let meta = $state<Meta | null>(null);
  /** the Quran text of the verses shown here (continue card, saved verses) is drawn once its font is ready */
  let fontReady = $state(false);
  /** bumped when a surah's words arrive, so the verses shown re-read them */
  let loaded = $state(0);
  let allSaved = $state(false);

  // where you were (spec §7): in the reader, or in an explanation (open it again, where the question you were at is
  // shown, or the next verse once this one is understood)
  type Continue = { href: string; s: number; a: number; at: string | null; start: boolean };
  let cont = $state<Continue>({ href: '/1', s: 1, a: 1, at: null, start: true });
  let atText = $state<string | null>(null);

  const perSurah = $derived(doneBySurah(done.keys()));
  const doneIndex = $derived(new Set([...done.keys()].map((k) => verseIndex(parseKey(k).s, parseKey(k).a))));
  const saved = $derived([...bookmarks.entries()].toSorted((x, y) => y[1] - x[1]).map(([k]) => parseKey(k)));
  const isDark = $derived(resolvedTheme(settings.theme) === 'dark');

  // Progress counts against the verses this release explains, the only ones that can be marked (6236 would read
  // as a goal no one can reach yet); a surah or juz' with nothing explained says so. A row shows its count only once
  // the reader has understood a verse in it, and names what it counts: a bare «٠ من ٧» read as if the app had
  // covered nothing. The words are a noun phrase, the same for every reader («مفهومة», never a vowelled «فهمتَ»).
  const explained = versesThrough(releasedSurahs);
  const progress = (n: number, of: number, partial = false) => (n ? `مفهومة: ${ar(n)} من ${ar(of)}${partial ? ' مشروحة' : ''}` : '');
  const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(2)}%`;
  /** the explained verses from `from` (a verse key) up to the one before `to`, counted, and how many are understood */
  function span(from: string, to?: string): { n: number; of: number; all: number } {
    const a = verseIndex(parseKey(from).s, parseKey(from).a);
    const end = to ? verseIndex(parseKey(to).s, parseKey(to).a) : TOTAL_VERSES + 1;
    const b = Math.min(end, explained + 1);
    let n = 0;
    for (const i of doneIndex) if (i >= a && i < b) n++;
    return { n, of: Math.max(0, b - a), all: end - a };
  }
  const words = (s: number, a: number) => (void loaded, peekSurah(s)?.verses[a - 1]?.words ?? []);

  async function show(t: Tab) {
    tab = t;
    try {
      localStorage.setItem(TAB_KEY, t);
    } catch {
      // storage blocked: the tab is simply not remembered
    }
    if (t !== 'surahs') meta ??= await loadMeta().catch(() => null);
  }

  async function need(list: number[]) {
    await Promise.all([...new Set(list)].map((s) => loadSurah(s).catch(() => null)));
    loaded++;
  }

  function where(): Continue {
    const p = readPosition();
    if (!p) return { href: '/1', s: 1, a: 1, at: null, start: true };
    if (!p.ex) return { href: readerHref(p.s, p.a), s: p.s, a: p.a, at: null, start: false };
    // left in an explanation: back into it, or once understood, on to the next verse of the same surah
    const next = done.has(`${p.s}:${p.a}`) ? stepVerse(p.s, p.a, 1) : null;
    if (next && next.s === p.s) return { href: `/${next.s}/${next.a}`, s: next.s, a: next.a, at: null, start: false };
    const at = placeAt(`${p.s}:${p.a}`);
    // the deep link to a question: the explanation opens there, with focus on it
    return { href: `/${p.s}/${p.a}${at ? `#${at}` : ''}`, s: p.s, a: p.a, at, start: false };
  }
  /** the question the reader was at in that verse (explain/fold.ts keeps it) */
  function placeAt(key: string): string | null {
    try {
      const all = JSON.parse(localStorage.getItem('tibyan:places') ?? '{}') as Record<string, { at?: unknown }>;
      const at = all[key]?.at;
      return typeof at === 'string' && /^[ple]\d+$/.test(at) ? at : null;
    } catch {
      return null;
    }
  }
  async function question(s: number, a: number, at: string) {
    const c = await loadContent(s, a).catch(() => null);
    if (c?.status !== 'ready') return;
    const list = { p: c.points, l: c.lessons, e: c.eloquence }[at[0] as 'p' | 'l' | 'e'];
    const q = list?.[Number(at.slice(1))]?.q;
    if (!q) return;
    await need(quranTokens(parseTokens(q)).map((t) => t.s));
    atText = q;
  }

  onMount(() => {
    startInstall();
    try {
      const t = localStorage.getItem(TAB_KEY);
      if (t === 'juz' || t === 'pages') void show(t);
    } catch {
      // storage blocked: the first tab
    }
    void loadUser().then(() => {
      cont = where();
      if (cont.at) void question(cont.s, cont.a, cont.at);
      void need([cont.s, ...saved.map((x) => x.s)]);
    });
    void quranFont().then(() => (fontReady = true));
  });
</script>

<svelte:head><title>{appName} · {appTagline}</title></svelte:head>

<AppBar>
  {#snippet start()}
    <!-- the wordmark at 32 px: under 48 px, the one-ink version -->
    <a class="home-mark" href="/" aria-label="{appNamePlain}، الرئيسية"><Logo mono label={null} /></a>
  {/snippet}
  {#snippet tools()}
    <!-- only where the browser can install the app, and gone once it is installed (install.svelte.ts). «تثبيت», Google
         Play's word for its install button; while it is there the theme switch shows its icon alone, so the bar fits a
         360 px phone -->
    {#if installable}
      <button type="button" class="tool" onclick={promptInstall}><Icon name="install" /><span class="tool-l">تثبيت</span></button>
    {/if}
    <button type="button" class={['tool', { 'icon-only': installable }]} aria-pressed={isDark} onclick={() => (settings.theme = isDark ? 'light' : 'dark')}>
      <Icon name="theme" /><span class="tool-l">الوضع الداكن</span>
    </button>
    <a class="tool" href="/settings"><Icon name="settings" /><span class="tool-l">الإعدادات</span></a>
  {/snippet}
</AppBar>

<main id="main" class="home">
  <h1 class="sr-only">{appNamePlain}: {appTagline}</h1>

  <!-- A first visit only: app.html sets data-first on <html> before the first paint, so the note is there from the
       start and never moves the page. It says what the app does (the scholars' words from many books, gathered into one explanation), who wrote the
       wording, and that every sentence has its source; «كيف يعمل تبيان» says the rest. -->
  <div class="first-note">
    <p>
      يجمع تبيان كلام العلماء في الآية من كتبهم في شرح واحد، بعبارة الذكاء الاصطناعي، ولكل جملة فيه مصدرها: نصوص الكتب بحروفها.
      <a href="/welcome">كيف يعمل {appNamePlain}<Icon name="forward" /></a>
    </p>
    <button type="button" class="x" onclick={markWelcomed}><Icon name="close" /><span class="sr-only">أغلق هذه الملاحظة</span></button>
  </div>

  <a class="field search-link" href="/search"><Icon name="search" /><span>ابحث في القرآن والشرح</span></a>

  <a class="continue" href={cont.href}>
    <span class="label">{cont.start ? 'ابدأ القراءة' : 'تابع القراءة'}</span>
    <span class="where">{surahInfo(cont.s).name}<span class="sep">{' · '}</span>الآية {ar(cont.a)}</span>
    <span class="at">
      {#if atText}عند: <QText text={atText} />{/if}
    </span>
    <span class="cv">
      {#if fontReady && words(cont.s, cont.a).length}<VerseShown words={words(cont.s, cont.a)} max={12} />{/if}
    </span>
    <span class="go" aria-hidden="true"><Icon name="forward" /></span>
  </a>

  <aside class="side" aria-label="المفضّلة والأدوات">
    <section class="saved" aria-labelledby="h-saved">
      <h2 class="h" id="h-saved">
        المفضّلة{#if saved.length}<span class="n">{ar(saved.length)}</span>{/if}
      </h2>
      {#if saved.length}
        <ul class={['rows', { all: allSaved }]}>
          {#each saved as m, i (`${m.s}:${m.a}`)}
            {const shown = $derived(versePart(words(m.s, m.a)))}
            <li class={{ later: i >= 3 }}>
              <a class="row" href="/{m.s}/{m.a}">
                <Icon name="bookmarked" />
                <span class="grow">
                  <span class="ref">
                    {#if done.has(`${m.s}:${m.a}`)}<i class="mk" aria-hidden="true"></i>{/if}{listRef(m.s, m.a, shown.part)}{#if done.has(`${m.s}:${m.a}`)}<span
                        class="mk-l"
                      >
                        <span class="sr-only">، </span>مفهومة
                      </span>{/if}{#if m.s > releasedSurahs}<span class="not-yet">لم يُعدّ الشرح بعد</span>{/if}
                  </span>
                  {#if fontReady && shown.words.length}<VerseShown words={words(m.s, m.a)} />{/if}
                </span>
              </a>
            </li>
          {/each}
        </ul>
        {#if saved.length > 3 && !allSaved}
          <button type="button" class="more" onclick={() => (allSaved = true)}>اعرض كل المفضّلة ({ar(saved.length)})</button>
        {/if}
      {:else}
        <div class="empty">
          <p>لا شيء بعد.</p>
          <p class="quiet">أضف آيةً إلى المفضّلة من صفحة شرحها.</p>
        </div>
      {/if}
    </section>

    <nav class="tools" aria-label="أدوات">
      <ul class="rows">
        <li><a class="row" href="/search"><Icon name="search" /><span class="grow">البحث</span><Icon name="forward" /></a></li>
        <li>
          <a class="row" href="/fihris">
            <Icon name="index" /><span class="grow">الفهرس: الأسئلة، وأسماء الأساليب، وقوائم الآيات والقصص</span><Icon name="forward" />
          </a>
        </li>
        <li><a class="row" href="/welcome"><Icon name="info" /><span class="grow">كيف يعمل {appNamePlain}</span><Icon name="forward" /></a></li>
        <li><a class="row" href="/method"><Icon name="method" /><span class="grow">كيف كُتب الشرح</span><Icon name="forward" /></a></li>
        <li><a class="row" href="/settings"><Icon name="settings" /><span class="grow">الإعدادات</span><Icon name="forward" /></a></li>
      </ul>
    </nav>
  </aside>

  <div class="whole">
    <p>{done.size ? `تقدّمك: ${ar(done.size)} من ${ar(explained)} آية مشروحة` : 'يظهر تقدّمك هنا حين تضغط «فهمتُها»'}</p>
    <span class="pbar" aria-hidden="true"><i style:--p={pct(done.size, explained)}></i></span>
  </div>

  <div class="seg full tabs" role="group" aria-label="تصفّح القرآن">
    {#each TABS as [id, label] (id)}
      <button type="button" aria-pressed={tab === id} onclick={() => show(id)}>{label}</button>
    {/each}
  </div>

  <section class="list" aria-label={TABS.find((x) => x[0] === tab)![1]}>
    {#if tab === 'surahs'}
      {#each surahs as x (x.s)}
        {const n = $derived(perSurah.get(x.s) ?? 0)}
        <a class={['srow', { bare: x.s > releasedSurahs }]} href="/{x.s}">
          <span class="name">{x.name}</span>
          {#if x.s <= releasedSurahs}
            <span class="status">{progress(n, x.verses)}</span>
          {:else}
            <span class="status not-yet">لم يُعدّ الشرح بعد</span>
          {/if}
          <span class="meta">{x.type}<span class="sep">{' · '}</span>{versesCount(x.verses)}</span>
          {#if x.s <= releasedSurahs}<span class="pbar" aria-hidden="true"><i style:--p={pct(n, x.verses)}></i></span>{/if}
        </a>
      {/each}
    {:else if !meta}
      <p class="wait" aria-busy="true">جارٍ التحميل…</p>
    {:else if tab === 'juz'}
      {#each meta.juz as j, i (j.n)}
        {const r = $derived(span(j.key, meta.juz[i + 1]?.key))}
        {const at = $derived(parseKey(j.key))}
        <a class={['srow', { bare: !r.of }]} href={readerHref(at.s, at.a)}>
          <span class="name">الجزء {ar(j.n)}</span>
          {#if r.of}
            <span class="status">{progress(r.n, r.of, r.of < r.all)}</span>
          {:else}
            <span class="status not-yet">لم يُعدّ الشرح بعد</span>
          {/if}
          <span class="meta">يبدأ من {verseRef(at.s, at.a)}<span class="sep">{' · '}</span>الصفحة {ar(j.page)}</span>
          {#if r.of}<span class="pbar" aria-hidden="true"><i style:--p={pct(r.n, r.of)}></i></span>{/if}
        </a>
      {/each}
    {:else}
      {#each Object.entries(meta.pageStart) as [p, key] (p)}
        {const at = $derived(parseKey(key))}
        <a class="srow page" href={readerHref(at.s, at.a)}>
          <span class="name">الصفحة {ar(p)}</span>
          <span class="meta">تبدأ من {verseRef(at.s, at.a)}</span>
        </a>
      {/each}
    {/if}
  </section>
</main>

<style>
  .home {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'note' 'search' 'continue' 'saved' 'whole' 'tabs' 'list' 'tools';
    max-inline-size: 600px;
    margin-inline: auto;
    padding: 4px 20px calc(48px + var(--safe-bottom));
  }
  /* on a phone and a tablet the column's two parts go where they are used: the saved verses near the top, the tools
     at the end */
  .side {
    display: contents;
  }
  .home-mark {
    display: flex;
    align-items: center;
    block-size: 44px;
    padding-inline: 12px 8px;
    border-radius: var(--r-m);
    color: var(--ink);
  }
  .home-mark :global(svg) {
    block-size: 32px;
    inline-size: auto;
  }
  .first-note {
    display: none;
    grid-area: note;
    align-items: start;
    gap: 4px;
    margin-block: 8px;
    padding-block: 10px;
    padding-inline: 16px 4px;
    border: 1px solid var(--line);
    border-radius: var(--r-m);
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.75;
  }
  :global(:root[data-first]) .first-note {
    display: flex;
  }
  .first-note p {
    flex: 1;
    padding-block: 2px;
  }
  .first-note a {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-weight: 600;
    white-space: nowrap;
  }
  .first-note a :global(svg) {
    inline-size: 1.1em;
    block-size: 1.1em;
  }
  .first-note .x {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: 44px;
    block-size: 44px;
    margin-block: -8px;
    border-radius: var(--r-m);
    color: var(--ink-2);
  }
  .search-link {
    grid-area: search;
    margin-block: 4px 20px;
    text-decoration: none;
  }
  .search-link span {
    color: var(--ink-2);
  }

  .continue {
    grid-area: continue;
    position: relative;
    display: block;
    padding: 16px 18px 14px;
    border-radius: var(--r-l);
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--ink);
    text-decoration: none;
    transition: background-color 120ms linear;
  }
  @media (hover: hover) {
    .continue:hover {
      background: var(--wash);
    }
  }
  .continue:active {
    background: var(--wash);
  }
  .label {
    display: block;
    padding-inline-end: 32px;
    font-size: 0.875rem;
    color: var(--ink-2);
  }
  .where {
    display: block;
    margin-block-start: 2px;
    padding-inline-end: 32px;
    font-size: 1.125rem;
    font-weight: 700;
  }
  /* each line keeps its room before it is filled: the place, then two lines of the verse */
  .at {
    display: block;
    min-block-size: 1.6em;
    overflow: hidden;
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--ink-2);
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  /* two lines of the verse kept, whatever comes: nothing under the card moves when it arrives */
  .cv {
    display: block;
    --vs-size: 1.5rem;
    min-block-size: calc(2 * 2.05 * min(1.5rem * var(--q), 100cqi / 5.2));
    margin-block-start: 4px;
  }
  .go {
    position: absolute;
    inset-inline-end: 14px;
    inset-block-start: 22px;
    color: var(--ink-2);
  }
  .go :global(svg) {
    inline-size: 22px;
    block-size: 22px;
  }

  .saved {
    grid-area: saved;
    margin-block-start: 28px;
  }
  .h {
    display: flex;
    align-items: baseline;
    gap: 8px;
    font-size: calc(1.25rem * var(--r));
    font-weight: 700;
  }
  .h .n {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--ink-2);
  }
  .saved ul {
    margin-block-start: 6px;
  }
  .saved .row {
    align-items: flex-start;
  }
  .saved .row > :global(svg) {
    margin-block-start: 3px;
    color: var(--ink);
  }
  .ref {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    font-weight: 600;
  }
  .saved .later {
    display: none;
  }
  .saved .all .later {
    display: block;
  }
  .empty {
    margin-block-start: 8px;
    padding: 14px 16px;
    border-radius: var(--r-m);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .whole {
    grid-area: whole;
    margin-block-start: 28px;
  }
  .whole p {
    font-size: 0.9375rem;
    font-weight: 600;
  }
  .whole .pbar {
    margin-block-start: 8px;
  }
  .tabs {
    grid-area: tabs;
    margin-block-start: 16px;
  }
  .list {
    grid-area: list;
    margin-block-start: 8px;
  }
  .srow {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: baseline;
    gap: 0 12px;
    min-block-size: 56px;
    padding: 10px 4px 0;
    color: var(--ink);
    text-decoration: none;
    transition: background-color 120ms linear;
    content-visibility: auto;
    contain-intrinsic-block-size: auto 76px;
  }
  /* a page row, and a row with nothing explained yet, have no progress line: a hairline parts it from the next */
  .srow.page,
  .srow.bare {
    padding-block-end: 12px;
    border-block-end: 1px solid var(--line);
    contain-intrinsic-block-size: auto 56px;
  }
  @media (hover: hover) {
    .srow:hover {
      background: var(--wash);
    }
  }
  .srow:active {
    background: var(--wash);
  }
  .srow .name {
    font-size: 1.1875rem;
    font-weight: 700;
  }
  .srow .status,
  .srow .meta {
    font-size: 0.875rem;
    color: var(--ink-2);
  }
  /* the row's progress, which also parts it from the next */
  .srow .pbar {
    grid-column: 1 / -1;
    margin-block-start: 10px;
  }
  .wait {
    padding-block: 24px;
    color: var(--ink-2);
  }

  .tools {
    grid-area: tools;
    margin-block-start: 32px;
  }
  .tools .row > :global(svg:last-child) {
    inline-size: 18px;
    block-size: 18px;
  }

  /* a 320 px phone, or one zoomed in: the three tabs share what is left */
  @media (max-width: 22rem) {
    .home {
      padding-inline: 12px;
    }
    .tabs > button {
      min-inline-size: 0;
      padding-inline: 4px;
    }
  }
  @media (min-width: 700px) {
    .home {
      max-inline-size: 720px;
      padding-inline: 40px;
    }
  }
  /* a desktop: the reading on one side; the saved verses and the tools in a column beside it */
  @media (min-width: 1100px) {
    .home {
      max-inline-size: 1120px;
      grid-template-columns: minmax(0, 1fr) 360px;
      grid-template-areas: 'note side' 'search side' 'continue side' 'whole side' 'tabs side' 'list side';
      grid-template-rows: auto auto auto auto auto 1fr;
      column-gap: 56px;
      padding-block-start: 16px;
    }
    .side {
      display: block;
      grid-area: side;
      align-self: start;
      position: sticky;
      inset-block-start: calc(var(--bar) + 16px);
      max-block-size: calc(100dvh - var(--bar) - 32px);
      overflow-y: auto;
    }
    .saved {
      margin-block-start: 4px;
    }
    .saved .later {
      display: block;
    }
    .saved .more {
      display: none;
    }
    .cv {
      --vs-size: 1.875rem;
    }
  }
</style>
