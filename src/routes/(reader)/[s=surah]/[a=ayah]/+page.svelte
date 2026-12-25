<script lang="ts">
  import { appName } from '#lib/config.ts';
  // The explanation of one verse (its own URL: Back returns to the mushaf at the same spot).
  import { page } from '$app/state';
  import { untrack } from 'svelte';
  import { afterContent } from '#lib/ready.ts';
  import Explanation from '#lib/explain/Explanation.svelte';
  import { closeExplanation, moveExplanation } from '#lib/reader/nav.ts';
  import { isVerse } from '#lib/quran/surahs.ts';
  import { settings } from '#lib/settings.svelte.ts';
  import { verseRef } from '#lib/text/arabic.ts';

  /** the reading place: not needed for the first frame, so not in its code (once loaded, used at once) */
  let pos: typeof import('#lib/user/position.ts') | null = null;
  const position = async () => (pos ??= await import('#lib/user/position.ts'));
  const s = $derived(Number(page.params.s));
  const a = $derived(Number(page.params.a));
  let opener: Element | null = null;

  // Reading through explanations moves the reading place too (D11), and marks the verse for the reader: as soon
  // as a verse is opened (on the first verse of a visit, once its explanation is drawn), so a reader who moves on
  // and closes at once (Escape, Back) finds the reader at that verse. Not for a verse reached by following a related one («تابع القراءة»
  // comes back to the verse that led there).
  $effect.pre(() => {
    if (!isVerse(s, a) || page.state.from) return;
    const [vs, va, view] = [s, a, untrack(() => settings.view)];
    if (pos) pos.saveExplained(vs, va, view);
    // opened from the reader, the module is already there: saved at once, so a quick Back still shades the verse
    else if (untrack(() => page.state.fromReader)) void position().then((m) => m.saveExplained(vs, va, view));
    else afterContent(() => void position().then((m) => m.saveExplained(vs, va, view)));
  });

  // Closing returns focus to the reader at the verse it now shows: the last verse explained (its link in the flowing
  // view, its number on a mushaf page; after reading on, the reader comes back to it), else what opened the
  // explanation (each verse focuses its own
  // heading: ExplainBody). In the next frame: until the layout has let go of the panel, the reader is hidden and
  // inert, and refuses focus.
  $effect.pre(() => {
    opener ??= document.activeElement;
    return () => {
      const el = opener;
      requestAnimationFrame(async () => {
        const last = (await position()).readExplained();
        const numbers = last
          ? document.querySelectorAll<HTMLElement>(`.reader a.v[data-v="${last.s}:${last.a}"], .reader button.n[data-w^="${last.s}:${last.a}:"]`)
          : [];
        const shown = [...numbers].find((b) => b.checkVisibility());
        const to = shown ?? (el instanceof HTMLElement && el.isConnected ? el : null);
        to?.focus({ preventScroll: true });
      });
    };
  });

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) closeExplanation(s, a, page.state);
  }
</script>

<svelte:head><title>{isVerse(s, a) ? verseRef(s, a) : 'آية غير موجودة'} · {appName}</title></svelte:head>
<svelte:window onkeydown={onkey} />

{#if isVerse(s, a)}
  <Explanation {s} {a} onclose={() => closeExplanation(s, a, page.state)} ongo={(v) => moveExplanation(v.s, v.a, page.state)} />
{:else}
  <p style="padding: 2rem">لا توجد هذه الآية. <a href="/{s}">العودة إلى السورة</a></p>
{/if}
