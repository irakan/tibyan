<script lang="ts">
  // The explanation of one verse, in the order of the spec («Explanation panel»). Unprepared verses (no file,
  // or status «originals») show the scholars' texts with the note «لم يُعدّ الشرح بعد» (D12). So does a verse
  // whose explanation file is broken (does not parse, or fails to render): never an error page.
  import { loadContent, loadFile, loadHardWords, loadSources, loadSurah } from '../quran/data.ts';
  import Body from './ExplainBody.svelte';
  import { firstSurahs, foreignCites, quotedSurahs } from './model.ts';
  import { loadSegments } from './sources.ts';
  import { Explain } from './state.svelte.ts';
  import { quranFont } from '../ready.ts';
  import type { HardWord, Segment, VerseContent } from '../content/schema.ts';

  let { s, a, onclose, ongo }: { s: number; a: number; onclose: () => void; ongo: (v: { s: number; a: number }) => void } = $props();

  const broken = (e: unknown) => (e instanceof SyntaxError ? null : Promise.reject(e));

  async function load(vs: number, va: number): Promise<Explain> {
    // the surah's hard-word list (150 KB for al-Baqara) is waited for only by a verse whose file does not carry
    // its own hard words (finalize.ts copies them into every verse file): an unprepared verse
    const hard = loadHardWords(vs);
    hard.catch(() => {}); // not waited for when the verse has its own: its failure is then nobody's
    const [content, sources] = await Promise.all([loadContent(vs, va).catch(broken), loadSources(vs, va), loadSurah(vs)]);
    const own = sources?.segments ?? [];
    const hardWords = (Array.isArray(content?.hardWords) && content.hardWords.length ? content.hardWords : (await hard)[`${vs}:${va}`]) ?? [];
    try {
      return await prepared(vs, va, content?.status === 'ready' ? content : null, own, hardWords);
    } catch {
      return new Explain(vs, va, null, own, hardWords);
    }
  }

  async function prepared(vs: number, va: number, ready: VerseContent | null, own: Segment[], hardWords: HardWord[]): Promise<Explain> {
    // the surahs the first frame quotes, and no more: a long explanation can quote fifteen surahs, and none of the
    // others is on its first screen. One that cannot be had (offline, missing) shows «…» for its words.
    await Promise.allSettled((ready ? firstSurahs(ready) : []).map((n) => loadSurah(n)));
    await quranFont();
    const ex = new Explain(vs, va, ready, own, hardWords);
    if (ready) {
      let more: Promise<void> | null = null;
      // with the sections: the texts they cite from other verses, the surahs they quote, and the verse's lists
      // (content/lists.ts), so the who line of a story, the lists line and the list bar come with them
      ex.more = () =>
        (more ??= Promise.all([
          loadSegments(foreignCites(ready, new Map(own.map((x) => [x.id, x])))).then((list) => ex.addElsewhere(list)),
          Promise.allSettled(quotedSurahs(ready).map((n) => loadSurah(n))),
          loadFile<Explain['lists']>(`fihris/verse-lists/${vs}-${va}`).then(
            (l) => (ex.lists = l),
            () => {},
          ),
        ]).then(() => undefined));
    }
    return ex;
  }

  const job = $derived(load(s, a));
  let attempt = $state(0);
  const retry = $derived(attempt ? load(s, a) : null);
</script>

{#await retry ?? job}
  <div class="state" aria-busy="true">
    <div class="skeleton" style="inline-size: 40%"></div>
    <div class="skeleton tall"></div>
    <div class="skeleton"></div>
    <div class="skeleton" style="inline-size: 85%"></div>
  </div>
{:then ex}
  {#key ex}
    <svelte:boundary>
      <Body {ex} {onclose} {ongo} />
      {#snippet failed()}<Body ex={new Explain(ex.s, ex.a, null, ex.segments, ex.hardWords)} {onclose} {ongo} />{/snippet}
    </svelte:boundary>
  {/key}
{:catch err}
  <!-- loaded only when needed: no screen pays for its error message up front -->
  {#await import('../components/LoadError.svelte') then { default: LoadError }}
    <LoadError
      {err}
      offline="شرح هذه الآية غير محفوظ على الجهاز، ويحتاج إلى اتصال."
      failed="لم يكتمل تحميل الشرح. جرّب مرة أخرى، فإن تكرر فارجع إلى السورة."
      onretry={() => attempt++}
    />
  {/await}
{/await}

<style>
  .state {
    padding: 1.5rem 1.25rem;
    display: grid;
    gap: 1rem;
    justify-items: start;
  }
  .skeleton {
    block-size: 1.1rem;
    inline-size: 100%;
    border-radius: 6px;
    background: var(--wash);
  }
  .skeleton.tall {
    block-size: 6rem;
  }
</style>
