<script lang="ts">
  // The end of a verse (spec §1, §7): «فهمتُها» in ink (a ruled edge and an empty ring; pressed, a filled dot and
  // no edge; with no explanation, a dashed edge and «غير متاح»), then the verses of this mushaf page with their ink
  // dots, «تقدّمك في هذه الصفحة: ٣ من ٧», and the way to the verse before and after. Drawn after the sections, with the
  // user's data (IndexedDB), which the first frame does not need.
  import Icon from '../components/Icon.svelte';
  import { peekSurah } from '../quran/data.ts';
  import { ar, verseRef } from '../text/arabic.ts';
  import { toggleDone, user } from './done.svelte.ts';
  import { useExplain } from './state.svelte.ts';

  type Step = { s: number; a: number } | null;
  let { available, prev, next, ongo }: { available: boolean; prev: Step; next: Step; ongo: (v: { s: number; a: number }) => void } = $props();
  const ex = useExplain();
  const on = $derived(user.done.has(ex.key));
  let now = $state(false);
  const verses = $derived(peekSurah(ex.s)?.verses ?? []);
  const pageNo = $derived(verses[ex.a - 1]?.page);
  /** this surah's verses on the verse's mushaf page (15 at most) */
  const onPage = $derived(verses.filter((v) => v.page === pageNo));
  const count = $derived(onPage.filter((v) => user.done.has(v.key)).length);

  function step(e: MouseEvent, to: Step) {
    if (!to || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    ongo(to);
  }
  const label = (to: { s: number; a: number }, word: string) => (to.s === ex.s ? word : verseRef(to.s, to.a));
</script>

<section class="done-block" id="done" aria-label="فهمتُها" tabindex="-1">
  {#if available}
    <button type="button" class="understood" aria-pressed={on} onclick={() => ((now = true), toggleDone(ex))}>
      <i class={['u-dot', { now }]} aria-hidden="true"></i><span>فهمتُها</span>
    </button>
  {:else}
    <button type="button" class="understood" disabled><i class="u-dot" aria-hidden="true"></i><span>فهمتُها</span><span class="u-na">غير متاح</span></button>
  {/if}
  {#if pageNo && onPage.length > 1}
    <div class="pg-dots">
      <h2>الصفحة {ar(pageNo)}</h2>
      <ol>
        {#each onPage as v (v.key)}
          {const [vs, va] = $derived(v.key.split(':').map(Number) as [number, number])}
          <li>
            <a href="/{vs}/{va}" aria-current={v.key === ex.key ? 'page' : undefined} onclick={(e) => step(e, { s: vs, a: va })}>
              <i class={['mk', { off: !user.done.has(v.key) }]} aria-hidden="true"></i><span>{ar(va)}</span><span class="sr-only">
                {user.done.has(v.key) ? '، مفهومة' : ''}
              </span>
            </a>
          </li>
        {/each}
      </ol>
      <p class="status">تقدّمك في هذه الصفحة: {ar(count)} من {ar(onPage.length)}</p>
    </div>
  {/if}
  <nav class="step" aria-label="التنقل بين الآيات">
    {#if prev}
      <a class="btn" href="/{prev.s}/{prev.a}" rel="prev" onclick={(e) => step(e, prev)}><Icon name="previous" /><span>{label(prev, 'الآية السابقة')}</span></a>
    {:else}<span></span>{/if}
    {#if next}
      <a class="btn next" href="/{next.s}/{next.a}" rel="next" onclick={(e) => step(e, next)}>
        <span>{label(next, 'الآية التالية')}</span><Icon name="next" />
      </a>
    {/if}
  </nav>
</section>

<style>
  .done-block {
    margin-block-start: 44px;
    padding-block-start: 24px;
    border-block-start: 1px solid var(--line);
    outline: none;
  }
  .understood {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-block-size: 52px;
    padding-inline: 20px 24px;
    border-radius: var(--r-m);
    box-shadow: inset 0 0 0 1.5px var(--line-strong);
    color: var(--ink);
    font-size: 1.125rem;
    font-weight: 700;
    transition: background-color 120ms linear;
  }
  .u-dot {
    inline-size: 14px;
    block-size: 14px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px var(--ink);
    flex: none;
  }
  .understood[aria-pressed='true'] {
    box-shadow: none;
    padding-inline: 4px 12px;
  }
  .understood[aria-pressed='true'] .u-dot {
    background: var(--ink);
    box-shadow: none;
  }
  .understood[aria-pressed='true'] .u-dot.now {
    animation: dot-in 320ms var(--ease-lively);
  }
  @keyframes dot-in {
    from {
      scale: 0.4;
    }
  }
  @media (hover: hover) {
    .understood:hover {
      background: var(--wash);
    }
  }
  .understood:active {
    background: var(--wash);
    scale: 0.98;
  }
  .understood:disabled {
    color: var(--ink-2);
    box-shadow: none;
    outline: 1.5px dashed var(--line-strong);
    outline-offset: -1.5px;
    cursor: default;
    background: none;
    scale: 1;
  }
  .understood:disabled .u-dot {
    box-shadow: inset 0 0 0 2px var(--line-strong);
  }
  .u-na {
    font-size: 0.875rem;
    font-weight: 500;
  }
  .pg-dots {
    margin-block-start: 18px;
  }
  .pg-dots h2 {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--ink-2);
  }
  .pg-dots ol {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-block-start: 6px;
  }
  .pg-dots a {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 2px;
    min-inline-size: 44px;
    min-block-size: 44px;
    padding-inline: 4px;
    border-radius: var(--r-s);
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ink-2);
    text-decoration: none;
  }
  .pg-dots a[aria-current] {
    color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--line-strong);
  }
  @media (hover: hover) {
    .pg-dots a:hover {
      background: var(--wash);
    }
  }
  .status {
    margin-block-start: 6px;
    font-size: 0.875rem;
    color: var(--ink-2);
  }
  .step {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 12px;
    margin-block-start: 28px;
  }
  .step .next {
    margin-inline-start: auto;
  }
  @media (forced-colors: active) {
    .understood {
      border: 1px solid ButtonText;
    }
    .u-dot {
      border: 2px solid CanvasText;
    }
  }
</style>
