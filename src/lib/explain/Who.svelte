<script lang="ts">
  // The who/what lines (knowledge-layer spec §4.1, K4): at most three short sentences under «الخلاصة», above «في هذه
  // الآية», with no heading (each says what it is: «الكلام هنا موجَّه إلى المؤمنين.»). Each ends with «←» and goes to
  // the point it sums up, opening it. A written line is the content's own (VerseContent.who, cited, checked by the gate
  // rule who-line); where the books disagree, or the Quran leaves someone unnamed, the line is worked out here from its
  // point, and names no view («في المقصود بـ﴿…﴾ قولان»). A verse inside a story (stories.json, through the verse's
  // lists) has the story's line first, written here, which opens the story's card; it counts toward the three.
  import type { WhoLine } from '../content/schema.ts';
  import { ar } from '../text/arabic.ts';
  import { jump } from './fold.ts';
  import { viewsLabel } from './point.ts';
  import Rich from './Rich.svelte';
  import type { Explain } from './state.svelte.ts';

  let { ex }: { ex: Explain } = $props();
  // svelte-ignore state_referenced_locally
  const c = ex.content!;

  /** «﴿…﴾»: the verse's own words the line is about, in the token form Rich draws */
  const tokenOf = (w: [number, number]) => `⟦${ex.s}:${ex.a}:${w[0]}${w[1] !== w[0] ? `-${w[1]}` : ''}⟧`;
  /** the point a line sums up */
  function pointOf(ref: string) {
    const list = ref[0] === 'p' ? c.points : ref[0] === 'l' ? c.lessons : ref[0] === 'e' ? c.eloquence : null;
    return list?.[Number(ref.slice(1))];
  }
  /** «(الآيات ٦٧–٧٣)», «(الآيتان ٤٩ و٥٠)»: a story's verses inside this surah; none for a story of one verse */
  function verses([from, to]: [string, string]): string {
    const [f, t] = [Number(from.split(':')[1]), Number(to.split(':')[1])];
    if (f === t) return '';
    return t === f + 1 ? ` (الآيتان ${ar(f)} و${ar(t)})` : ` (الآيات ${ar(f)}–${ar(t)})`;
  }

  type Line = { text: string; point?: string; story?: string };
  /** «هذه الآية من قصة البقرة (الآيات ٦٧–٧٣)», «في هذه الآية قصة هاروت وماروت»: the story this verse is in, if any */
  function storyLine(): Line | null {
    const st = ex.lists?.lists.find((x) => x.id === 'story' && x.card);
    if (!st?.title || !st.card) return null;
    const title = st.title.startsWith('قصة ') ? st.title : `قصة «${st.title}»`;
    const range = st.range ? verses(st.range) : '';
    return { text: range ? `هذه الآية من ${title}${range}` : `في هذه الآية ${title}`, story: st.card };
  }
  /** the line as it is read: the written sentence, or the one worked out from its point; none when nothing can be said */
  function line(w: WhoLine): Line | null {
    if (w.kind === 'story') return null;
    const p = pointOf(w.point);
    if (w.line && !p?.views?.length) return { text: w.line.text, point: w.point };
    if (w.kind === 'unnamed') return w.words ? { text: `لم يسمِّ القرآن المقصود بـ${tokenOf(w.words)}`, point: w.point } : null;
    if (!p?.views?.length) return null;
    const n = viewsLabel(p.views.length);
    // who holds the views is said, as on the question itself (labels.ts SCHOLARS_HOLD)
    if (w.kind === 'speaker') return { text: `للعلماء في القائل هنا ${n}`, point: w.point };
    if (w.kind === 'addressee') return { text: `للعلماء في مَن يخاطبه الله هنا ${n}`, point: w.point };
    return { text: w.words ? `للعلماء في المقصود بـ${tokenOf(w.words)} ${n}` : `للعلماء في المقصود هنا ${n}`, point: w.point };
  }
  // svelte-ignore state_referenced_locally
  const lines = [storyLine(), ...(c.who ?? []).map(line)].filter((x): x is Line => !!x).slice(0, 3);

  function go(e: MouseEvent, id: string) {
    e.preventDefault();
    void jump(ex, id);
  }
</script>

{#if lines.length}
  <ul class="who">
    {#each lines as l, i (i)}
      <li>
        {#if l.story}
          <button type="button" class="wl" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'story', id: l.story! }, e.currentTarget)}>
            <Rich text={l.text} plain /><span class="arr" aria-hidden="true">{' ←'}</span>
          </button>
        {:else}
          <a class="wl" href="#{l.point}" onclick={(e) => go(e, l.point!)}><Rich text={l.text} plain /><span class="arr" aria-hidden="true">{' ←'}</span></a>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  /* plain sentences under the summary's source line: one per line, each a link to its point */
  .who {
    margin-block-start: 14px;
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.9;
  }
  .who li + li {
    margin-block-start: 2px;
  }
  .wl {
    display: inline;
    padding-block: 8px;
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    text-align: start;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 6px;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  @media (hover: hover) {
    .wl:hover {
      background: var(--wash);
    }
  }
  .arr {
    color: var(--ink-2);
    text-decoration: none;
  }
</style>
