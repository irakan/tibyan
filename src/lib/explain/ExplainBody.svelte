<script lang="ts">
  // One verse's explanation page (design A). The first frame draws the top: the bar, «البقرة ١٠٢», the verse with
  // nothing drawn on it, «معاني الكلمات:» under it, the AI line, «صلتها بما قبلها», the summary. Everything else
  // comes a frame later with its own code (the sections, the end of the verse, the bottom bar, the contents, the
  // scroll work), so opening a verse is one short frame and its first load carries only what that frame needs.
  // Nothing already drawn moves: all of it comes below, or is fixed to the screen.
  // Phones: one column, with the bottom bar. From 820 px: the explanation at 560 and the contents at 220. From
  // 1100 px: the verse in its own column (sticky, 24 px), the explanation, the contents following the scroll.
  import { onMount, tick } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { AI_LINE } from '../content/ai-line.ts';
  import { releasedSurahs } from '../config.ts';
  import type { GlossaryTerm } from '../content/schema.ts';
  import { loadFile, peekSurah } from '../quran/data.ts';
  import { stepVerse, surahInfo } from '../quran/surahs.ts';
  import { afterContent, afterPaint, contentReady } from '../ready.ts';
  import { readerHref } from '../reader/nav.ts';
  import { ar } from '../text/arabic.ts';
  import Prose from './Prose.svelte';
  import SentenceView from './Sentence.svelte';
  import { highlighter, provideExplain, type Explain } from './state.svelte.ts';
  import { hardWordRuns } from './text.ts';

  let { ex, onclose, ongo }: { ex: Explain; onclose: () => void; ongo: (v: { s: number; a: number }) => void } = $props();
  // One body per verse: the parent re-creates it with {#key}, so reading the prop once is intended.
  // svelte-ignore state_referenced_locally
  provideExplain(ex);

  const c = $derived(ex.content);
  const verse = $derived(peekSurah(ex.s)?.verses[ex.a - 1]);
  const name = $derived(surahInfo(ex.s).name);
  const prev = $derived(stepVerse(ex.s, ex.a, -1));
  const next = $derived(stepVerse(ex.s, ex.a, 1));
  const key = $derived(ex.key);
  /** the verse's hard words, merged into runs: one button each under the verse, and the same words tappable in it */
  const runs = $derived(hardWordRuns(ex.hardWords));
  const runAt = $derived(new Map(runs.flatMap((r) => Array.from({ length: r[1] - r[0] + 1 }, (_, i) => [r[0] + i, r] as const))));

  /** the link to the verse before: two lines, «المزيد» when there is more */
  let prevEl = $state<HTMLElement>();
  let prevOpen = $state(false);
  let prevClamped = $state(false);
  /** the red arrives a moment after the text, the first time a verse is opened in a visit */
  let uninked = $state(false);

  // unprepared verses: the original texts are the content (short ones open at once, long ones show a preview);
  // otherwise they sit below the explanation and load once it is drawn
  // svelte-ignore state_referenced_locally
  if (!ex.content) {
    for (const seg of ex.segments) if (seg.text.length <= 1200) ex.open[seg.id] = true;
    void ex.showOriginals();
  } else afterContent(() => void ex.showOriginals());

  try {
    // svelte-ignore state_referenced_locally
    ex.hint = !!ex.content && !localStorage.getItem('tibyan:hint-s');
    const inked = new Set<string>(JSON.parse(sessionStorage.getItem('tibyan:inked') ?? '[]'));
    // svelte-ignore state_referenced_locally
    uninked = !!ex.content && !inked.has(ex.key);
  } catch {
    // storage blocked: no hint, no ink-in
  }

  /** the code of what is drawn after the first frame (later.ts) */
  let later = $state<typeof import('./later.ts') | null>(null);
  /** from 820 px, the contents beside the explanation */
  let wide = $state(false);
  /** the bookmark, read once the user's data is in (IndexedDB is not first-load) */
  let user = $state<typeof import('../user/progress.svelte.ts') | null>(null);
  const saved = $derived(!!user?.bookmarks.has(key));

  onMount(() => {
    if (prevEl) prevClamped = prevEl.scrollHeight > prevEl.clientHeight + 1;
    void afterPaint().then(() => {
      wide = matchMedia('(min-width: 820px)').matches;
      // the sections' code, and what they quote that the first frame did not (Explanation.svelte)
      const code = Promise.all([import('./later.ts'), ex.more()]).then(([m]) => m);
      ex.restCode = code;
      void code.then((m) => (later = m));
      if (uninked)
        requestAnimationFrame(() => {
          uninked = false;
          try {
            const inked: string[] = JSON.parse(sessionStorage.getItem('tibyan:inked') ?? '[]');
            sessionStorage.setItem('tibyan:inked', JSON.stringify([...inked, key].slice(-200)));
          } catch {
            // storage blocked
          }
        });
    });
    // each verse starts at its top, with focus on its heading
    document.querySelector('.panel')?.scrollTo({ top: 0 });
    document.getElementById('ex-title')?.focus({ preventScroll: true });
    contentReady();
    afterContent(() => {
      // the verse above may hold words of a recitation in progress: highlight them here too
      void highlighter().then((h) => h.refreshHighlights());
      void import('../user/progress.svelte.ts').then(async (m) => {
        await m.loadUser();
        user = m;
      });
      if (c)
        void import('./names.ts').then(async (m) => {
          const idx = await m.names();
          if (!idx || !ex.content) return;
          ex.sights = m.firstSights(ex.content, ex.ids);
          ex.people = idx;
        });
      if (c)
        void loadFile<GlossaryTerm[]>('glossary').then(
          (list) => {
            if (Array.isArray(list)) ex.glossary = new Map(list.map((t) => [t.id, t]));
          },
          () => {},
        );
    });
    return () => void highlighter().then((h) => h.highlightWords('explain', []));
  });

  async function bookmark() {
    const m = user ?? (await import('../user/progress.svelte.ts'));
    await m.loadUser();
    user = m;
    try {
      await m.setBookmark(key, !m.bookmarks.has(key));
    } catch (e) {
      ex.toast = { text: e instanceof Error ? e.message : 'تعذّر الحفظ.' };
    }
  }
  async function share(e: MouseEvent) {
    const m = await import('./share.ts');
    await m.shareVerse(ex, e.currentTarget as HTMLElement);
  }
  /** the bar's way back: to the surah, at this verse (history.back when the surah was the screen before) */
  function back(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onclose();
  }
  /** «إلى آخر الشرح»: to «فهمتُها», which comes with the sections after the first frame */
  async function toEnd(e: MouseEvent) {
    e.preventDefault();
    await ex.restCode;
    await tick();
    // «فهمتُها» comes a moment after the sections: wait for it (a second at most)
    const found = (n: number): Promise<HTMLElement | null> => {
      const at = document.getElementById('done');
      return at || !n ? Promise.resolve(at) : new Promise((r) => setTimeout(() => r(found(n - 1)), 50));
    };
    const el = await found(20);
    if (!el) return;
    el.focus({ preventScroll: true });
    const { bringIntoView } = await import('./view.ts');
    await bringIntoView(el, 'start');
  }
  function word(run: [number, number], from: Element) {
    ex.show({ kind: 'word', run }, from);
  }
  function verseTap(e: MouseEvent) {
    const el = (e.target as Element).closest<HTMLElement>('.hw');
    const run = el && runs[Number(el.dataset.run)];
    if (el && run) word(run, el);
  }
</script>

<div class={['ex', { uninked, 'has-bbar': !!later }]}>
  <!-- not a <header>: inside the panel's region it would be a banner inside a landmark -->
  <div class="bar">
    <div class="bar-in">
      <a class="back" href={readerHref(ex.s, ex.a)} aria-label="العودة إلى سورة {name}" onclick={back}><Icon name="backward" /><span>{name}</span></a>
      <p class="bar-title">الآية {ar(ex.a)}</p>
      {#if c}
        <div class="bar-end">
          <!-- one name whatever it shows («أضف للمفضّلة», «في المفضّلة»): the pressed state says which. Not «احفظ»,
               which in a Quran app reads as «memorise» (the maintainer's rule: nothing that reads two ways) -->
          <button type="button" class="tool" aria-label="أضف الآية إلى المفضّلة" aria-pressed={saved} onclick={bookmark}>
            <Icon name="bookmark" filled={saved} /><span class="tool-l stack">
              <span class={{ off: saved }}>أضف للمفضّلة</span><span class={{ off: !saved }}>في المفضّلة</span>
            </span>
          </button>
          <button type="button" class="tool share" onclick={share}><Icon name="share" /><span class="tool-l">شارك</span></button>
        </div>
      {/if}
    </div>
    {#if c}<span class="rprog" aria-hidden="true"><i></i></span>{/if}
  </div>
  {#if c}<a class="skip" href="#done" onclick={toEnd}>إلى آخر الشرح</a>{/if}

  <div class="ex-wrap">
    <!-- the bar above already says «البقرة · الآية ٢٥٥» and stays on screen, so the page's heading is not shown again
         (the maintainer's review: the two repeated each other); a screen reader still lands on it, in full. An unprepared
         verse shows «لم يُعدّ الشرح بعد» here, beside the verse (spec §1, app-text E12). -->
    <h1 class="ex-h1" id="ex-title" tabindex="-1">
      <span class="sr-only">سورة {name}، الآية {ar(ex.a)}</span>{#if !c}<span class="not-yet">لم يُعدّ الشرح بعد</span>{/if}
    </h1>

    <aside class="ex-side" aria-label="الآية">
      {#if verse}
        <p class="side-h">سورة {name}<span class="sep">{' · '}</span>الصفحة {ar(verse.page)}</p>
        <!-- nothing is drawn on the Quran (spec §2): a word with a meaning is tappable, but carries no mark, takes
             no focus and shows nothing on hover; keyboards reach the same words in the row under the verse -->
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
        <p class="verse" lang="ar" onclick={verseTap}>
          {#each verse.words as w, wi (wi)}{const run = $derived(runAt.get(w.p))}{#if w.end}<span class="end">{w.dk}</span>{:else if run && run[0] === w.p}<span
                class="hw"
                data-run={runs.indexOf(run)}
              >
                {#each verse.words.slice(wi, wi + run[1] - run[0] + 1) as rw, ri (ri)}{#if ri}{' '}{/if}<span class="w" id="x{key}:{rw.p}">{rw.dk}</span>{/each}
              </span>{verse.words[wi + run[1] - run[0] + 1]?.end ? '\u00a0' : ' '}{:else if !run}<span class="w" id="x{key}:{w.p}">{w.dk}</span>{verse.words[
                wi + 1
              ]?.end
                ? '\u00a0'
                : ' '}{/if}{/each}
        </p>
        {#if runs.length}
          <div class="hw-row" role="group" aria-labelledby="hw-h">
            <span class="hw-h" id="hw-h">معاني الكلمات:</span>
            {#each runs as r, i (i)}
              <button
                type="button"
                class="hwb"
                lang="ar"
                aria-describedby="hw-hint"
                aria-haspopup="dialog"
                style:--i={i}
                onclick={(e) => word(r, e.currentTarget)}
              >
                {verse.words
                  .filter((w) => !w.end && w.p >= r[0] && w.p <= r[1])
                  .map((w) => w.dk.replace(/\u06de\s*/g, ''))
                  .join(' ')}
              </button>
            {/each}
            <span class="sr-only" id="hw-hint">اضغط لترى معناها</span>
          </div>
        {/if}
      {/if}
    </aside>

    <article class="ex-main" aria-labelledby="ex-title">
      {#if c}
        {#if c.meta.writer === 'fixture'}<p class="fixture">بيانات اختبار للتطوير، وليست شرحًا معتمدًا.</p>{/if}
        <div class="ai">
          <Icon name="book" />
          <div>
            <!-- one line on every page (app-text red-team A3): the books are in each source line and on the method page -->
            <p>{AI_LINE}</p>
            <p class="ai-key"><span class="ai-dots" aria-hidden="true"></span>ما تحته نقاط: اضغطه ليُشرح لك.</p>
          </div>
        </div>

        {#if c.connections.previous?.length}
          <div class={['prevl', { open: prevOpen }]} id="prevl">
            <p class="t" bind:this={prevEl}>
              <b>صلتها بما قبلها:</b>
              {#each c.connections.previous as sentence, i (i)}<SentenceView {sentence} id={ex.ids.get(sentence) ?? ''} />{/each}
            </p>
            {#if prevClamped}
              <button type="button" class="more" aria-expanded={prevOpen} aria-controls="prevl" onclick={() => (prevOpen = !prevOpen)}>
                {prevOpen ? 'أقل' : 'المزيد'}
              </button>
            {/if}
          </div>
        {/if}

        {#if ex.hint}<p class="first-hint"><Icon name="info" /><span>اضغط الجملة لترى نصّ الكتاب</span></p>{/if}

        {#if c.summary.length}<div class="summary"><Prose list={c.summary} lead /></div>{/if}

        {#if later}<later.Rest {ex} />{/if}
      {:else if ex.segments.length}
        <!-- «لم يُعدّ الشرح بعد» is said once, beside the verse in the heading (spec §1, app-text E12); this line and
             the next say what the page holds instead -->
        <p class="pending">هذه نصوص العلماء في الآية كما هي في كتبهم، حتى يُعدّ شرحها.</p>
      {:else if ex.s > releasedSurahs}
        <!-- written out, not built from config.ts: the helper (fihris/coverage.ts) would add to every verse's first load;
             a new surah changes it with the README and the tests (docs/new-surah.md, step 8) -->
        <p class="pending">شُرحت حتى الآن سورة الفاتحة وسورة البقرة فقط، وستُضاف بقية السور بعد شرحها.</p>
      {/if}

      <!-- with an explanation, the original texts come once the sections above them are drawn (their code arrives a
           moment after the first frame), so nothing already on screen is pushed down when those arrive -->
      {#if ex.segments.length && (!c || later)}
        <section class={['sec', { 'defer-layout': !!c }]} aria-labelledby="h-originals">
          <h2 class="sec-h" id="h-originals" tabindex="-1">نصوص الكتب</h2>
          {#if c}<p class="sec-sub">كما هي في الكتب، وفيها ما تركه الشرح عمدًا. <a href="/method#omitted">ما الذي يُترك ولماذا</a></p>{/if}
          {#if ex.originals}<ex.originals />{/if}
        </section>
      {/if}

      {#if later}<later.Done available={!!c} {prev} {next} {ongo} />{/if}
    </article>

    <nav class="ex-toc" aria-label="أقسام الشرح">
      {#if later && c && wide}<later.Toc />{/if}
    </nav>
  </div>

  {#if later}
    <later.ExScroll />
    <later.BottomBar available={!!c} {prev} {next} {ongo} />
  {/if}

  {#if later && (ex.returnTo || ex.toast)}<later.Float />{/if}
  <!-- the toast's words for screen readers: a live region there from the start, so the first message is announced -->
  <p class="sr-only" role="status">{ex.toast?.text ?? ''}</p>
</div>

{#if ex.cards.length}
  {#await Promise.all([import('./ExSheet.svelte'), ex.more()]) then [{ default: ExSheet }]}<ExSheet />{/await}
{/if}

<style>
  .ex {
    --col: 600px;
    min-block-size: 100%;
    font-size: var(--text);
  }
  .skip {
    position: absolute;
    inset-inline-start: 8px;
    inset-block-start: -80px;
    z-index: 50;
    padding: 10px 14px;
    border-radius: var(--r-m);
    background: var(--ink);
    color: var(--paper);
    font-weight: 600;
    text-decoration: none;
  }
  .skip:focus {
    inset-block-start: 8px;
  }

  /* the bar: the way back to the surah, the verse, the tools; a hairline appears once the page has scrolled */
  .bar {
    position: sticky;
    inset-block-start: 0;
    z-index: 10;
    background: var(--paper);
  }
  @supports (animation-timeline: scroll()) {
    .bar {
      animation: bar-line linear both;
      animation-timeline: scroll(nearest);
      animation-range: 0 32px;
    }
    @keyframes bar-line {
      from {
        box-shadow: 0 1px 0 transparent;
      }
      to {
        box-shadow: 0 1px 0 var(--line);
      }
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bar {
      animation: none;
      box-shadow: 0 1px 0 var(--line);
    }
  }
  .bar-in {
    display: flex;
    align-items: center;
    gap: 8px;
    block-size: var(--bar);
    padding-inline: 8px;
    max-inline-size: 1400px;
    margin-inline: auto;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-block-size: 44px;
    padding-inline: 6px 12px;
    border-radius: var(--r-m);
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
  }
  .back :global(svg) {
    inline-size: 22px;
    block-size: 22px;
  }
  @media (hover: hover) {
    .back:hover {
      background: var(--wash);
    }
  }
  .back:active {
    background: var(--wash);
  }
  .bar-title {
    min-inline-size: 0;
    font-weight: 600;
    color: var(--ink-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .bar-end {
    display: flex;
    align-items: center;
    margin-inline-start: auto;
  }
  /* a 360–400 px phone: the bar's room is tightened, and «شارك» shows as its icon alone (the common share mark; the
     word stays for screen readers), so the title is shown whole even for a verse like «الآية ٢٥٥». The bookmark keeps
     its words: «أضف للمفضّلة» is what says it is not «احفظ». Below 360 px both words go (app.css) */
  @media (max-width: 400px) {
    .bar-in {
      gap: 6px;
    }
    .back {
      padding-inline: 4px 8px;
    }
    .bar-end :global(.tool) {
      padding-inline: 6px;
    }
    .share .tool-l {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  /* «أضف للمفضّلة» and «في المفضّلة» take the room of the longer, so the bar does not move when the verse is added */
  .stack {
    display: inline-grid;
  }
  .stack > span {
    grid-area: 1 / 1;
  }
  .stack > .off {
    visibility: hidden;
  }
  /* how far through the explanation you are: a 2 px line in the first ink under the bar */
  .rprog {
    position: absolute;
    inset-inline: 0;
    inset-block-end: -2px;
    block-size: 2px;
    pointer-events: none;
  }
  .rprog > i {
    display: block;
    block-size: 100%;
    inline-size: 100%;
    background: var(--ink);
    transform-origin: right;
    transform: scaleX(var(--rp, 0));
  }
  :global([dir='ltr']) .rprog > i {
    transform-origin: left;
  }

  .ex-wrap {
    max-inline-size: var(--col);
    margin-inline: auto;
    padding: 8px 20px calc(48px + var(--bbar, 0px) + var(--safe-bottom));
  }
  .ex-h1 {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    align-items: baseline;
    padding-block-start: 4px;
    font-size: calc(0.9375rem * var(--r));
    font-weight: 700;
    color: var(--ink-2);
    outline: none;
  }
  .ex-side {
    container-type: inline-size;
  }
  .side-h {
    display: none;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ink-2);
  }
  /* the verse: Digital Khatt, large; it stops growing before its widest word is wider than the column */
  .verse {
    padding-block: 4px 10px;
    font-family: var(--quran);
    font-size: min(calc(1.9375rem * var(--q)), 100cqi / 5.2);
    line-height: 2.2;
    word-spacing: var(--q-space);
    text-wrap: pretty;
  }
  .end {
    display: inline-block;
    line-height: 2.2;
  }
  /* a word with a meaning: no mark; pressed, or while its card is open, the wash */
  .hw {
    cursor: pointer;
    border-radius: var(--r-s);
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  .hw:active,
  .hw:global(.sel) {
    background: var(--wash);
  }
  /* «معاني الكلمات:» the hard words as buttons, the red dot beside each word, never under a letter */
  .hw-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding-block: 2px 14px;
  }
  .hw-h {
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
    margin-inline-end: 2px;
  }
  .hwb {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-block-size: 44px;
    padding: 4px 10px;
    border-radius: 8px;
    box-shadow: inset 0 0 0 1px var(--line);
    font-family: var(--quran);
    font-size: min(calc(1.375rem * var(--q)), 100cqi / 6);
    line-height: 1.5;
    word-spacing: var(--q-space);
    color: var(--ink);
    transition: background-color 120ms linear;
  }
  .hwb::before {
    content: '';
    inline-size: 6px;
    block-size: 6px;
    border-radius: 50%;
    background: var(--red);
    flex: none;
    transition:
      scale 240ms var(--ease-settle),
      opacity 160ms linear;
    transition-delay: calc(80ms + var(--i, 0) * 45ms);
  }
  .uninked .hwb::before {
    scale: 0;
    opacity: 0;
  }
  @media (hover: hover) {
    .hwb:hover {
      background: var(--wash);
    }
  }
  .hwb:active,
  .hwb:global(.sel) {
    background: var(--wash);
  }
  .ex :global(.mk-u) {
    transition: text-decoration-color 300ms linear 160ms;
  }
  .uninked :global(.mk-u) {
    text-decoration-color: transparent;
  }

  /* the AI line, above the summary: what wrote the wording, from which books, and how to see their words */
  .ai {
    display: flex;
    gap: 8px;
    margin-block: 6px 14px;
    font-size: calc(0.875rem * var(--r));
    line-height: 1.75;
    color: var(--ink-2);
  }
  .ai > :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    margin-block-start: 3px;
    flex: none;
  }
  .ai > div {
    min-inline-size: 0;
  }
  .ai-key {
    margin-block-start: 2px;
  }
  .ai-dots {
    margin-inline-end: 6px;
    text-decoration: underline dotted var(--red);
    text-decoration-thickness: 2px;
    text-underline-offset: 0.42em;
  }
  .ai-dots::before {
    content: '\00a0\00a0\00a0\00a0\00a0';
  }
  .fixture {
    margin-block: 4px 10px;
    padding: 0.4rem 0.75rem;
    border-radius: var(--r-s);
    background: var(--wash);
    color: var(--ink-2);
    font-size: 0.8125rem;
  }
  /* «صلتها بما قبلها»: at the top, before the summary, two lines with «المزيد» */
  .prevl {
    margin-block: 2px 12px;
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.85;
  }
  .prevl .t {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
  .prevl.open .t {
    display: block;
  }
  .prevl b {
    font-weight: 700;
  }
  .prevl .more {
    margin-block-start: 0;
    font-size: calc(0.875rem * var(--r));
  }
  .first-hint {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-block: 4px 6px;
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
  }
  .first-hint :global(svg) {
    inline-size: 18px;
    block-size: 18px;
  }
  .pending {
    margin-block: 0.75rem 1.75rem;
    padding: 1rem 1.25rem;
    border-radius: var(--r-l);
    background: var(--wash);
    color: var(--ink-2);
    font-size: 0.9375rem;
  }
  .sec {
    margin-block-start: 36px;
    --defer-size: 8rem;
  }
  /* as the sections above it (Rest.svelte): under a rule in the ink */
  .sec-h {
    margin-block-end: 2px;
    padding-block-start: 12px;
    border-block-start: 2px solid var(--ink);
    font-size: calc(1.5rem * var(--r));
    font-weight: 700;
    line-height: 1.4;
    outline: none;
  }
  .sec-sub {
    margin-block-end: 10px;
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
  }
  .sec-sub a {
    color: var(--ink);
  }
  .ex-toc {
    display: none;
  }
  .has-bbar {
    --bbar: 56px;
  }

  /* tablet: a wider measure and larger type; from 820 px, the questions beside the explanation */
  @media (min-width: 700px) {
    .ex-wrap {
      --col: 620px;
      padding-inline: 40px;
    }
    .verse {
      font-size: min(calc(2.25rem * var(--q)), 100cqi / 5.2);
    }
  }
  @media (min-width: 820px) {
    .ex-wrap {
      display: grid;
      grid-template-columns: minmax(0, 560px) 220px;
      grid-template-areas: 'head toc' 'side toc' 'main toc';
      grid-template-rows: auto auto 1fr;
      justify-content: center;
      column-gap: 32px;
      max-inline-size: none;
      padding-inline: 24px;
    }
    .ex-h1 {
      grid-area: head;
    }
    .ex-side {
      grid-area: side;
    }
    .ex-main {
      grid-area: main;
      min-inline-size: 0;
    }
    .ex-toc {
      grid-area: toc;
      display: block;
      position: sticky;
      inset-block-start: calc(var(--bar) + 12px);
      align-self: start;
      max-block-size: calc(100dvh - var(--bar) - 24px - var(--bbar, 0px));
      overflow: auto;
      padding-block-start: 8px;
    }
  }
  /* desktop: the one verse at the right, sticky; the explanation; its questions at the left, following the scroll */
  @media (min-width: 1100px) {
    .bar-in {
      padding-inline: 20px;
    }
    .has-bbar {
      --bbar: 0px;
    }
    .ex-wrap {
      grid-template-columns: 360px minmax(0, 560px) 260px;
      grid-template-areas: 'side head toc' 'side main toc';
      grid-template-rows: auto 1fr;
      column-gap: 48px;
      max-inline-size: 1440px;
    }
    .ex-side {
      position: sticky;
      inset-block-start: calc(var(--bar) + 12px);
      align-self: start;
      max-block-size: calc(100dvh - var(--bar) - 24px);
      overflow: auto;
      padding-block-start: 8px;
    }
    .side-h {
      display: block;
    }
    .verse {
      font-size: min(calc(1.5rem * var(--q)), 100cqi / 5.2);
      line-height: 2.1;
      padding-block: 6px 8px;
    }
    .hwb {
      font-size: min(calc(1.25rem * var(--q)), 100cqi / 6);
    }
  }
</style>
