<script lang="ts">
  // Sentences in paragraphs: a new paragraph after the sentence that takes one past 60 words (spec §3), in
  // Tibyan's face, 17 px on a phone, 18 px from 700 px, both × the reader's text size.
  import type { Sentence } from '../content/schema.ts';
  import SentenceView from './Sentence.svelte';
  import { useExplain } from './state.svelte.ts';
  import { paragraphs } from './text.ts';

  let { list, lead = false }: { list: Sentence[]; lead?: boolean } = $props();
  const ex = useExplain();
  const paras = $derived(paragraphs(list));
</script>

{#each paras as para, i (i)}
  <p class={['para', { lead }]}>
    {#each para as sentence, j (j)}<SentenceView {sentence} id={ex.ids.get(sentence) ?? ''} />{/each}
  </p>
{/each}

<style>
  .para {
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.85;
    font-weight: var(--body-w);
    text-wrap: pretty;
  }
  .para + .para {
    margin-block-start: 0.8em;
  }
  @media (min-width: 700px) {
    .para {
      font-size: calc(1.125rem * var(--r));
      line-height: 1.95;
    }
  }
</style>
