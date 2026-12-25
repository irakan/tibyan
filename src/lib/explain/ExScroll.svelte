<script lang="ts">
  // What follows the reader's scroll on a verse page (spec §5, §7), loaded after the first frame:
  // - the 2 px reading-progress line under the bar;
  // - the bottom bar hides on the way down, and comes back on the way up, near the top and at the end;
  // - the open question whose answer runs past the screen sticks under the bar, on one line, with «أغلق»;
  // - the contents mark the question being read;
  // - the reader's place in the verse (the question nearest the top, the questions open) is kept.
  import { onMount } from 'svelte';
  import { keepAt, setOpen } from './fold.ts';
  import Rich from './Rich.svelte';
  import { useExplain } from './state.svelte.ts';

  const ex = useExplain();
  let stuck = $state<{ id: string; q: string } | null>(null);
  /** from 820 px, the stuck question covers the explanation's column only (the verse and the contents stay) */
  let box = $state<{ left: number; width: number } | null>(null);

  onMount(() => {
    const panel = document.querySelector<HTMLElement>('.panel');
    if (!panel) return;
    const root = panel.querySelector<HTMLElement>('.ex')!;
    const bar = root.querySelector<HTMLElement>('.bar')!;
    let lastY = panel.scrollTop;
    let ticking = false;
    let timer = 0;

    function update() {
      ticking = false;
      const y = panel!.scrollTop;
      const max = panel!.scrollHeight - panel!.clientHeight;
      root.querySelector<HTMLElement>('.rprog > i')?.style.setProperty('--rp', String(Math.min(1, Math.max(0, y / Math.max(1, max))).toFixed(3)));
      const bb = root.querySelector('.bbar');
      if (bb) {
        if (y >= max - 80 || y < 80 || y < lastY - 4) bb.classList.remove('hide');
        else if (y > lastY + 6) bb.classList.add('hide');
      }
      lastY = y;
      // the question being read: the last one whose top has passed under the bar
      const under = bar.getBoundingClientRect().bottom;
      let cur: HTMLDetailsElement | null = null;
      for (const pt of root.querySelectorAll<HTMLDetailsElement>('details.pt')) {
        const r = pt.getBoundingClientRect();
        if (r.top <= under + 4) cur = pt;
        else break;
      }
      ex.at = cur?.id ?? null;
      const summary = cur?.querySelector('summary');
      const show = cur?.open && summary && summary.getBoundingClientRect().bottom < under && cur.getBoundingClientRect().bottom > under + 120;
      if (show && stuck?.id !== cur!.id) stuck = { id: cur!.id, q: questionText(cur!.id) };
      else if (!show && stuck) stuck = null;
      if (show) {
        const r = root.querySelector('.ex-main')!.getBoundingClientRect();
        box = innerWidth >= 820 ? { left: r.left, width: r.width } : null;
      }
      clearTimeout(timer);
      timer = window.setTimeout(() => keepAt(ex, ex.at), 400);
    }
    const onscroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    panel.addEventListener('scroll', onscroll, { passive: true });
    update();
    return () => {
      panel.removeEventListener('scroll', onscroll);
      clearTimeout(timer);
    };
  });

  /** a question's text, from the content (its id: `p3`, `l0`, `e1`) */
  function questionText(id: string): string {
    const c = ex.content;
    const list = id[0] === 'p' ? c?.points : id[0] === 'l' ? c?.lessons : c?.eloquence;
    return list?.[Number(id.slice(1))]?.q ?? '';
  }

  /** «أغلق»: the question closes, and the page goes back to it, not further down */
  function fold() {
    if (!stuck) return;
    const el = document.getElementById(stuck.id);
    setOpen(ex, [stuck.id], false);
    stuck = null;
    requestAnimationFrame(() => {
      el?.scrollIntoView({ block: 'start' });
      el?.querySelector('summary')?.focus({ preventScroll: true });
    });
  }
</script>

<div class="stick-host" aria-hidden={!stuck}>
  <div class={['stick', { on: !!stuck, col: !!box }]} style:left={box ? `${box.left}px` : undefined} style:width={box ? `${box.width}px` : undefined}>
    {#if stuck}<span class="sq"><Rich text={stuck.q} plain /></span>{/if}
    <button type="button" class="fold" tabindex={stuck ? 0 : -1} onclick={fold}>أغلق</button>
  </div>
</div>

<style>
  /* the stuck question sits over the explanation's column, under the bar */
  .stick-host {
    position: fixed;
    inset-inline: 0;
    inset-block-start: var(--bar);
    z-index: 9;
    pointer-events: none;
  }
  .stick {
    display: flex;
    align-items: center;
    gap: 8px;
    min-block-size: 44px;
    padding-inline: 20px 8px;
    background: var(--paper);
    box-shadow: 0 1px 0 var(--line);
    visibility: hidden;
    pointer-events: auto;
  }
  .stick.col {
    position: absolute;
    inset-block-start: 0;
    padding-inline: 0;
  }
  .stick.on {
    visibility: visible;
  }
  .sq {
    flex: 1;
    min-inline-size: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: calc(0.9375rem * var(--r));
    font-weight: 600;
  }
  .sq :global(.dk) {
    font-size: 1em;
  }
  .fold {
    min-block-size: 44px;
    padding-inline: 12px;
    color: var(--ink);
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 5px;
  }
</style>
