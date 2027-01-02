<script lang="ts">
  import { appName } from '#lib/config.ts';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import Intro from '#lib/explain/Intro.svelte';
  import { held } from '#lib/nav/back.ts';
  import { surahInfo } from '#lib/quran/surahs.ts';

  const s = $derived(Number(page.params.s));
  /** «اقرأ السورة» (and the bar, opened from outside the app): to the reader */
  const close = () => (page.state.fromReader ? history.back() : goto(`/${s}`, { replace: true, reset: false, state: held(), persistState: true }));
  /** Escape: like the bar's way back, to the screen the introduction was opened from */
  const escape = () => (page.state.opener ? history.back() : close());
</script>

<svelte:head><title>عن سورة {surahInfo(s).name} · {appName}</title></svelte:head>
<svelte:window onkeydown={(e) => e.key === 'Escape' && !document.querySelector('dialog[open]') && escape()} />

<Intro {s} onclose={close} />
