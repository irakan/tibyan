<script lang="ts">
  // A verse in a list (the saved verses, the continue card, search, «آيات استشهد بها العلماء»): the whole verse with its end
  // marker, or past `max` words the part up to a pause sign, with «…» outside ﴿﴾ (spec §2: never cut the Quran
  // mid-phrase). Words matched by a search are underlined in ink (`marked`, by position in the verse); a long verse
  // found by a search shows the phrases around the match (`at`: the index of its first matched word), «…» on the
  // side words were left out.
  import { verseAround, versePart } from './part.ts';
  import type { Word } from './types.ts';

  let { words, max = 25, marked, at }: { words: Pick<Word, 'p' | 'dk' | 'end'>[]; max?: number; marked?: ReadonlySet<number>; at?: number } = $props();
  const shown = $derived.by(() => {
    if (at === undefined) {
      const x = versePart(words, max);
      return { words: x.words, before: false, part: x.part, after: x.part };
    }
    const x = verseAround(words, at, max);
    return { words: x.words, before: x.before, part: x.before || x.after, after: x.after };
  });
  const end = $derived(words.find((w) => w.end)?.dk ?? '');
  // the rub el hizb sign (۞) starts a quarter: inside a part's brackets it would read as part of the words
  const clean = (dk: string) => (shown.part ? dk.replace(/\u06de\s*/g, '') : dk);
</script>

<span class="vs" lang="ar">
  {#if shown.before}<span class="cut">…</span>
  {/if}{#if shown.part}<span class="orn">﴿</span>{/if}{#each shown.words as w, i (w.p)}{i ? ' ' : ''}{#if marked?.has(w.p)}<mark>
        {clean(w.dk)}
      </mark>{:else}{clean(w.dk)}{/if}{/each}{#if shown.part}<span class="orn">﴾</span>{#if shown.after}{' '}<span class="cut">
        …
      </span>{/if}{:else}{' '}{end}{/if}
</span>

<style>
  .vs {
    display: block;
    font-family: var(--quran);
    font-size: min(calc(var(--vs-size, 1.3125rem) * var(--q)), 100cqi / 5.2);
    line-height: 2.05;
    word-spacing: var(--q-space);
    color: var(--ink);
    text-wrap: pretty;
  }
  /* ﴿ ﴾ as in the explanation (Rich.svelte): the interface face, a little above the text, firm, in full ink;
     Digital Khatt has no such glyphs, and its stand-in drew them as specks beside a part of a verse */
  .orn {
    font-family: var(--ui);
    font-size: 1.1em;
    font-weight: 600;
    line-height: 1;
    color: var(--ink);
  }
  .cut {
    font-family: var(--ui);
    font-size: 0.7em;
    color: var(--ink-2);
  }
  /* a match: underlined in ink, never red (finding is not explaining), the letters themselves untouched */
  mark {
    background: none;
    color: inherit;
    text-decoration: underline 2px var(--ink);
    text-underline-offset: 0.5em;
    text-decoration-skip-ink: none;
  }
</style>
