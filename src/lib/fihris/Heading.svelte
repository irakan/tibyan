<script lang="ts">
  // A question heading in the index: app text with its Quran words written in by the build (⟪…⟫, content/fihris.ts),
  // drawn in the Quran font between ﴿﴾, so the index needs no surah loaded to show them.
  let { q }: { q: string } = $props();
  const parts = $derived(q.split(/[⟪⟫]/).map((text, i) => ({ text, quran: i % 2 === 1 })));
</script>

{#each parts as part, i (i)}{#if part.quran}<span class="qr">﴿<span class="quran">{part.text}</span>﴾</span>{:else}{part.text}{/if}{/each}

<style>
  .qr {
    color: var(--ink-2);
  }
  /* the Quran words keep the line's step: no taller line for them (spec §4) */
  .quran {
    color: var(--ink);
    font-size: min(1.1em, 100cqi / 6.5);
    line-height: 1;
  }
</style>
