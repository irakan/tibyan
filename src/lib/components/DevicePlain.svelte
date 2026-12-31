<script lang="ts">
  // What a rhetorical device is, in Tibyan's plain words (D75), with its example from al-Fatiha or al-Baqara. The
  // example's Quran words load with their surah; until then (or offline) the sentence shows with the verse refs only.
  import Rich from '../explain/Rich.svelte';
  import { parseTokens } from '../content/tokens.ts';
  import { loadSurah } from '../quran/data.ts';
  import type { Device } from '../content/devices.ts';
  import { settled } from '../settled.svelte.ts';

  let { device }: { device: Device } = $props();
  const surahs = $derived([...new Set(parseTokens(device.plain).flatMap((t) => (t.kind === 'quran' ? [t.s] : [])))]);
  const ready = $derived(Promise.all(surahs.map((s) => loadSurah(s))));
  const got = settled(() => ready);
</script>

{#if got.current.done || got.current.failed}
  <p class="plain"><Rich text={device.plain} plain /></p>
{:else}
  <p class="plain" aria-busy="true"></p>
{/if}

<style>
  .plain {
    margin-block-end: 0.75rem;
    line-height: 1.9;
  }
  .plain:empty {
    min-block-size: 3.8em;
  }
</style>
