<script lang="ts">
  // One AI sentence: a plain span (spec §8: no nested buttons, a short tab order). A tap shades it and the verse
  // words it explains, and opens the books' words it was taken from. Keyboard and screen-reader users reach the
  // same quotes through the answer's «نصوص هذه الإجابة», which lists every sentence with its quotes.
  import type { Sentence } from '../content/schema.ts';
  import Rich from './Rich.svelte';
  import { useExplain } from './state.svelte.ts';

  let { sentence, id }: { sentence: Sentence; id: string } = $props();
  const ex = useExplain();

  function open(e: MouseEvent) {
    // a tap that selects text is a selection, not a request for the sources
    if (getSelection()?.type === 'Range') return;
    if (ex.active !== id) ex.select(id, sentence);
    ex.show({ kind: 'quotes', id, sentence }, e.currentTarget as Element);
    ex.hint = false;
    try {
      localStorage.setItem('tibyan:hint-s', '1');
    } catch {
      // storage blocked: the hint shows again next time
    }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<span class={['s', { on: ex.active === id }]} data-sentence={id} onclick={open}><Rich text={sentence.text} sid={id} /></span>{' '}

<style>
  /* our wording, a step softer than the Quran words it quotes (app.css --ink-own) */
  .s {
    color: var(--ink-own);
    cursor: pointer;
    border-radius: 3px;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
    transition: background-color 160ms linear;
  }
  @media (hover: hover) {
    .s:hover {
      background: color-mix(in oklch, var(--wash) 55%, transparent);
    }
  }
  .s:active,
  .s.on,
  .s:global(.sel) {
    background: var(--wash);
  }
  @media (forced-colors: active) {
    .s.on,
    .s:global(.sel) {
      text-decoration: underline 2px;
      text-underline-offset: 0.5em;
    }
  }
</style>
