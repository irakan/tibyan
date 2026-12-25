<script lang="ts">
  // What floats at the foot of an explanation for a moment: «العودة إلى الجملة» after a jump into the book's text, and
  // a short note («سُجّلت · تراجع»). Loaded the first time either is needed.
  import Icon from '../components/Icon.svelte';
  import { useExplain } from './state.svelte.ts';
  import { back } from './view.ts';

  const ex = useExplain();
</script>

{#if ex.returnTo}
  <button type="button" class="back-chip" onclick={() => back(ex)}><Icon name="backward" />العودة إلى الجملة</button>
{/if}
{#if ex.toast}
  <!-- announced by the page's own live region (ExplainBody), there before the toast is -->
  <div class="toast">
    <span class="grow">{ex.toast.text}</span>
    {#if ex.toast.undo}<button type="button" class="btn text" onclick={() => ex.toast?.undo?.()}>تراجع</button>{/if}
  </div>
{/if}

<style>
  /* «العودة إلى الجملة»: after a jump into the book's text, the way back to the sentence you came from */
  .back-chip {
    position: fixed;
    z-index: 13;
    inset-inline-start: 50%;
    translate: 50% 0;
    inset-block-end: calc(16px + var(--bbar, 0px) + var(--player, 0px) + var(--safe-bottom));
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-block-size: 44px;
    padding-inline: 14px 16px;
    border-radius: var(--r-m);
    background: var(--ink);
    color: var(--paper);
    font-size: 0.9375rem;
    font-weight: 600;
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
  }
  :global([dir='ltr']) .back-chip {
    translate: -50% 0;
  }
  .back-chip :global(svg) {
    inline-size: 20px;
    block-size: 20px;
  }
  @media (forced-colors: active) {
    .back-chip {
      border: 1px solid ButtonText;
    }
  }
</style>
