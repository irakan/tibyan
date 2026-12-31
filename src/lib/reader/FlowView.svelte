<script lang="ts">
  // The flowing view: a whole surah as continuous Digital Khatt text (spec «Flowing»). The verses are one
  // HTML string (render.ts), sectioned by mushaf page with content-visibility so only what is on screen is laid out.
  // Each verse is a link to its explanation (design A): nothing is drawn on the text, and a tap anywhere on a verse
  // opens it. Hard words are explained on the verse page, which the one-time hint says.
  import { goto } from '$app/navigation';
  import { onMount, tick, type Snippet } from 'svelte';
  import { releasedSurahs } from '../config.ts';
  import { refreshHighlights } from '../highlight.ts';
  import { contentReady, quranFont } from '../ready.ts';
  import { loadSurah } from '../quran/data.ts';
  import { dkWords, flowPageHtml, flowPages, flowShell, type FlowPage } from '../quran/render.ts';
  import { surahInfo } from '../quran/surahs.ts';
  import type { Surah, Verse } from '../quran/types.ts';
  import { ar, versesCount } from '../text/arabic.ts';
  import Icon from '../components/Icon.svelte';
  import { settled } from '../settled.svelte.ts';

  let {
    s,
    onverse,
    ontop,
    onready,
    hint,
  }: {
    s: number;
    onverse: (s: number, a: number) => void;
    ontop: (a: number) => void;
    onready: () => void;
    /** the one-time hint, under the surah's head */
    hint?: Snippet;
  } = $props();

  let root: HTMLElement;
  const info = $derived(surahInfo(s));

  /** The surah's data, and the font or its stand-in (quranFont). */
  async function load(n: number): Promise<{ surah: Surah; basmala: Verse | null; pages: FlowPage[] }> {
    const [surah, fatiha] = await Promise.all([loadSurah(n), surahInfo(n).basmala && n !== 1 ? loadSurah(1) : null]);
    await quranFont();
    const width = Math.min(root?.clientWidth || innerWidth, 720);
    // the reader's Quran size (app.css --quran-size: 1.5625rem × --q, 1.8125rem from 700 px)
    const html = getComputedStyle(document.documentElement);
    const size = parseFloat(html.fontSize) * (innerWidth >= 700 ? 1.8125 : 1.5625) * Number(html.getPropertyValue('--q') || 1);
    // calibrated on Digital Khatt: about 0.36 em per character, lines 2.4 em apart
    const estimate = (chars: number) => Math.ceil((chars * 0.36 * size) / width) * 2.4 * size + 48;
    return { surah, basmala: fatiha?.verses[0] ?? null, pages: flowPages(surah, { estimate }) };
  }
  let attempt = $state(0);
  const job = $derived((void attempt, load(s)));
  const got = settled(() => job);
  /** the error message's code, fetched only when it is needed: no screen pays for it up front */
  const errorCode = settled(() => (got.current.failed ? import('../components/LoadError.svelte') : null));

  // Page sections are filled when needed (the first screen, a verse brought into view, a scroll nearby) and
  // otherwise when the browser is idle: al-Baqara's 6,000 words are never parsed in one go.
  let pages: FlowPage[] = [];
  let sections: HTMLElement[] = [];
  const filled = new Set<number>();
  let idle = 0;

  function fill(i: number): void {
    const el = sections[i];
    if (!el || filled.has(i)) return;
    filled.add(i);
    el.innerHTML = flowPageHtml(pages[i]!, s > releasedSurahs ? '، لم يُعدّ الشرح بعد' : '، اعرض الشرح');
    el.style.minBlockSize = '';
  }
  function fillAround(i: number): void {
    fill(i);
    fill(i + 1);
    fill(i - 1);
  }
  function fillWhenIdle(): void {
    if (filled.size >= pages.length || idle) return;
    const run = (deadline?: IdleDeadline) => {
      idle = 0;
      const until = performance.now() + 8;
      for (let i = 0; i < pages.length; i++) {
        if (filled.has(i)) continue;
        if (deadline ? deadline.timeRemaining() < 4 : performance.now() > until) break;
        fill(i);
      }
      refreshHighlights();
      fillWhenIdle();
    };
    idle = 'requestIdleCallback' in window ? requestIdleCallback(run) : (setTimeout(run, 50) as unknown as number);
  }
  const pageIndex = (a: number) =>
    Math.max(
      0,
      pages.findIndex((x) => x.verses.some((v) => v.a === a)),
    );
  /** Takes hold of the sections once they are in the document. */
  function prepare(list: FlowPage[]): void {
    if (pages === list) return;
    pages = list;
    sections = [...root.querySelectorAll<HTMLElement>('.pg')];
    fillAround(0);
    fillWhenIdle();
  }

  $effect(() => {
    let live = true;
    job.then(
      async (j) => {
        await tick();
        if (!live) return;
        prepare(j.pages);
        refreshHighlights();
        onready();
        contentReady();
      },
      () => {},
    );
    return () => {
      live = false;
      if (idle) ('cancelIdleCallback' in window ? cancelIdleCallback : clearTimeout)(idle);
    };
  });

  /** Brings verse a into view: to the top when jumping, only if off screen when following the recitation. */
  export async function bring(a: number, mode: 'jump' | 'follow' = 'jump'): Promise<void> {
    const j = await job;
    await tick();
    prepare(j.pages);
    if (a <= 1 && mode === 'jump') return void window.scrollTo({ top: 0 });
    fillAround(pageIndex(a));
    refreshHighlights();
    const el = document.getElementById(`f${s}:${a}:1`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (mode === 'follow' && r.top > 80 && r.bottom < innerHeight - 140) return;
    el.scrollIntoView({ block: mode === 'follow' ? 'center' : 'start', behavior: mode === 'follow' && !reduced() ? 'smooth' : 'auto' });
  }
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** A verse tapped (or Enter on it): its explanation, over the reader. A new tab or window is left to the browser. */
  function click(e: MouseEvent) {
    const el = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.v');
    if (!el?.dataset.v || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    const [vs, va] = el.dataset.v.split(':').map(Number) as [number, number];
    onverse(vs, va);
  }

  // The verse at the top of the screen, for the saved reading position: one hit test per scroll frame.
  let frame = 0;
  function scrolled() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (root.offsetParent === null) return; // hidden: the page view is showing
      const x = root.getBoundingClientRect().left + root.clientWidth / 2;
      const at = document.elementFromPoint(x, 96);
      const section = at?.closest<HTMLElement>('.pg');
      if (section && !section.firstChild) {
        fillAround(sections.indexOf(section));
        refreshHighlights();
      }
      const hit = at?.closest<HTMLElement>('.v');
      if (hit?.dataset.v) ontop(Number(hit.dataset.v.split(':')[1]));
    });
  }

  onMount(() => {
    addEventListener('scroll', scrolled, { passive: true });
    return () => removeEventListener('scroll', scrolled);
  });
</script>

<div class="flow-root" bind:this={root}>
  {#if got.current.done}
    {const { pages: list, basmala } = $derived(got.current.value)}
    <header class="surah-head">
      <h1>سورة {info.name}</h1>
      <p class="surah-meta">{info.type}<span class="sep">{' · '}</span>{versesCount(info.verses)}</p>
      <a class="intro-link" href="/{s}/intro" onclick={(e) => (e.preventDefault(), goto(`/${s}/intro`, { reset: false, state: { fromReader: true } }))}>
        عن السورة
      </a>
    </header>
    {@render hint?.()}
    {#if basmala}<p class="basmala" lang="ar">{dkWords(basmala)}</p>{/if}
    <!-- each verse is a link: the handler only keeps the explanation over the reader (Back returns here). The router
         does not preload them at the touch: that work sat between the tap and its answer (the explanation's code is
         fetched while idle anyway) -->
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class={['text', { fatiha: s === 1 }]} onclick={click} data-sveltekit-preload-data="off">
      {@html flowShell(list)}
    </div>
    <footer class="surah-end">
      {#if s < 114}
        <a class="btn" href="/{s + 1}">السورة التالية: {surahInfo(s + 1).name}<Icon name="forward" /></a>
      {/if}
      <p class="eyebrow">نهاية سورة {info.name}</p>
    </footer>
  {:else if got.current.failed}
    {#if errorCode.current.done}
      {const LoadError = $derived(errorCode.current.value.default)}
      <LoadError
        err={got.current.error}
        offline="هذه السورة غير محفوظة على الجهاز، وتحتاج إلى اتصال."
        failed="تعذّرت قراءة بيانات السورة."
        onretry={() => attempt++}
      />
    {/if}
  {:else}
    <div class="loading" aria-busy="true" aria-label="جارٍ تحميل السورة">
      {#each [92, 100, 96, 100, 70] as w, i (i)}<div class="bar" style="inline-size: {w}%"></div>{/each}
    </div>
  {/if}
</div>

<style>
  .flow-root {
    container-type: inline-size;
    max-inline-size: 46rem;
    margin-inline: auto;
    padding-inline: clamp(1rem, 5vw, 2.5rem);
    /* room for the player bar (3.5rem) always: the flowing text never changes when a recitation starts, so
       starting one restyles none of its words */
    padding-block-end: calc(9.5rem + var(--safe-bottom));
  }
  .loading {
    padding-block: 3rem;
    display: grid;
    gap: 1.6rem;
  }
  .bar {
    block-size: 1.2rem;
    border-radius: 6px;
    background: var(--wash);
  }
  .surah-head {
    text-align: center;
    padding-block: 0.5rem 0.75rem;
  }
  .surah-head h1 {
    font-size: calc(1.5rem * var(--r));
    font-weight: 700;
    line-height: 1.5;
  }
  .surah-meta {
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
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
  .basmala {
    margin-block: 0.5rem 0.25rem;
    text-align: center;
    font-family: var(--quran);
    font-size: var(--quran-size);
    line-height: 2.4;
    word-spacing: var(--q-space);
  }
  .text {
    font-family: var(--quran);
    font-size: var(--quran-size);
    line-height: 2.4;
    text-align: start;
    color: var(--ink);
  }
  /* al-Fatiha, seven verses: centred, its lines balanced, as the mushaf sets it */
  .text.fatiha {
    text-align: center;
    text-wrap: balance;
  }
  .text :global(.pg) {
    content-visibility: auto;
    position: relative;
    padding-block-end: 1.25rem;
  }
  .text :global(.flow) {
    margin: 0;
    word-spacing: var(--q-space);
    text-wrap: pretty;
  }
  /* a verse: the whole of it is the target, washed when pressed; nothing marks it otherwise */
  .text :global(a.v) {
    color: inherit;
    text-decoration: none;
    border-radius: var(--r-s);
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
    transition: background-color 120ms linear;
    scroll-margin-block-start: 5rem;
  }
  @media (hover: hover) {
    .text :global(a.v:hover) {
      background: var(--wash);
    }
  }
  /* the tap is acknowledged in the next frame, before the explanation is drawn */
  .text :global(a.v:active) {
    background: var(--wash);
  }
  /* the verse you come back from: shaded 1.2 s, then it fades (spec §7) */
  .text :global(a.v.shade) {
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
  .text :global(.n) {
    color: var(--ink-2);
  }
  .text :global(.pg-no) {
    display: block;
    margin-block-start: 0.25rem;
    text-align: center;
    font-family: var(--ui);
    font-size: 0.75rem;
    line-height: 1;
    color: var(--ink-2);
  }
  .text :global(.pg-no)::before,
  .text :global(.pg-no)::after {
    content: ' — ';
    color: var(--line);
  }
  .surah-end {
    display: grid;
    justify-items: center;
    gap: 0.75rem;
    padding-block: 2rem;
  }
</style>
