<script lang="ts">
  // Sentences in paragraphs, as Prose draws them, with the isra'iliyyat tag (knowledge-layer spec K6): after each run
  // of sentences marked `isr`, «منقول من كتب اليهود والنصارى», which opens the card that says what such reports are and
  // how they are taken. Never on a sentence that is itself the verdict on them («…فلا يُصدَّق ولا يُكذَّب», 2:73): that
  // sentence already says it. Used only where a point holds such a sentence (Points.svelte); every other answer is Prose.
  import { ISR_TAG } from '../content/labels.ts';
  import type { Sentence } from '../content/schema.ts';
  import { isrVerdict } from './isr.ts';
  import SentenceView from './Sentence.svelte';
  import { useExplain } from './state.svelte.ts';
  import { paragraphs } from './text.ts';

  let { list }: { list: Sentence[] } = $props();
  const ex = useExplain();
  const paras = $derived(paragraphs(list));
  /** a sentence the tag speaks for: reported from their books, and not the verdict on such reports */
  const marked = (s: Sentence | undefined) => !!s?.isr && !isrVerdict(s.text);
  /** a sentence after which the tag stands: marked, not a verdict, and the last of its run */
  const tagged = $derived.by(() => {
    const out = new Set<Sentence>();
    list.forEach((s, i) => {
      if (marked(s) && !marked(list[i + 1])) out.add(s);
    });
    return out;
  });
</script>

{#each paras as para, i (i)}
  <p class="para">
    {#each para as sentence, j (j)}<SentenceView {sentence} id={ex.ids.get(sentence) ?? ''} />{#if tagged.has(sentence)}{@render tag()}{' '}{/if}{/each}
  </p>
{/each}

<!-- a button inside the paragraph, after the sentences it tags: the sentences are spans, so no control holds another -->
{#snippet tag()}
  <button type="button" class="isr-tag" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'explainer', id: 'isr' }, e.currentTarget)}>{ISR_TAG}</button>
{/snippet}

<style>
  /* as Prose.svelte */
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
  /* the tag: the interface face, small, ruled round like a label; never red (red means only «this explains») */
  .isr-tag {
    display: inline-block;
    margin-block: 2px;
    padding: 0 8px;
    border: 1px solid var(--line-strong);
    border-radius: 999px;
    color: var(--ink-2);
    font-family: var(--ui);
    font-size: calc(0.8125rem * var(--r));
    font-weight: 600;
    line-height: 1.7;
    white-space: nowrap;
  }
  @media (hover: hover) {
    .isr-tag:hover {
      background: var(--wash);
      color: var(--ink);
    }
  }
  :global(.big-text) .isr-tag {
    white-space: normal;
  }
</style>
