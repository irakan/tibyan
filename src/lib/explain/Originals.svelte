<script lang="ts">
  // «نصوص الكتب»: each book's text for the verse, verbatim, one row per book that opens; then the texts of other
  // verses that the sentences cite, each saying where it comes from. The words the explanation quotes carry a
  // dotted rule; those behind the selected sentence, the solid red rule. A print page's start is a small chip.
  import { bookById } from '../content/books.ts';
  import { bookName } from '../content/titles.ts';
  import { paragraphs } from '../content/cites.ts';
  import { printed } from '../content/printed.ts';
  import { ADDITION_NOTE, additions } from '../content/takhrij.ts';
  import { spanFree } from '../content/takhrij-text.ts';
  import BookText from './BookText.svelte';
  import { locateCites } from './locate.ts';
  import type { Segment } from '../content/schema.ts';
  import { ar, minutesCount, pagesRef, verseRef, volPage } from '../text/arabic.ts';
  import { blockHeading } from './blocks.ts';
  import { segmentFile } from './model.ts';
  import { useExplain } from './state.svelte.ts';
  import Icon from '../components/Icon.svelte';

  const ex = useExplain();

  /** where the block starts in print, in the pages the reader is shown (al-Yasir's for Ibn Kathir: all of them) */
  function where(seg: Segment): string {
    const p = printed(seg);
    if (p.pages) return pagesRef(p.vol, p.pages);
    const first = p.pageMarks?.[0];
    return volPage(first?.vol ?? p.vol, first?.page ?? p.page);
  }
  /** the text with the page changes of the pages the reader is shown, and none of the copy its letters came from */
  const shown = (seg: Segment) => ({ text: seg.text, pageMarks: printed(seg).pageMarks });
  // where each citation sits in its source text, worked out when the original texts first open
  const located = $derived(ex.content ? locateCites(ex.content, ex.segById) : []);
  const spansOf = (seg: Segment) => located.filter((l) => l.seg === seg.id);
  /** the opening words of a collapsed block, so its content is seen without opening it */
  /** the opening words of a folded text: the book's own, without the committee's takhrij (takhrij-text.ts) */
  const preview = (seg: Segment) => {
    const t = spanFree(seg).text.replace(/\s+/g, ' ').trim();
    return t.length > 220 ? t.slice(0, t.lastIndexOf(' ', 220)) + '…' : t;
  };
  /** «قراءة ٥ دقائق» for long texts (about 180 Arabic words a minute) */
  const minutes = (seg: Segment) => Math.round(seg.text.split(/\s+/).length / 180);
  const covered = (seg: Segment) =>
    seg.covers.length > 1 ? `تفسير الآيات ${ar(seg.covers[0]!.split(':')[1]!)}–${ar(seg.covers.at(-1)!.split(':')[1]!)} معًا` : '';
  const activeIds = $derived(new Set(ex.active ? [ex.active] : []));
  /** «من شرح البقرة: ٣», for a text that belongs to another verse */
  function origin(seg: Segment): string {
    const f = segmentFile(seg.id);
    if (!f) return '';
    return f.a ? `من شرح ${verseRef(f.s, f.a)}` : 'من مقدمة السورة';
  }
</script>

<div class="originals">
  <!-- a verse's page says what these are in its section's own words; a surah's introduction says it here -->
  {#if ex.content && !ex.a}
    <p class="note">
      هذه نصوص الكتب بحروفها، وفيها ما تركه الشرح عمدًا: الأخبار المنقولة عن كتب اليهود والنصارى التي لا يُعرف صدقها، والأحاديث الضعيفة، وغيرها. <a
        href="/method#omitted"
      >
        ما الذي يُترك ولماذا
      </a>
    </p>
  {/if}
  {#each ex.segments as seg, i (i)}{@render block(seg, '')}{/each}
  {#if ex.elsewhere.length}
    <h3 class="elsewhere">ومن شرح آيات أخرى، أُخذ منه في هذا الشرح</h3>
    {#each ex.elsewhere as seg, i (i)}{@render block(seg, origin(seg))}{/each}
  {/if}
</div>

{#snippet block(seg: Segment, from: string)}
  {const book = $derived(bookById.get(seg.book))}
  {const heading = $derived(blockHeading(seg, book))}
  {const facts = $derived([from, seg.unprinted ?? where(seg), covered(seg), minutes(seg) >= 2 ? `قراءة ${minutesCount(minutes(seg))}` : ''].filter(Boolean))}
  <details class="orig-book defer-layout" data-seg={seg.id} open={ex.open[seg.id]} ontoggle={(e) => (ex.open[seg.id] = e.currentTarget.open)}>
    <summary>
      <span class="grow">
        <b>{bookName(seg.book)}</b>{#if heading}<span class="kind"><span class="sep">{' · '}</span>{heading}</span>{/if}
        <span class="orig-t">{facts.join('، ')}</span>
        {#if !ex.open[seg.id]}<span class="preview" aria-hidden="true"><BookText text={preview(seg)} /></span>{/if}
      </span>
      <Icon name="down" />
    </summary>
    {#if ex.open[seg.id]}
      <div class="orig-body">
        <!-- an abridgement says what it is, and what its «…» lines are, before its text -->
        {#if book?.gist}<p class="note">{book.gist} وفي مكان ما حذفه منه علامة «…».</p>{/if}
        <!-- the committee's takhrij, said once before a text that holds one (content/takhrij.ts) -->
        {#if additions(seg).length}<p class="note" data-takhrij-note>{ADDITION_NOTE}</p>{/if}
        {#each paragraphs(shown(seg), spansOf(seg)) as para, pi (pi)}
          {#if para.gap}
            <p class="orig gap">
              <span aria-hidden="true">…</span><span class="sr-only">{book?.gist ? `هنا كلام حذفه «${book.title}»` : 'هنا كلام لم يُنقل'}</span>
            </p>
          {:else}
            <p class="orig">
              {#each para.runs as run, ri (ri)}{#if run.mark}<span class="pg-mark" title="هنا تبدأ هذه الصفحة في الكتاب المطبوع">
                    {volPage(run.mark.vol && run.mark.vol !== printed(seg).vol ? run.mark.vol : undefined, run.mark.page)}
                  </span>{/if}{#if run.ids.length}<mark class={['cite', { strong: run.ids.some((i) => activeIds.has(i)) }]}>
                    <BookText text={run.text} start={run.start} takhrij={additions(seg)} />
                  </mark>{:else}<BookText text={run.text} start={run.start} takhrij={additions(seg)} />{/if}{/each}
            </p>
          {/if}
        {/each}
        {#if book?.died}<p class="died">{book.author} (توفي سنة {ar(book.died)} للهجرة)</p>{:else if book}<p class="died">{book.author}</p>{/if}
      </div>
    {/if}
  </details>
{/snippet}

<style>
  /* design A: one row per book, ruled; the books' own words in the scholars' face (Naskh) */
  .note {
    margin-block-end: 10px;
    color: var(--ink-2);
    font-size: calc(0.875rem * var(--r));
  }
  .note a {
    color: var(--ink);
  }
  .elsewhere {
    margin-block: 24px 4px;
    font-size: calc(0.9375rem * var(--r));
    color: var(--ink-2);
    font-weight: 700;
  }
  .orig-book {
    --defer-size: 5rem;
    border-block-start: 1px solid var(--line);
  }
  .orig-book:last-of-type {
    border-block-end: 1px solid var(--line);
  }
  summary {
    display: flex;
    align-items: center;
    gap: 10px;
    min-block-size: 56px;
    padding-block: 10px;
    cursor: pointer;
    list-style: none;
    font-size: calc(1rem * var(--r));
  }
  summary::-webkit-details-marker {
    display: none;
  }
  .grow {
    flex: 1;
    min-inline-size: 0;
  }
  summary b {
    font-weight: 700;
  }
  .kind {
    font-weight: 600;
  }
  .orig-t {
    display: block;
    font-size: calc(0.8125rem * var(--r));
    color: var(--ink-2);
  }
  .preview {
    display: -webkit-box;
    margin-block-start: 4px;
    font-family: var(--read);
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.9;
    color: var(--ink-2);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
  summary > :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    flex: none;
    color: var(--ink-2);
    transition: rotate 220ms var(--ease-settle);
  }
  .orig-book[open] > summary > :global(svg) {
    rotate: 180deg;
  }
  .orig-body {
    padding-block-end: 16px;
  }
  .orig {
    font-family: var(--read);
    font-size: calc(1.125rem * var(--r));
    line-height: 2;
    white-space: pre-line;
  }
  .orig + .orig {
    margin-block-start: 0.8em;
  }
  .orig.gap {
    color: var(--ink-2);
  }
  .pg-mark {
    display: inline-block;
    margin-inline: 4px;
    padding-inline: 4px;
    font-family: var(--ui);
    font-size: calc(0.75rem * var(--r));
    line-height: 1.6;
    color: var(--ink-2);
    box-shadow: inset 0 0 0 1px var(--line);
    border-radius: 4px;
    white-space: nowrap;
  }
  /* the words the explanation quotes: a dotted rule; the ones behind the selected sentence: the solid red rule */
  .cite {
    background: none;
    color: inherit;
    text-decoration: underline dotted 1px var(--line-strong);
    text-underline-offset: 0.5em;
  }
  .cite.strong {
    text-decoration: underline solid 2.5px var(--red);
    text-decoration-skip-ink: none;
  }
  .died {
    margin-block-start: 1rem;
    color: var(--ink-2);
    font-size: calc(0.8125rem * var(--r));
  }
  @media (forced-colors: active) {
    .cite.strong {
      text-decoration-color: Highlight;
    }
  }
</style>
