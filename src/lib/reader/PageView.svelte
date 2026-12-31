<script lang="ts">
  // The page view: the 1441H Madinah page, 15 lines in that page's own QCF V4 font (spec «Page», UX 12). Nothing is
  // drawn on the page until it is tapped (D68): a tap on any word, or anywhere in its line, chooses its verse, which
  // is washed, and a small bar offers its explanation and its recitation. A verse's end marker opens it at once.
  // The page font is loaded on demand (FontFace API) and the neighbours are warmed, so turning is instant. Swipe,
  // the arrow keys or the buttons turn pages (in a right-to-left book the next page is to the left); a turn
  // crossfades in 200 ms. From 1100 px the mushaf opens on a spread: the odd page at the right, as it is printed.
  import { goto } from '$app/navigation';
  import { onMount, tick } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { refreshHighlights } from '../highlight.ts';
  import { loadPage, loadSurah, peekSurah } from '../quran/data.ts';
  import { installPagePalettes, loadPageFont, warmNeighbours } from '../quran/page-fonts.ts';
  import { linesOnPage, pageFamily, pageHtml } from '../quran/render.ts';
  import { parseKey, surahInfo } from '../quran/surahs.ts';
  import { PAGES, type Word } from '../quran/types.ts';
  import { contentReady } from '../ready.ts';
  import { releasedSurahs } from '../config.ts';
  import { settings } from '../settings.svelte.ts';
  import { ar, verseRef } from '../text/arabic.ts';

  let {
    page = $bindable(1),
    s,
    wide = false,
    onverse,
    onplay,
    onturn,
  }: {
    page: number;
    /** the surah of the page in view (its first verse), for «عن السورة» */
    s: number;
    /** from 1100 px: two pages side by side */
    wide?: boolean;
    onverse: (s: number, a: number) => void;
    onplay: (s: number, a: number) => void;
    onturn: (firstKey: string) => void;
  } = $props();

  type Drawn = { p: number; html: string; first: string; surahs: number[] };

  async function draw(p: number): Promise<Drawn> {
    const layout = await loadPage(p);
    const surahs = [...new Set(layout.lines.flatMap((l) => l.words.map((w) => Number(w.key.split(':')[0]))))];
    await Promise.all([...surahs.map((n) => loadSurah(n)), loadSurah(1), loadPageFont(p), p > 2 ? loadPageFont(1) : null]);
    const words = new Map<string, Word>();
    for (const n of surahs) for (const v of peekSurah(n)!.verses) for (const w of v.words) if (w.page === p) words.set(`${v.key}:${w.p}`, w);
    const html = pageHtml(layout, { words, basmala: peekSurah(1)!.verses[0]!, surahName: (n) => surahInfo(n).name });
    warmNeighbours(p);
    for (const n of [p + 1, p - 1, ...(two ? [p + 2, p - 2] : [])]) if (n >= 1 && n <= PAGES) void loadPage(n).catch(() => {});
    return { p, html, first: layout.lines[0]!.words[0]!.key, surahs };
  }

  /** the two pages of the spread a page is on: the odd one at the right (first, in a right-to-left row) */
  const pair = (p: number) => (p % 2 ? [p, Math.min(p + 1, PAGES)] : [p - 1, p]).filter((n, i, all) => all.indexOf(n) === i);
  /** two facing pages: a wide screen, unless the reader chose one larger page (settings.spread) */
  const two = $derived(wide && settings.spread);
  const shown = $derived(two ? pair(page) : [page]);

  let drawn = $state<Drawn[]>([]);
  let failed = $state(false);
  let token = 0;
  let root: HTMLElement;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  $effect(() => {
    const list = shown;
    const mine = ++token;
    failed = false;
    Promise.all(list.map(draw)).then(
      async (d) => {
        if (mine !== token) return;
        const show = () => {
          drawn = d;
          if (sel && !d.some((x) => x.html.includes(`data-w="${sel}:`))) sel = null;
        };
        // a turn fades the new page in (the first page simply appears). Not a view transition: while one plays the
        // browser sends every touch to the page itself and cancels it, so a second swipe soon after a turn was lost
        const fade = drawn.length > 0 && !reduced();
        show();
        await tick();
        if (fade) root?.querySelector('.spread')?.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 180, easing: 'linear' });
        mark();
        refreshHighlights();
        contentReady();
      },
      () => mine === token && (failed = true),
    );
  });

  function onkey(e: KeyboardEvent) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
    if (e.key === 'ArrowLeft') turn(1);
    else if (e.key === 'ArrowRight') turn(-1);
    else if (e.key === 'Escape' && sel) choose(null);
    else return;
    e.preventDefault();
  }

  onMount(() => {
    installPagePalettes();
    addEventListener('keydown', onkey);
    return () => removeEventListener('keydown', onkey);
  });

  function turn(dir: 1 | -1) {
    const n = dir === 1 ? shown.at(-1)! + 1 : shown[0]! - 1;
    if (n < 1 || n > PAGES) return;
    page = n;
    void loadPage(two ? pair(n)[0]! : n).then((l) => onturn(l.lines[0]!.words[0]!.key));
    toTop();
  }

  /** a page turned while its foot was in view (the pager is under the page) starts at its top, under the bar */
  function toTop() {
    const top = root?.querySelector('.spread')?.getBoundingClientRect().top;
    const bar = parseFloat(getComputedStyle(root).getPropertyValue('--bar')) * parseFloat(getComputedStyle(document.documentElement).fontSize) || 56;
    if (top !== undefined && top < bar) scrollBy({ top: top - bar - 8, behavior: 'instant' });
  }

  // Swipe: a horizontal drag of 48px or more turns the page. In a right-to-left book the next page lies to the left,
  // so it is drawn in by a drag to the right (UX 12), as a printed page is turned. Vertical drags scroll.
  let start: { x: number; y: number; t: number } | null = null;
  let dx = $state(0);
  let swiped = false;
  function down(e: PointerEvent) {
    if (e.pointerType === 'mouse') return;
    start = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    swiped = false;
  }
  function move(e: PointerEvent) {
    if (!start) return;
    const x = e.clientX - start.x;
    if (Math.abs(e.clientY - start.y) > Math.abs(x) && Math.abs(x) < 12) return;
    dx = x;
    if (Math.abs(x) > 10) swiped = true;
  }
  function up(e: PointerEvent) {
    if (!start) return;
    const x = e.clientX - start.x;
    const fast = Math.abs(x) > 24 && e.timeStamp - start.t < 250;
    if (Math.abs(x) >= 48 || fast) turn(x > 0 ? 1 : -1);
    start = null;
    dx = 0;
  }

  // The verse chosen on the page: «s:a», its words washed, and the bar.
  let sel = $state<string | null>(null);
  const chosen = $derived(sel ? parseKey(sel) : null);
  function mark() {
    if (!root) return;
    for (const el of root.querySelectorAll('.mushaf .on')) el.classList.remove('on');
    // sel is two numbers read from the page's own data-w, never free text
    if (sel) for (const el of root.querySelectorAll(`.mushaf [data-w^="${sel}:"]`)) el.classList.add('on');
  }
  function choose(key: string | null) {
    sel = key;
    mark();
  }

  /** the word nearest to x on a line: each line box is the target (UX 12), not only the glyphs */
  function nearest(line: Element, x: number): HTMLElement | null {
    let best: HTMLElement | null = null;
    let gap = Infinity;
    for (const w of line.querySelectorAll<HTMLElement>('[data-w]')) {
      const r = w.getBoundingClientRect();
      const d = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
      if (d < gap) [best, gap] = [w, d];
    }
    return best;
  }

  function click(e: MouseEvent) {
    if (swiped) return;
    const t = e.target as HTMLElement;
    const n = t.closest<HTMLElement>('button.n');
    if (n?.dataset.w) {
      const [vs, va] = n.dataset.w.split(':').map(Number) as [number, number];
      return onverse(vs, va);
    }
    let w = t.closest<HTMLElement>('.mushaf [data-w]');
    const line = t.closest('.mushaf .line');
    if (!w && line && !line.matches('.banner, .basmala')) w = nearest(line, e.clientX);
    if (!w?.dataset.w) return choose(null);
    const [vs, va] = w.dataset.w.split(':');
    choose(`${vs}:${va}`);
  }

  function open(e: MouseEvent) {
    if (!chosen || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onverse(chosen.s, chosen.a);
  }

  const sr = (d: Drawn) => d.surahs.map((n) => surahInfo(n).name).join('، ');
  const pagesLabel = $derived(shown.length > 1 ? `الصفحتان ${ar(shown[0]!)} و${ar(shown[1]!)} من ${ar(PAGES)}` : `الصفحة ${ar(page)} من ${ar(PAGES)}`);
</script>

<div class={['page-view uses-player', { big: wide && !settings.spread }]} bind:this={root}>
  <!-- as under the surah's name in «آيةً بعد آية»: the surah of the page in view -->
  <p class="page-intro">
    <a class="intro-link" href="/{s}/intro" onclick={(e) => (e.preventDefault(), goto(`/${s}/intro`, { state: { fromReader: true } }))}>
      عن سورة {surahInfo(s).name}
    </a>
  </p>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    class={['spread', { dragging: dx !== 0, two: shown.length > 1 }]}
    style:--dx="{dx}px"
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={() => ((start = null), (dx = 0))}
    onclick={click}
  >
    {#if drawn.length}
      {#each drawn as d (d.p)}
        <div class="sheet">
          <!-- the page's heading, for screen readers: its words follow in Unicode, the glyphs are for the eye -->
          <h1 class="sr-only">الصفحة {ar(d.p)} من المصحف، من سورة {sr(d)}</h1>
          <div class={['mushaf', { opening: d.p <= 2, tajweed: settings.tajweed }]} style="font-family: {pageFamily(d.p)}; --lines: {linesOnPage(d.p)}">
            {@html d.html}
          </div>
          {#if shown.length > 1}<p class="no" aria-hidden="true">{ar(d.p)}</p>{/if}
        </div>
      {/each}
    {:else if failed}
      <p class="error">هذه الصفحة غير محفوظة على الجهاز، وتحتاج إلى اتصال.</p>
    {:else}
      <div class="sheet"><div class="placeholder" aria-busy="true"></div></div>
    {/if}
  </div>
  <nav class="pager" aria-label="تقليب الصفحات">
    <button type="button" class="btn sm" disabled={shown[0]! <= 1} onclick={() => turn(-1)}><Icon name="previous" /><span>السابقة</span></button>
    <span class="label">{pagesLabel}</span>
    <button type="button" class="btn sm" disabled={shown.at(-1)! >= PAGES} onclick={() => turn(1)}><span>التالية</span><Icon name="next" /></button>
  </nav>
  {#if wide}
    <!-- a wide screen shows two facing pages, each small on a laptop or a tablet held sideways: one page reads larger -->
    <p class="spread-choice">
      <button type="button" class="btn sm text" onclick={() => ((settings.spread = !settings.spread), void tick().then(toTop))}>
        {settings.spread ? 'اعرض صفحة واحدة بخط أكبر' : 'اعرض صفحتين متقابلتين'}
      </button>
    </p>
  {/if}

  {#if chosen}
    <div class="pv-bar" role="group" aria-label="الآية المختارة">
      <span class="grow">{verseRef(chosen.s, chosen.a)}</span>
      <button type="button" class="pv-act" onclick={() => onplay(chosen.s, chosen.a)}><Icon name="play" /><span>استمع</span></button>
      <!-- a surah not explained yet: its verse's page, which says so (as the flow view's links do) -->
      <a class="pv-act" href="/{chosen.s}/{chosen.a}" onclick={open}>
        <span>{chosen.s > releasedSurahs ? 'صفحة الآية' : 'اعرض الشرح'}</span><Icon name="forward" />
      </a>
    </div>
  {/if}
</div>

<style>
  .page-view {
    display: grid;
    /* one column no wider than the screen, whatever the pager under the page needs */
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
    padding: 0.25rem clamp(0.5rem, 3vw, 1.5rem) calc(5.5rem + var(--player) + var(--safe-bottom));
  }
  .spread {
    display: flex;
    justify-content: center;
    inline-size: 100%;
    touch-action: pan-y pinch-zoom;
    translate: var(--dx) 0;
    transition: translate 0.2s var(--ease-settle);
  }
  .spread.dragging {
    transition: none;
  }
  .sheet {
    container-type: inline-size;
    flex: none;
    inline-size: min(100%, calc((100dvh - var(--bar) - 9.5rem - var(--player)) * 0.62), 40rem);
  }
  /* each line at least 44 px tall: the line is the target */
  .mushaf,
  .placeholder {
    /* the widest line is about 17 em: fit it to the width */
    font-size: calc(100cqi / 17.4);
    block-size: calc(var(--lines, 15) * max(1.85em, 44px));
  }
  .mushaf {
    display: grid;
    grid-template-rows: repeat(var(--lines), 1fr);
    color: var(--ink);
    font-palette: --qcf-ink-day;
    user-select: none;
  }
  :global([data-theme='dark']) .mushaf {
    font-palette: --qcf-ink-night;
  }
  .mushaf.tajweed {
    font-palette: --qcf-tj-day;
  }
  :global([data-theme='dark']) .mushaf.tajweed {
    font-palette: --qcf-tj-night;
  }
  .mushaf.opening {
    align-content: center;
    grid-template-rows: repeat(var(--lines), max(1.85em, 44px));
  }
  .mushaf :global(.line) {
    display: flex;
    justify-content: space-between;
    align-items: center;
    white-space: nowrap;
    line-height: 1;
    cursor: pointer;
  }
  .mushaf.opening :global(.line) {
    justify-content: center;
    gap: 0.2em;
  }
  .mushaf :global(.w) {
    border-radius: 0.15em;
    transition: background-color 120ms linear;
  }
  .mushaf :global(button.w) {
    position: relative;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    line-height: 1;
  }
  /* the verse number: a larger target than its glyph */
  .mushaf :global(button.n)::before {
    content: '';
    position: absolute;
    inset: -10px -4px;
  }
  @media (hover: hover) {
    .mushaf :global(button.n:hover) {
      background: var(--wash);
    }
  }
  /* the chosen verse, and the one you come back from (shaded 1.2 s, then it fades) */
  .mushaf :global(.on) {
    background: var(--wash);
    /* a little past each glyph, so the chosen verse reads as one band rather than separate words */
    box-shadow: 0 0 0 0.14em var(--wash);
  }
  .mushaf :global(.shade) {
    animation: v-shade 1800ms linear forwards;
  }
  @keyframes v-shade {
    0%,
    66% {
      background-color: var(--wash);
    }
    100% {
      background-color: transparent;
    }
  }
  .mushaf :global(.banner) {
    justify-content: center;
    margin-inline: 4%;
    block-size: 1.45em;
    align-self: center;
    border: 1px solid color-mix(in srgb, var(--line-strong) 70%, transparent);
    border-radius: 0.7em;
    background: color-mix(in srgb, var(--line-strong) 8%, transparent);
    box-shadow:
      inset 0 0 0 0.12em var(--paper),
      inset 0 0 0 calc(0.12em + 1px) color-mix(in srgb, var(--line-strong) 45%, transparent);
    cursor: default;
  }
  .mushaf :global(.banner-name) {
    font-family: var(--ui);
    font-size: 0.62em;
    font-weight: 600;
    color: var(--ink);
  }
  .mushaf :global(.basmala) {
    justify-content: center;
    gap: 0.25em;
    cursor: default;
  }
  .placeholder {
    border-radius: 12px;
    background: var(--wash);
    opacity: 0.5;
  }
  .no {
    margin-block-start: 4px;
    text-align: center;
    font-size: 0.8125rem;
    color: var(--ink-2);
  }
  .pager {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 12px 16px;
    margin-block-start: 10px;
  }
  .page-intro {
    margin-block-end: 4px;
    text-align: center;
  }
  .intro-link {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    padding-inline: 12px;
    border-radius: var(--r-s);
    font-size: calc(0.9375rem * var(--r));
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 6px;
  }
  @media (hover: hover) {
    .intro-link:hover {
      background: var(--wash);
    }
  }
  .spread-choice {
    margin-block-start: 6px;
    text-align: center;
  }
  /* one page on a wide screen: as wide as a page reads well, taller than the screen (it scrolls, as on a phone) */
  .big .sheet {
    inline-size: min(100%, 40rem);
  }
  .pager .label {
    font-size: 0.875rem;
    color: var(--ink-2);
    text-align: center;
  }
  .error {
    padding: 4rem 1rem;
    text-align: center;
    color: var(--ink-2);
  }

  /* the chosen verse's bar: in the first ink, over the foot of the screen (and over the player while it plays) */
  .pv-bar {
    position: fixed;
    z-index: 12;
    inset-inline: 12px;
    inset-block-end: calc(12px + var(--player) + var(--safe-bottom));
    display: flex;
    align-items: center;
    gap: 2px;
    max-inline-size: 440px;
    min-block-size: 52px;
    margin-inline: auto;
    padding: 4px 16px 4px 4px;
    border-radius: var(--r-m);
    background: var(--ink);
    color: var(--paper);
    box-shadow: 0 10px 30px rgb(0 0 0 / 0.18);
  }
  .pv-bar .grow {
    flex: 1;
    min-inline-size: 0;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .pv-act {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: 4px;
    min-block-size: 44px;
    padding-inline: 10px;
    border: 0;
    border-radius: var(--r-s);
    background: none;
    color: inherit;
    font-size: 0.9375rem;
    font-weight: 700;
    text-decoration: none;
  }
  .pv-act :global(svg) {
    inline-size: 18px;
    block-size: 18px;
  }
  a.pv-act span {
    text-decoration: underline 1px;
    text-underline-offset: 5px;
  }
  @media (hover: hover) {
    .pv-act:hover {
      background: color-mix(in oklch, var(--paper) 14%, transparent);
    }
  }
  .pv-act:active {
    background: color-mix(in oklch, var(--paper) 20%, transparent);
  }
  :global([data-theme='dark']) .pv-bar {
    box-shadow: inset 0 0 0 1px var(--line-strong);
  }

  /* a desktop: the spread, its two pages joined by a hairline */
  .spread.two {
    max-inline-size: 1160px;
  }
  .spread.two .sheet {
    inline-size: min(50%, calc((100dvh - var(--bar) - 11rem - var(--player)) * 0.62), 36rem);
    padding: 12px 20px 6px;
  }
  .spread.two .sheet + .sheet {
    box-shadow: inset -1px 0 0 var(--line);
  }
  @media (forced-colors: active) {
    .mushaf :global(.on) {
      outline: 2px solid Highlight;
    }
    .pv-bar {
      border: 1px solid CanvasText;
    }
  }
</style>
