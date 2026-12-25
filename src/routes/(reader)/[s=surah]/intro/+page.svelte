<script lang="ts">
  import { appName } from '#lib/config.ts';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Intro from '#lib/explain/Intro.svelte';
  import { surahInfo } from '#lib/quran/surahs.ts';

  const s = $derived(Number(page.params.s));
  const close = () => (page.state.fromReader ? history.back() : goto(`/${s}`, { replace: true, reset: false }));
</script>

<svelte:head><title>عن سورة {surahInfo(s).name} · {appName}</title></svelte:head>
<svelte:window onkeydown={(e) => e.key === 'Escape' && !document.querySelector('dialog[open]') && close()} />

<Intro {s} onclose={close} />
