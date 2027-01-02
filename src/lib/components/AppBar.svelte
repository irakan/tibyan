<script lang="ts">
  // The top bar of every screen but the verse page (which draws its own inside its panel): the way back, or on home
  // the wordmark (`start`: home passes it, so no other screen loads it); the screen's name; and its tools, each an
  // icon with its word (spec §8, D75). A hairline appears under it once the page scrolls.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import { wayBack, type Way } from '../nav/back.ts';

  type Back = Way;
  /** middle: in place of the title, a control of the screen's own (the reader's place, which opens «انتقل إلى») */
  let { back, start, title, middle, tools }: { back?: Back; start?: Snippet; title?: string; middle?: Snippet; tools?: Snippet } = $props();
  /** `back` is the screen's parent; the way shown is Back to the screen it was opened from, when there is one */
  const way = $derived(back && wayBack(back));
</script>

<header class="bar">
  <div class="bar-in">
    {#if way}
      <a class="back" href={way.href} aria-label={way.aria} onclick={way.onclick}><Icon name="backward" /><span>{way.label}</span></a>
    {:else if start}
      {@render start()}
    {/if}
    <!-- a title the way back already says is left out: «‹ الفهرس  الفهرس» would say it twice -->
    {#if middle}{@render middle()}{:else if title && title !== way?.label}<p class="bar-title">{title}</p>{/if}
    {#if tools}<div class="bar-end">{@render tools()}</div>{/if}
  </div>
</header>

<style>
  .bar {
    position: sticky;
    inset-block-start: 0;
    z-index: 10;
    background: var(--paper);
  }
  @supports (animation-timeline: scroll()) {
    .bar {
      animation: bar-line linear both;
      animation-timeline: scroll(nearest);
      animation-range: 0 32px;
    }
    @keyframes bar-line {
      from {
        box-shadow: 0 1px 0 transparent;
      }
      to {
        box-shadow: 0 1px 0 var(--line);
      }
    }
  }
  @supports not (animation-timeline: scroll()) {
    .bar {
      box-shadow: 0 1px 0 var(--line);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bar {
      animation: none;
      box-shadow: 0 1px 0 var(--line);
    }
  }
  .bar-in {
    display: flex;
    align-items: center;
    gap: 8px;
    block-size: var(--bar);
    padding-inline: 8px;
    max-inline-size: 1400px;
    margin-inline: auto;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-inline-size: 0;
    min-block-size: 44px;
    padding-inline: 6px 12px;
    border-radius: var(--r-m);
    color: var(--ink);
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }
  .back :global(svg) {
    flex: none;
    inline-size: 22px;
    block-size: 22px;
  }
  .back span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  @media (hover: hover) {
    .back:hover {
      background: var(--wash);
    }
  }
  .back:active {
    background: var(--wash);
  }
  .bar-title {
    min-inline-size: 0;
    font-weight: 600;
    color: var(--ink-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bar-end {
    display: flex;
    flex: none;
    align-items: center;
    margin-inline-start: auto;
  }
  @media (min-width: 1100px) {
    .bar-in {
      padding-inline: 20px;
    }
  }
  /* a phone zoomed in (its 412 px at 200 % are 206 px): the tools move to a second row */
  @media (max-width: 19rem) {
    .bar-in {
      flex-wrap: wrap;
      align-content: center;
      row-gap: 0;
      block-size: auto;
      min-block-size: var(--bar);
    }
    .bar-end {
      flex-basis: 100%;
      justify-content: flex-end;
    }
  }
  @media (forced-colors: active) {
    .bar {
      border-block-end: 1px solid CanvasText;
    }
  }
</style>
