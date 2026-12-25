<script lang="ts">
  // Any page that does not exist, or that failed: in Arabic, with a way home, never the framework's English page.
  // Small on purpose: SvelteKit loads it with every first visit. Design A: the number large and quiet, then what
  // happened and the one way on.
  import { page } from '$app/state';
  import { appName } from '#lib/config.ts';
  import { ar } from '#lib/text/arabic.ts';

  const lost = $derived(page.status === 404);
  const title = $derived(lost ? 'هذه الصفحة غير موجودة' : 'تعذّر عرض هذه الصفحة');
</script>

<svelte:head><title>{title} · {appName}</title></svelte:head>

<main id="main" class="error-page">
  <p class="n" aria-hidden="true">{ar(page.status)}</p>
  <h1>{title}</h1>
  <p>{lost ? 'قد يكون الرابط ناقصًا.' : 'جرّب مرة أخرى بعد قليل.'}</p>
  <a class="btn primary" href="/">الرئيسية</a>
</main>

<style>
  .error-page {
    display: grid;
    justify-items: center;
    gap: 10px;
    max-inline-size: 32rem;
    margin: 0 auto;
    padding: 64px 20px 40px;
    text-align: center;
  }
  .n {
    color: var(--line-strong);
    font-size: 3.5rem;
    font-weight: 700;
    line-height: 1;
  }
  h1 {
    margin-block-start: 6px;
    font-size: 1.1875rem;
    font-weight: 700;
  }
  p {
    color: var(--ink-2);
    line-height: 1.7;
  }
  .btn {
    margin-block-start: 12px;
  }
</style>
