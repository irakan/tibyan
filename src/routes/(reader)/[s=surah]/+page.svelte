<script lang="ts">
  import { appName } from '#lib/config.ts';
  // The reader (drawn by the layout) holds this route's first paint: importing it here makes its code download
  // with the route's own code instead of after the layout has rendered. On an explanation URL it stays lazy.
  import '#lib/reader/Reader.svelte';
  import { page } from '$app/state';
  import { surahInfo } from '#lib/quran/surahs.ts';
</script>

<svelte:head><title>سورة {surahInfo(Number(page.params.s)).name} · {appName}</title></svelte:head>
