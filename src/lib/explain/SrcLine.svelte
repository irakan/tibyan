<script lang="ts">
  // The source line at the end of the summary, each point, view group and lesson (spec §4): the books and pages
  // it was taken from, each book a button to its card, then «بعبارة الذكاء الاصطناعي», then «نصوص هذه الإجابة»,
  // which lists every sentence of the answer with the books' words under it (the keyboard path to the quotes).
  import { bookName } from '../content/titles.ts';
  import type { Sentence } from '../content/schema.ts';
  import { sourceParts } from './pages.ts';
  import { useExplain } from './state.svelte.ts';

  let { q, groups }: { q: string; groups: { label?: string; sentences: Sentence[] }[] } = $props();
  const ex = useExplain();
  const parts = $derived(
    sourceParts(
      groups.flatMap((g) => g.sentences),
      ex.segById,
    ),
  );
</script>

<!-- «من: «التفسير الميسر» (المجلد ١، الصفحة ٤٢) · بعبارة الذكاء الاصطناعي.» for one book. Each book is named by its full
     title and author, never by an author's name standing for it (the maintainer's rule), so two books or more make a long
     line of titles, pages and «و»: they are listed one under another instead, wrapped, never cut short. Its pages are
     in brackets after it. Then «نصوص هذه الإجابة» on a line of its own: on one line the two read as one phrase,
     «… بعبارة الذكاء الاصطناعي نصوص هذه الإجابة» (app-text red-team A2). -->
<div class="src-line">
  {#if parts.length < 2}
    <p>
      من:
      {#each parts as p (p.book.id)}{@render book(p)}{/each}<span class="sep">{' · '}</span>بعبارة الذكاء الاصطناعي.
    </p>
  {:else}
    <p>من:</p>
    <ul class="books">
      {#each parts as p (p.book.id)}<li>{@render book(p)}</li>{/each}
    </ul>
    <p>بعبارة الذكاء الاصطناعي.</p>
  {/if}
  <button type="button" class="ans" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'answer', q, groups }, e.currentTarget)}>نصوص هذه الإجابة</button>
</div>

{#snippet book(p: (typeof parts)[number])}<button
    type="button"
    class="bk"
    aria-haspopup="dialog"
    onclick={(e) => ex.show({ kind: 'book', id: p.book.id }, e.currentTarget)}
  >
    {bookName(p.book.id)}
  </button>{p.pages ? ` (${p.pages})` : ''}{/snippet}

<style>
  .src-line {
    margin-block-start: 12px;
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.9;
    color: var(--ink-2);
  }
  /* one book a line, each after a short dash, its second line under its first word */
  .books > li {
    position: relative;
    padding-inline-start: 14px;
  }
  .books > li::before {
    content: '';
    position: absolute;
    inset-inline-start: 0;
    inset-block-start: 0.95em;
    inline-size: 6px;
    block-size: 1px;
    background: var(--line-strong);
  }
  .sep {
    color: var(--line-strong);
  }
  .bk {
    display: inline-block;
    padding-block: 10px;
    margin-block: -10px;
    color: var(--ink-2);
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
    border-radius: 2px;
  }
  @media (hover: hover) {
    .bk:hover {
      color: var(--ink);
      background: var(--wash);
    }
  }
  .ans {
    display: flex;
    inline-size: fit-content;
    align-items: center;
    min-block-size: 44px;
    margin-block-start: 2px;
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 0.35em;
  }
</style>
