<script lang="ts">
  // A surah's introduction (content/surahs/{s}.json): its points render like a verse's, with the same AI line and
  // the same drill-down to the original texts (content/sources/{s}/intro.json). Without a ready file, the originals.
  // Design A: the bar's way back to the surah, the surah's facts, the first two questions open, and «اقرأ السورة».
  import AppBar from '../components/AppBar.svelte';
  import Icon from '../components/Icon.svelte';
  import { loadIntro, loadIntroSources } from '../quran/data.ts';
  import { surahInfo } from '../quran/surahs.ts';
  import { ar } from '../text/arabic.ts';
  import { AI_LINE } from '../content/ai-line.ts';
  import { introContent } from './intro.ts';
  import { foreignCites, quotedSurahs } from './model.ts';
  import { loadSegments } from './sources.ts';
  import { loadSurah } from '../quran/data.ts';
  import { quranFont } from '../ready.ts';
  import { settled } from '../settled.svelte.ts';
  import IntroBody from './IntroBody.svelte';
  import { Explain } from './state.svelte.ts';

  let { s, onclose }: { s: number; onclose: () => void } = $props();
  const info = $derived(surahInfo(s));
  /** the bar's way back and «اقرأ السورة»: back to the reader where it was (history.back when it was the screen before) */
  function back(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onclose();
  }

  async function load(n: number): Promise<Explain> {
    const [intro, sources] = await Promise.all([loadIntro(n), loadIntroSources(n)]);
    const content = intro?.status === 'ready' ? introContent(intro) : null;
    const own = sources?.segments ?? [];
    const [elsewhere] = await Promise.all([
      content ? loadSegments(foreignCites(content, new Map(own.map((x) => [x.id, x])))) : [],
      ...(content ? quotedSurahs(content) : []).map((q) => loadSurah(q)),
    ]);
    await quranFont();
    return new Explain(n, 0, content, own, [], elsewhere);
  }
  let attempt = $state(0);
  const job = $derived((void attempt, load(s)));
  const got = settled(() => job);
  /** the error message's code, fetched only when it is needed: no screen pays for it up front */
  const errorCode = settled(() => (got.current.failed ? import('../components/LoadError.svelte') : null));
</script>

<article class="intro" aria-labelledby="in-title">
  <AppBar back={{ href: `/${s}`, label: info.name, aria: `العودة إلى سورة ${info.name}`, onclick: back }} title="عن السورة" />
  <div class="page">
    <h1 id="in-title" tabindex="-1">عن سورة {info.name}</h1>
    <dl class="facts">
      <div>
        <dt>نزولها</dt>
        <dd>{info.type}: <span class="quiet">{info.type === 'مكية' ? 'نزلت قبل الهجرة' : 'نزلت بعد الهجرة'}</span></dd>
      </div>
      <div>
        <dt>آياتها</dt>
        <dd>{ar(info.verses)}</dd>
      </div>
      <div>
        <dt>ترتيبها في المصحف</dt>
        <dd>{ar(info.s)}</dd>
      </div>
      <div>
        <dt>الصفحات</dt>
        <dd>{info.pages[0] === info.pages[1] ? ar(info.pages[0]) : `${ar(info.pages[0])}–${ar(info.pages[1])}`}</dd>
      </div>
    </dl>
    {#if got.current.done}
      {const ex = $derived(got.current.value)}
      {#key ex}<IntroBody {ex} label={ex.content ? AI_LINE : ''} />{/key}
      <div class="step"><a class="btn primary" href="/{s}" onclick={back}>اقرأ السورة<Icon name="next" /></a></div>
    {:else if got.current.failed}
      {#if errorCode.current.done}
        {const LoadError = $derived(errorCode.current.value.default)}
        <LoadError err={got.current.error} offline="هذه الصفحة غير محفوظة على الجهاز، وتحتاج إلى اتصال." failed="تعذّر عرض الصفحة." onretry={() => attempt++} />
      {/if}
    {:else}
      <div class="wait" aria-busy="true">
        {#each [94, 100, 72] as w, i (i)}<div class="sk" style:inline-size="{w}%"></div>{/each}
      </div>
    {/if}
  </div>
</article>

<style>
  /* a page over the reader at every width (design A): a reading measure, centred */
  .page {
    max-inline-size: 620px;
    margin-inline: auto;
    padding: 8px 20px calc(5rem + var(--safe-bottom));
    font-size: var(--text);
  }
  h1 {
    font-size: calc(1.5rem * var(--r));
    font-weight: 700;
    line-height: 1.5;
    outline: none;
  }
  .facts {
    display: grid;
    /* two columns that share the width, never wider than it (the largest text, a zoomed phone) */
    grid-template-columns: repeat(2, minmax(0, max-content));
    justify-content: start;
    gap: 6px 24px;
    margin-block: 10px 18px;
  }
  .facts dt {
    font-size: calc(0.8125rem * var(--r));
    color: var(--ink-2);
  }
  .facts dd {
    font-size: calc(1.0625rem * var(--r));
    font-weight: 700;
  }
  .facts .quiet {
    font-size: calc(0.875rem * var(--r));
    font-weight: 500;
  }
  .wait {
    display: grid;
    gap: 14px;
    padding-block: 12px;
  }
  .wait .sk {
    block-size: 1.1rem;
  }
  .step {
    display: flex;
    margin-block-start: 28px;
  }
  @media (min-width: 700px) {
    .page {
      padding-inline: 40px;
    }
  }
</style>
