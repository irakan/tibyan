<script lang="ts">
  // A book's exact words, as one run of its text (the original texts, a quote in a sheet), drawn so the two kinds of
  // square bracket in Ibn Kathir's text never look alike (content/takhrij.ts, D83). The committee's takhrij is in
  // the interface face, quiet: their words, not his. His own brackets (a manuscript's restored words, a verse
  // reference) stay in his text, only the brackets faint. The letters are never changed, so exact quoting holds.
  import type { Span } from '../content/cites.ts';
  import { pieces } from '../content/takhrij.ts';

  let { text, start = 0, takhrij = [] }: { text: string; start?: number; takhrij?: Span[] } = $props();
  const list = $derived(takhrij.length || text.includes('[') || text.includes(']') ? pieces(takhrij, start, text) : [{ text }]);
</script>

{#each list as p, i (i)}{#if p.kind === 'takhrij'}<span class="tkh" data-takhrij>{p.text}</span>{:else if p.kind === 'bracket'}<span class="br">
      {p.text}
    </span>{:else}{p.text}{/if}{/each}

<style>
  .tkh {
    font-family: var(--ui);
    font-size: 0.8em;
    font-weight: 400;
    color: var(--ink-2);
  }
  /* quiet, and still 7:1: a bracket is text a reader may need to see */
  .br {
    color: var(--ink-2);
  }
</style>
