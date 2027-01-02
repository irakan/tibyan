<script lang="ts">
  // The app shell: styles, settings applied to <html>, a quiet offline notice, and new versions: once one is out
  // (SvelteKit checks every 30 minutes and when the app comes back to the front), a quiet «تحديث متاح» offers a
  // reload, and the next navigation loads the new version anyway (not during a recitation, which it would cut).
  // (The recitation's audio element belongs to the player module, so it survives navigation.)
  import '../app.css';
  import { afterNavigate, beforeNavigate, goto, onNavigate } from '$app/navigation';
  import { page, updated } from '$app/state';
  import { onMount } from 'svelte';
  import { applySettings, settings } from '#lib/settings.svelte.ts';
  import Icon from '#lib/components/Icon.svelte';

  let { children } = $props();
  let online = $state(true);

  $effect(() => applySettings({ ...settings }));

  // (not when an address is written in place, such as the index's open group: that is no new screen)
  beforeNavigate(({ willUnload, to, type, shallow }) => {
    if (!(shallow && type === 'goto') && updated.current && !willUnload && to?.url && navigator.mediaSession?.playbackState !== 'playing')
      location.href = to.url.href;
  });

  // Every history entry the app opens remembers the screen it was opened from, for the bar's way back (lib/nav/back.ts).
  // A navigation that replaces its entry passes the entry's opener on (`held`), so it is never taken for one. Kept
  // through a reload (`persistState`), when the browser's history still holds the screen before.
  // The names are asked for on the first move (no first load pays for them); a move made meanwhile keeps its own.
  afterNavigate(({ from, to, type, shallow }) => {
    if (shallow || !from || !to || (type !== 'link' && type !== 'goto') || page.state.opener !== undefined) return;
    const here = location.href;
    void import('#lib/nav/names.ts').then(({ openerOf }) => {
      if (location.href !== here || page.state.opener !== undefined) return;
      void goto(here, { state: { ...page.state, opener: openerOf(from.url) }, shallow: true, replace: true, persistState: true });
    });
  });

  // Changing screens crossfades in 200 ms, never slides (spec §9). Not within a screen: the reader following a verse
  // (/2?a=5 to /2?a=6) or a recitation. Not with reduced motion, nor where view transitions are missing.
  onNavigate((nav) => {
    const from = nav.from;
    const to = nav.to;
    if (!document.startViewTransition || nav.willUnload || !from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (from.route.id === to.route.id && from.url.pathname === to.url.pathname) return;
    return new Promise<void>((resolve) => {
      document.startViewTransition(async () => {
        resolve();
        await nav.complete;
      });
    });
  });

  function followSystem() {
    if (settings.theme === 'system') applySettings({ ...settings });
  }

  onMount(() => {
    online = navigator.onLine;
    const set = () => (online = navigator.onLine);
    addEventListener('online', set);
    addEventListener('offline', set);
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    scheme.addEventListener('change', followSystem);
    return () => {
      removeEventListener('online', set);
      removeEventListener('offline', set);
      scheme.removeEventListener('change', followSystem);
    };
  });
</script>

<a class="skip" href="#main">انتقل إلى المحتوى</a>
{@render children()}
{#if !online}
  <p class="offline" role="status"><Icon name="offline" />دون اتصال: المحفوظ على الجهاز متاح</p>
{/if}
{#if updated.current}
  <p class="update" role="status"><span>تحديث متاح</span><button type="button" onclick={() => location.reload()}>حدِّث الآن</button></p>
{/if}

<style>
  .skip {
    position: absolute;
    inset-inline-start: 8px;
    inset-block-start: -5rem;
    z-index: 100;
    padding: 10px 14px;
    border-radius: var(--r-m);
    background: var(--ink);
    color: var(--paper);
    font-weight: 600;
    text-decoration: none;
  }
  .skip:focus {
    inset-block-start: 8px;
  }
  /* offline: a quiet note at the foot, in ink on the wash, never in the way */
  .offline {
    position: fixed;
    inset-block-end: calc(12px + var(--bbar) + var(--safe-bottom));
    inset-inline-start: 12px;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 6px;
    min-block-size: 36px;
    padding-inline: 10px 12px;
    border-radius: var(--r-m);
    background: var(--paper-up);
    box-shadow: inset 0 0 0 1px var(--line-strong);
    color: var(--ink);
    font-size: 0.875rem;
    font-weight: 500;
    pointer-events: none;
  }
  /* a new version: a toast at the top, in ink */
  .update {
    position: fixed;
    inset-block-start: calc(8px + env(safe-area-inset-top, 0px));
    inset-inline: 16px;
    z-index: 40;
    max-inline-size: 420px;
    margin-inline: auto;
    display: flex;
    align-items: center;
    gap: 12px;
    min-block-size: 52px;
    padding-block: 4px;
    padding-inline: 16px 6px;
    border-radius: var(--r-m);
    background: var(--ink);
    color: var(--paper);
    font-size: 0.9375rem;
    font-weight: 500;
    box-shadow: var(--shadow);
  }
  .update span {
    flex: 1;
  }
  .update button {
    min-block-size: 44px;
    padding-inline: 12px;
    border: 0;
    border-radius: var(--r-m);
    background: none;
    color: var(--paper);
    font-weight: 700;
    text-decoration: underline 1px;
    text-underline-offset: 5px;
  }
  .offline :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    color: var(--ink-2);
  }
  @media (forced-colors: active) {
    .offline,
    .update {
      border: 1px solid CanvasText;
    }
  }
</style>
