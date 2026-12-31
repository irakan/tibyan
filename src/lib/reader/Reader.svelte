<script lang="ts">
  // The reader (spec §7, design A): the bar (home, the place, which opens «انتقل إلى», search, listen), the switch
  // between the two views, the flowing text or the mushaf page, and the recitation bar. It stays mounted while an
  // explanation opens over it, so Back returns to exactly the same spot, and the verse you come back from is shaded
  // for a moment. Hard words are explained on the verse page (D68: nothing is drawn on the Quran text): a one-time
  // hint says so. From 1100 px the surah's progress and its introduction's questions sit beside the text.
  import { page as route } from '$app/state';
  import { onMount, untrack } from 'svelte';
  import { player } from '../audio/player.svelte.ts';
  import AppBar from '../components/AppBar.svelte';
  import Icon from '../components/Icon.svelte';
  import Sheet from '../components/Sheet.svelte';
  import { loadMeta, loadSurah } from '../quran/data.ts';
  import { parseKey, surahInfo } from '../quran/surahs.ts';
  import type { Meta } from '../quran/types.ts';
  import { releasedSurahs } from '../config.ts';
  import { settings } from '../settings.svelte.ts';
  import { ar } from '../text/arabic.ts';
  import { readExplained, readPosition, savePosition } from '../user/position.ts';
  import FlowView from './FlowView.svelte';
  import { moveExplanation, moveReader, openExplanation } from './nav.ts';
  import { afterContent, afterPaint } from '../ready.ts';
  import { settled } from '../settled.svelte.ts';

  // Kept off the first load (JS budget), fetched when the browser is idle and drawn on first use.
  const later = {
    page: () => import('./PageView.svelte'),
    player: () => import('./PlayerBar.svelte'),
    nav: () => import('./NavSheet.svelte'),
    side: () => import('./ReaderSide.svelte'),
  };

  let { s, a, panelOpen, wide }: { s: number; a: number | null; panelOpen: boolean; wide: boolean } = $props();

  let flow = $state<FlowView | undefined>();
  let pageNo = $state(1);
  /** the verse at the top of the screen (flowing) or the first verse of the page (page view) */
  let topA = $state(1);
  let navOpen = $state(false);
  // each lazy part's code, asked for when its part is first shown (settled.svelte.ts)
  const pageCode = settled(() => (settings.view === 'page' ? later.page() : null));
  const sideCode = settled(() => (wide && settings.view === 'flow' ? later.side() : null));
  const playerCode = settled(() => (player.active ? later.player() : null));
  const navCode = settled(() => (navOpen ? later.nav() : null));
  let meta = $state<Meta | null>(null);
  // The flowing view stays mounted, hidden, in page view, so switching back is instant (re-rendering a long
  // surah is the slowest thing the reader can do); a page turn into another surah drops it instead of
  // rendering a surah nobody sees.
  let flowS = $state(untrack(() => (settings.view === 'flow' ? s : 0)));
  $effect.pre(() => {
    if (settings.view === 'flow') flowS = s;
  });

  // The one-time hint (UX 15, 16): until a first explanation is opened from the reader. It speaks of the explanation and
  // the hard words, so it shows only in a surah that has them.
  const HINT = 'tibyan:hint-reader';
  let hint = $state(false);
  const hintHere = $derived(hint && s <= releasedSurahs);
  function hintSeen() {
    if (!hintHere) return;
    hint = false;
    try {
      localStorage.setItem(HINT, '1');
    } catch {
      // storage blocked: the hint simply shows again next time
    }
  }
  /** A verse chosen in either view: its explanation, over the reader. The hint goes once the explanation is up:
   *  taken out at the tap, it would move the whole text under the finger and delay the tap's answer. */
  function openVerse(vs: number, va: number) {
    void openExplanation(vs, va).then(hintSeen);
  }

  const info = $derived(surahInfo(s));
  const juz = $derived(meta ? meta.juz.toReversed().find((j) => j.page <= (settings.view === 'page' ? pageNo : pageOf(s, topA)))?.n : undefined);
  let pages = new Map<string, number>();
  function pageOf(vs: number, va: number): number {
    return pages.get(`${vs}:${va}`) ?? info.pages[0];
  }

  // The verse you come back from is shaded 1.2 s, then fades (spec §7), once the reader shows it.
  let shadeKey = '';
  function applyShade() {
    const k = shadeKey;
    shadeKey = '';
    if (!k) return;
    requestAnimationFrame(() => {
      // k is two checked numbers (readExplained), never text from storage
      const els = document.querySelectorAll(`.reader a.v[data-v="${k}"], .reader .mushaf [data-w^="${k}:"]`);
      for (const el of els) el.classList.add('shade');
      setTimeout(() => els.forEach((el) => el.classList.remove('shade')), 1900);
    });
  }

  /** The verse the URL asks for, else the saved position in this surah, else the start. */
  let last = '';
  let wasOpen = false;
  $effect(() => {
    let target = a ?? untrack(() => (readPosition()?.s === s ? readPosition()!.a : 1));
    // an explanation just closed (Back, the close button, Escape): after reading on through explanations, the
    // reader shows the last verse explained, not the one first opened (red-team U1-1), and its URL names it
    const closed = wasOpen && !panelOpen;
    wasOpen = panelOpen;
    const back = closed ? untrack(readExplained) : null;
    if (back) {
      // back in the reader: the place is the reader's again (home's «تابع القراءة» comes here, not to the explanation)
      savePosition({ s: back.s, a: back.a, view: untrack(() => settings.view) });
      shadeKey = `${back.s}:${back.a}`;
    }
    if (back && (back.s !== s || back.a !== a)) return void moveReader(back.s, back.a);
    const key = `${s}:${target}`;
    if (key === last) return void applyShade();
    last = key;
    untrack(() => void go(s, target, a !== null && panelOpen ? 'follow' : 'jump'));
  });

  async function go(vs: number, va: number, mode: 'jump' | 'follow') {
    const surah = await loadSurah(vs);
    for (const v of surah.verses) pages.set(v.key, v.page);
    topA = va;
    if (settings.view === 'page') pageNo = surah.verses[va - 1]?.page ?? info.pages[0];
    else await flow?.bring(va, mode);
    applyShade();
  }

  // Follow the recitation: scroll or turn to the verse being recited; from 1100 px an open explanation follows too
  // (its controls stay over it there: (reader)/+layout.svelte).
  $effect(() => {
    const v = player.verse;
    if (!v || !settings.follow || player.status !== 'playing') return;
    untrack(() => {
      const t = parseKey(v);
      if (t.s !== s) {
        last = v;
        void moveReader(t.s, t.a);
        return;
      }
      if (settings.view === 'page') {
        const p = pages.get(v);
        if (p && p !== pageNo) pageNo = p;
      } else void flow?.bring(t.a, 'follow');
      if (panelOpen && wide && route.params.a && Number(route.params.a) !== t.a) void moveExplanation(t.s, t.a, route.state);
    });
  });

  // the last verse whose explanation was read is marked in both views (the number's medallion), read again each
  // time an explanation closes; a style rule, since the verse numbers are drawn as HTML (render.ts)
  const explained = $derived(panelOpen ? null : readExplained());

  function ontop(va: number) {
    topA = va;
    savePosition({ s, a: va, view: settings.view });
  }

  function onturn(key: string) {
    const t = parseKey(key);
    topA = t.a;
    last = key;
    savePosition({ s: t.s, a: t.a, view: 'page' });
    void moveReader(t.s, t.a);
  }

  async function setView(view: 'flow' | 'page') {
    if (view === settings.view) return;
    await afterPaint();
    settings.view = view;
    last = '';
    void go(s, topA, 'jump');
  }

  function navTo(key: string) {
    navOpen = false;
    const t = parseKey(key);
    last = '';
    void moveReader(t.s, t.a).then(() => {
      if (t.s === s) void go(t.s, t.a, 'jump');
    });
  }

  onMount(() => {
    try {
      hint = !localStorage.getItem(HINT);
    } catch {
      hint = true;
    }
    void loadMeta().then((m) => (meta = m));
    void player.loadReciters();
    afterContent(() => {
      void later.page();
      void later.player();
      void later.nav();
      if (wide) void later.side();
    });
  });
</script>

{#if explained}
  <!-- numbers only (isVerse-checked), never text: nothing from storage becomes markup -->
  {@html `<style>.reader a.v[data-v="${explained.s}:${explained.a}"] .n,.reader .mushaf button.n[data-w^="${explained.s}:${explained.a}:"]{background:var(--wash);border-radius:var(--r-m)}</style>`}
{/if}
{#snippet place()}
  <!-- the place in the Quran, which opens «انتقل إلى»: by surah, juz', hizb or page -->
  <button type="button" class="where" aria-haspopup="dialog" onclick={() => (navOpen = true)}>
    <span class="surah">{info.name}</span>
    <span class="sub">{juz ? `الجزء ${ar(juz)}` : ''}{settings.view === 'page' ? `، الصفحة ${ar(pageNo)}` : ''}</span>
    <Icon name="down" />
  </button>
{/snippet}
{#snippet tools()}
  <a class="tool" href="/search"><Icon name="search" /><span class="tool-l">ابحث</span></a>
  {#if !player.active}
    <button type="button" class="tool" onclick={() => player.toggle({ s, a: topA })}><Icon name="play" /><span class="tool-l">استمع</span></button>
  {/if}
{/snippet}
{#snippet hintBox()}
  {#if hintHere}
    <p class="r-hint">
      <Icon name="info" /><span>
        {settings.view === 'page' ? 'اضغط كلمة لتختار آيتها، ثم افتح شرحها.' : 'اضغط الآية لترى شرحها.'} الكلمات الصعبة تُشرح في صفحة الآية.
      </span>
    </p>
  {/if}
{/snippet}

<div class={['reader', { 'has-player': player.active, 'is-pages': settings.view === 'page' }]}>
  <AppBar back={{ href: '/', label: 'الرئيسية' }} middle={place} {tools} />

  <div class="layout">
    <main class="body" id={panelOpen ? undefined : 'main'}>
      <div class="seg view-switch" role="group" aria-label="طريقة العرض">
        <button type="button" aria-pressed={settings.view === 'flow'} onclick={() => void setView('flow')}>آيةً بعد آية</button>
        <button type="button" aria-pressed={settings.view === 'page'} onclick={() => void setView('page')}>صفحات المصحف</button>
      </div>
      {#if flowS === s}
        {#key s}
          <div hidden={settings.view !== 'flow'}>
            <FlowView bind:this={flow} {s} onverse={openVerse} {ontop} onready={() => a && flow?.bring(a)} hint={hintBox} />
          </div>
        {/key}
      {/if}
      {#if settings.view === 'page'}
        <div class="page-hint">{@render hintBox()}</div>
        {#if pageCode.current.done}
          {const PageView = $derived(pageCode.current.value.default)}
          <PageView bind:page={pageNo} {s} {wide} onverse={openVerse} onplay={(vs, va) => player.playFrom(vs, va)} {onturn} />
        {/if}
      {/if}
    </main>
    {#if wide && settings.view === 'flow'}
      {#if sideCode.current.done}{const ReaderSide = $derived(sideCode.current.value.default)}<ReaderSide {s} />{/if}
    {/if}
  </div>

  {#if player.active}
    {#if playerCode.current.done}{const PlayerBar = $derived(playerCode.current.value.default)}<PlayerBar fallback={() => ({ s, a: topA })} />{/if}
  {/if}
</div>

<Sheet bind:open={navOpen} title="انتقل إلى">
  {#if navCode.current.done}{const NavSheet = $derived(navCode.current.value.default)}<NavSheet current={s} ongo={navTo} />{/if}
</Sheet>

<style>
  .reader {
    min-block-size: 100dvh;
  }
  /* the player bar's height: two rows on a phone, one row from about 33rem (PlayerBar wraps its controls) */
  .reader.has-player :global(.uses-player) {
    --player: 6.25rem;
  }
  /* a control that takes focus scrolls clear of the bar, and of the player while it plays (WCAG 2.4.11) */
  .reader :global(:is(a[href], button, input, summary)) {
    scroll-margin-block: calc(var(--bar) + 0.5rem) 0.5rem;
  }
  .reader.has-player :global(:is(a[href], button, input, summary)) {
    scroll-margin-block-end: calc(6.75rem + var(--safe-bottom));
  }
  @media (min-width: 34rem) {
    .reader.has-player :global(.uses-player) {
      --player: 3.5rem;
    }
    .reader.has-player :global(:is(a[href], button, input, summary)) {
      scroll-margin-block-end: calc(4rem + var(--safe-bottom));
    }
  }
  /* the place: the surah, and on a wider screen its juz' and page; it gives way first on a narrow phone */
  .where {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-inline-size: 0;
    min-block-size: 44px;
    padding-inline: 10px 8px;
    border: 0;
    border-radius: var(--r-m);
    background: none;
    color: var(--ink);
  }
  @media (hover: hover) {
    .where:hover {
      background: var(--wash);
    }
  }
  .where:active {
    background: var(--wash);
  }
  .where :global(svg) {
    flex: none;
    inline-size: 18px;
    block-size: 18px;
    color: var(--ink-2);
  }
  .surah {
    flex: none;
    font-weight: 700;
    font-size: 1.0625rem;
  }
  .sub {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--ink-2);
    font-size: 0.8125rem;
  }
  /* a phone: the juz' and page are in «انتقل إلى», on the page numbers and under the mushaf page */
  @media (max-width: 37.5rem) {
    .sub {
      display: none;
    }
  }
  /* the words beside the tools, from 384 px: a 390 px phone keeps them */
  @media (max-width: 23.99rem) {
    .reader :global(.tool .tool-l) {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }

  .view-switch {
    display: flex;
    inline-size: fit-content;
    margin: 8px auto 4px;
  }
  .r-hint {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    margin-block: 4px 14px;
    padding: 10px 14px;
    border-radius: var(--r-m);
    box-shadow: inset 0 0 0 1px var(--line);
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.7;
    color: var(--ink-2);
    text-align: start;
  }
  .r-hint :global(svg) {
    flex: none;
    inline-size: 18px;
    block-size: 18px;
    margin-block-start: 4px;
  }
  .page-hint {
    max-inline-size: 40rem;
    margin-inline: auto;
    padding-inline: clamp(0.5rem, 3vw, 1.5rem);
  }
  .page-hint:empty {
    display: none;
  }

  /* a desktop: the text, and the surah beside it */
  @media (min-width: 1100px) {
    .reader:not(.is-pages) .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 300px;
      gap: 64px;
      max-inline-size: 1180px;
      margin-inline: auto;
      padding-inline: 24px;
      padding-block-start: 8px;
    }
  }
</style>
