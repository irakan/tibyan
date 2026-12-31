<script lang="ts">
  // The reader stays mounted under every reader URL: /2, /2?a=255, the explanation /2/255 and /2/intro.
  // The explanation is a page over the reader at every width (design A: on a desktop it lays out the verse, the
  // explanation and its contents side by side). From 1100 px a recitation's controls stay over it, and the
  // explanation follows the recited verse (Reader.svelte).
  import { page } from '$app/state';
  import { onMount, untrack } from 'svelte';
  import { afterContent, quranFontSwap } from '#lib/ready.ts';
  import { settled } from '#lib/settled.svelte.ts';

  let { children } = $props();
  const s = $derived(Number(page.params.s));
  const a = $derived(Number(page.params.a ?? page.url.searchParams.get('a') ?? 0) || null);
  const panelOpen = $derived(page.route.id !== '/(reader)/[s=surah]');
  const WIDE = '(min-width: 1100px)';
  let wide = $state(typeof matchMedia !== 'undefined' && matchMedia(WIDE).matches);

  // A deep link to an explanation covers the reader: the reader's code and text load only once the explanation
  // is up (when idle), so they never compete with it.
  let reader = $state<Promise<typeof import('#lib/reader/Reader.svelte')> | null>(null);
  const loadReader = () => (reader ??= import('#lib/reader/Reader.svelte'));
  const readerCode = settled(() => reader);
  if (untrack(() => !panelOpen)) loadReader();
  $effect(() => {
    if (!panelOpen) loadReader();
  });

  // Each navigation changes the screen anyway: Digital Khatt replaces its stand-in then, if it came late (ready.ts).
  $effect(() => {
    void page.url.href;
    untrack(quranFontSwap);
  });

  onMount(() => {
    afterContent(loadReader);
    const mq = matchMedia(WIDE);
    const set = () => (wide = mq.matches);
    mq.addEventListener('change', set);
    return () => mq.removeEventListener('change', set);
  });
</script>

<div class={['shell', { 'with-panel': panelOpen }]}>
  <!-- the open explanation covers the reader: hidden, so out of reach for keys and screen readers too (a
       recitation's controls excepted, from 1100 px) -->
  <div class="main-col">
    {#if readerCode.current.done}
      {const Reader = $derived(readerCode.current.value.default)}<Reader {s} {a} {panelOpen} {wide} />
    {/if}
  </div>
  {#if panelOpen}
    <div class="panel" role="region" aria-label="الشرح" id="main">{@render children()}</div>
  {:else}
    <!-- the surah route draws nothing itself (the reader is above), but its <title> must mount -->
    {@render children()}
  {/if}
</div>

<style>
  .panel {
    position: fixed;
    inset: 0;
    z-index: 20;
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--paper);
    /* focus and jumps land clear of the bar, and of the bottom bar on a verse page */
    scroll-padding-block: calc(var(--bar) + 12px) 12px;
  }
  .panel:has(:global(.has-bbar)) {
    scroll-padding-block-end: calc(56px + var(--safe-bottom) + 12px);
  }
  :global(html:has(.panel)) {
    overflow: hidden;
  }
  /* covered by the explanation: not painted (and not a paint candidate), but laid out, so its place is kept */
  .with-panel .main-col {
    visibility: hidden;
  }
  /* from 1100 px a recitation's controls stay over the explanation, which leaves them room */
  @media (min-width: 1100px) {
    .with-panel .main-col :global(.player) {
      visibility: visible;
      z-index: 25;
    }
    .shell:has(:global(.reader.has-player)) .panel {
      --player: 3.5rem;
      padding-block-end: calc(var(--player) + var(--safe-bottom));
      scroll-padding-block-end: calc(var(--player) + var(--safe-bottom) + 12px);
    }
  }
</style>
