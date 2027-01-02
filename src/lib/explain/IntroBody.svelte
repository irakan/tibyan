<script lang="ts">
  import { onMount } from 'svelte';
  import { afterContent, contentReady } from '../ready.ts';
  import Icon from '../components/Icon.svelte';
  import { jump } from './fold.ts';
  import Points from './Points.svelte';
  import { settled } from '../settled.svelte.ts';
  import { provideExplain, type Explain } from './state.svelte.ts';
  import type { GlossaryTerm } from '../content/schema.ts';
  import { loadFile } from '../quran/data.ts';

  let { ex, label }: { ex: Explain; label: string } = $props();
  // One body per introduction (re-created with {#key}).
  // svelte-ignore state_referenced_locally
  provideExplain(ex);
  // svelte-ignore state_referenced_locally
  if (!ex.content) {
    for (const seg of ex.segments) if (seg.text.length <= 1600) ex.open[seg.id] = true;
    void ex.showOriginals();
  } else {
    // the first two questions open, the others closed under them (design A)
    // svelte-ignore state_referenced_locally
    ex.opened = Object.fromEntries(ex.content.points.map((_, i) => [`a${i}`, i < 2]));
    afterContent(() => {
      void ex.showOriginals();
      // its name marks open the cards, and its term marks the glossary's entries (an introduction has no terms of its
      // own), as on a verse
      void import('./names.ts').then(async (m) => {
        const idx = await m.names();
        if (!idx || !ex.content) return;
        ex.sights = m.firstSights(ex.content, ex.ids);
        ex.people = idx;
      });
      void loadFile<GlossaryTerm[]>('glossary').then(
        (list) => {
          if (Array.isArray(list)) ex.glossary = new Map(list.map((t) => [t.id, t]));
        },
        () => {},
      );
    });
  }
  onMount(() => {
    // a link to one of its questions (/2/intro#a3, beside the reader on a desktop): open it and go there
    const id = decodeURIComponent(location.hash.slice(1));
    if (/^a\d+$/.test(id) && document.getElementById(id)) void jump(ex, id);
    else document.getElementById('in-title')?.focus({ preventScroll: true });
    contentReady();
  });
  /** the sheet's code, asked for when the first card opens, and the return note's, when it is first shown: on a
   *  yes or no, so a second card or a new note does not draw them again */
  const sheetOpen = $derived(ex.cards.length > 0);
  const floatShown = $derived(!!(ex.returnTo || ex.toast));
  const sheetCode = settled(() => (sheetOpen ? import('./ExSheet.svelte') : null));
  const floatCode = settled(() => (floatShown ? import('./Float.svelte') : null));
</script>

{#if ex.content}
  <!-- the same AI line as a verse page (decisions A3/F2), above the questions -->
  <div class="ai">
    <Icon name="book" />
    <p>{label}</p>
  </div>
  {#if ex.content.meta.writer === 'fixture'}<p class="fixture">بيانات اختبار للتطوير، وليست شرحًا معتمدًا.</p>{/if}
  <Points list={ex.content.points} prefix="a" level={2} />
{:else}
  <div class="pending">
    <p class="pending-title">لم تُعدّ مقدمة السورة بعد</p>
    <p>هذه كلمات العلماء عن السورة كما هي في كتبهم.</p>
  </div>
{/if}

{#if ex.cards.length && sheetCode.current.done}
  {const ExSheet = $derived(sheetCode.current.value.default)}<ExSheet />
{/if}
{#if (ex.returnTo || ex.toast) && floatCode.current.done}
  {const Float = $derived(floatCode.current.value.default)}<Float />
{/if}

{#if ex.segments.length}
  <section aria-labelledby="h-intro-originals">
    <h2 id="h-intro-originals">نصوص الكتب</h2>
    {#if ex.originals}<ex.originals />{/if}
  </section>
{/if}

<style>
  .ai {
    display: flex;
    gap: 8px;
    margin-block: 6px 14px;
    font-size: calc(0.875rem * var(--r));
    line-height: 1.75;
    color: var(--ink-2);
  }
  .ai :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    flex: none;
    margin-block-start: 3px;
  }
  .fixture {
    margin-block: 0 1rem;
    padding: 0.4rem 0.75rem;
    border-radius: 8px;
    background: var(--wash);
    font-size: 0.8125rem;
  }
  :global(.point + .point) {
    margin-block-start: 1.75rem;
  }
  section {
    margin-block-start: 2rem;
  }
  h2 {
    font-size: 0.9375rem;
    font-weight: 600;
    color: var(--ink);
    margin-block-end: 0.5rem;
  }
  .pending {
    margin-block-end: 1.5rem;
    padding: 1rem 1.25rem;
    border-radius: var(--r-l);
    background: var(--wash);
    color: var(--ink-2);
    font-size: 0.9375rem;
  }
  .pending-title {
    color: var(--ink);
    font-weight: 600;
  }
</style>
