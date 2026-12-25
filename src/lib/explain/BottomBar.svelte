<script lang="ts">
  // The bottom bar on a verse page, phones and tablets (spec §7): the two things done on every verse, in thumb reach.
  // [‹ السابقة] [● فهمتُها] [التالية ›] [الأقسام], each with its word; 56 px and the safe area. It hides as the page
  // scrolls down and comes back on the way up and at the end (ExScroll.svelte); with reduced motion it stays.
  import Icon from '../components/Icon.svelte';
  import { useExplain } from './state.svelte.ts';
  import { toggleDone, user } from './done.svelte.ts';

  type Step = { s: number; a: number } | null;
  let { available, prev, next, ongo }: { available: boolean; prev: Step; next: Step; ongo: (v: { s: number; a: number }) => void } = $props();
  const ex = useExplain();
  const on = $derived(user.done.has(ex.key));
  /** pressed now, not found pressed: only then does the dot fill with its small spring */
  let now = $state(false);

  function step(e: MouseEvent, to: Step) {
    if (!to || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    ongo(to);
  }
</script>

<nav class="bbar" aria-label="الآية">
  <a class="bb" href={prev ? `/${prev.s}/${prev.a}` : undefined} aria-disabled={!prev} onclick={(e) => step(e, prev)}>
    <Icon name="previous" /><span>السابقة</span>
  </a>
  <button type="button" class="bb" aria-pressed={on} disabled={!available} onclick={() => ((now = true), toggleDone(ex))}>
    <i class={['u-dot', { now }]} aria-hidden="true"></i><span>فهمتُها</span>
  </button>
  <a class="bb" href={next ? `/${next.s}/${next.a}` : undefined} aria-disabled={!next} onclick={(e) => step(e, next)}>
    <Icon name="next" /><span>التالية</span>
  </a>
  <button type="button" class="bb" aria-haspopup="dialog" disabled={!available} onclick={(e) => ex.show({ kind: 'sections' }, e.currentTarget)}>
    <Icon name="sections" /><span>الأقسام</span>
  </button>
</nav>

<style>
  .bbar {
    position: fixed;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: 12;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    block-size: calc(56px + var(--safe-bottom));
    padding-block-end: var(--safe-bottom);
    background: var(--paper);
    box-shadow: 0 -1px 0 var(--line);
    transition: translate 240ms var(--ease-spatial);
  }
  .bbar:global(.hide) {
    translate: 0 100%;
  }
  @media (prefers-reduced-motion: reduce) {
    .bbar:global(.hide) {
      translate: 0 0;
    }
  }
  .bb {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    min-block-size: 56px;
    color: var(--ink-2);
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.3;
    text-decoration: none;
  }
  .bb :global(svg) {
    inline-size: 22px;
    block-size: 22px;
  }
  .bb[aria-pressed='true'] {
    color: var(--ink);
  }
  .u-dot {
    inline-size: 18px;
    block-size: 18px;
    margin-block: 2px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px currentColor;
  }
  .bb[aria-pressed='true'] .u-dot {
    background: var(--ink);
    box-shadow: none;
  }
  .bb[aria-pressed='true'] .u-dot.now {
    animation: dot-in 320ms var(--ease-lively);
  }
  @keyframes dot-in {
    from {
      scale: 0.4;
    }
  }
  .bb[aria-disabled='true'],
  .bb:disabled {
    opacity: 0.4;
    pointer-events: none;
  }
  @media (hover: hover) {
    .bb:hover {
      background: var(--wash);
      color: var(--ink);
    }
  }
  .bb:active {
    background: var(--wash);
  }
  @media (min-width: 1100px) {
    .bbar {
      display: none;
    }
  }
  @media (forced-colors: active) {
    .bbar {
      border-block-start: 1px solid CanvasText;
    }
    .u-dot {
      border: 2px solid CanvasText;
    }
  }
</style>
