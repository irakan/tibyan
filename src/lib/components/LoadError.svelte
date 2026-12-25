<script lang="ts">
  // Why a screen could not load, in plain Arabic, with the one thing to do about it: try again, or, when the
  // site's sign-in has expired, reload (which leads to the sign-in page; the app's own «offline» would be wrong).
  // Design A's error state: said in the first ink beside a solid bar, never in red; offline also says that what is
  // opened once is kept, so the reader knows it will not happen again for this page.
  import { OfflineError, SignInError } from '../quran/data.ts';
  import Icon from './Icon.svelte';

  let { err, offline, failed, onretry }: { err: unknown; offline: string; failed: string; onretry: () => void } = $props();
  const signIn = $derived(err instanceof SignInError);
  const off = $derived(!signIn && err instanceof OfflineError);
</script>

<div class="state err load-error" role="alert">
  {#if off}<Icon name="offline" />{/if}
  <h2>{signIn ? 'انتهت جلسة الدخول إلى الموقع.' : off ? offline : failed}</h2>
  <p>
    {signIn
      ? 'أعد التحميل لتسجيل الدخول من جديد.'
      : off
        ? 'يُحفظ على الجهاز كل ما تفتحه، فيعمل بعد ذلك دون اتصال.'
        : 'جرّب مرة أخرى، فإن تكرر فارجع إلى الرئيسية.'}
  </p>
  <button type="button" class="btn primary" onclick={signIn ? () => location.reload() : onretry}>{signIn ? 'أعد التحميل' : 'جرّب مرة أخرى'}</button>
</div>

<style>
  .load-error {
    margin-block: 18px;
  }
  .load-error > :global(svg) {
    display: block;
    margin-block-end: 8px;
  }
</style>
