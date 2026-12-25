<script lang="ts">
  // Tibyan's text as one plain line (a question on home, in the fihris, in search): Quran words drawn from the Quran
  // data inside ﴿ ﴾ (D37), terms as plain words. No buttons, since it sits inside a link. The surahs a line quotes
  // must be loaded first (quranTokens tells which); until then a quote shows «…».
  import { parseTokens, quotedText, type QuranToken, type Token } from '../content/tokens.ts';
  import { peekSurah } from '../quran/data.ts';

  let { text }: { text: string } = $props();
  const flat = (list: Token[]): Token[] => list.flatMap((t) => (t.kind === 'term' ? flat(t.children) : [t]));
  // a tatweel right before a quote would stretch into the bracket
  const pieces = $derived(flat(parseTokens(text.replace(/\u0640+(?=⟦)/g, ''))));
  function words(t: QuranToken): string {
    const v = peekSurah(t.s)?.verses[t.a - 1];
    return v ? quotedText(v.words, t) : '…';
  }
</script>

{#each pieces as t, i (i)}{#if t.kind === 'text'}{t.text}{:else if t.kind === 'quran'}<span class="quran">
      <span class="orn">﴿</span>{words(t)}<span class="orn">﴾</span>
    </span>{/if}{/each}
