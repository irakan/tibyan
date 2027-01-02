<script lang="ts">
  // A short layer (word card, term card, reciter picker, navigation): a modal <dialog>, so focus is trapped
  // and restored by the browser, Escape and Android Back close it (close watchers), and the page behind is inert.
  // A sheet with cards on top of one another (`onback`) steps back one card on Escape and Back, as its «رجوع» does.
  // (Chrome lets a page keep its dialog open on Back only once per tap: a second Back with no tap between closes it.)
  // A bottom sheet on phones, a centred card on wide screens. Tapping outside closes it. A sheet with a foot
  // («رجوع»، «إغلاق» in thumb reach, design A) has no close button at its head; focus starts at its title.
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let {
    open = $bindable(false),
    title,
    children,
    foot,
    wide = false,
    tall = false,
    onback,
  }: {
    open: boolean;
    title: string;
    children: Snippet;
    /** buttons pinned at the sheet's foot, in thumb reach */
    foot?: Snippet;
    wide?: boolean;
    /** a long list: up to 90% of the screen's height */
    tall?: boolean;
    /** Escape or Back: true when the sheet stepped back inside itself, so it stays open */
    onback?: () => boolean;
  } = $props();
  let dialog: HTMLDialogElement;

  $effect(() => {
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  });

  function cancel(e: Event) {
    if (onback?.()) e.preventDefault();
  }
  function outside(e: MouseEvent) {
    if (e.target === dialog) dialog.close();
  }
</script>

<dialog bind:this={dialog} class={{ wide, tall }} aria-label={title} onclose={() => (open = false)} oncancel={cancel} onclick={outside}>
  {#if open}
    <div class="body">
      <div class={['head', { bare: !!foot }]}>
        {#if foot}
          <!-- svelte-ignore a11y_autofocus -->
          <h2 tabindex="-1" autofocus>{title}</h2>
        {:else}
          <h2>{title}</h2>
          <button type="button" class="tool close" onclick={() => dialog.close()}><Icon name="close" /><span>إغلاق</span></button>
        {/if}
      </div>
      {@render children()}
    </div>
    {#if foot}<div class="foot">{@render foot()}</div>{/if}
  {/if}
</dialog>

<style>
  /* a panel over the page, opened from what was tapped: raised paper, small corners, a hairline edge by day and a
     --line-strong edge at night (a shadow is lost on a dark ground) */
  dialog {
    inline-size: min(100%, 35rem);
    max-inline-size: 100%;
    max-block-size: min(85dvh, 44rem);
    margin: auto auto 0;
    padding: 0;
    border: 0;
    border-start-start-radius: var(--r-l);
    border-start-end-radius: var(--r-l);
    background: var(--paper-up);
    color: var(--ink);
    box-shadow: var(--shadow-up);
    overscroll-behavior: contain;
  }
  dialog.wide {
    inline-size: min(100%, 40rem);
  }
  dialog.tall {
    max-block-size: 90dvh;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.18);
  }
  :global([data-theme='dark']) dialog::backdrop {
    background: rgb(0 0 0 / 0.42);
  }
  dialog[open] {
    animation: rise 340ms var(--ease-spatial);
  }
  @keyframes rise {
    from {
      translate: 0 100%;
    }
  }
  @media (min-width: 40rem) {
    dialog {
      margin: auto;
      border-radius: var(--r-l);
      box-shadow: var(--shadow);
    }
    dialog[open] {
      animation: appear 200ms linear;
    }
    @keyframes appear {
      from {
        opacity: 0;
      }
    }
  }
  @media (forced-colors: active) {
    dialog {
      border: 1px solid CanvasText;
    }
  }
  .body {
    container-type: inline-size;
    padding: 0.5rem 1.25rem calc(1.25rem + var(--safe-bottom));
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    position: sticky;
    inset-block-start: 0;
    background: var(--paper-up);
    padding-block: 0.375rem;
    z-index: 1;
  }
  .body:has(+ .foot) {
    padding-block-end: 0.5rem;
  }
  .foot {
    position: sticky;
    inset-block-end: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px 1.25rem calc(14px + var(--safe-bottom));
    background: var(--paper-up);
  }
  .foot > :global(.btn) {
    flex: 1;
  }
  .close {
    flex: none;
    margin-inline-end: -8px;
  }
  .head.bare {
    padding-block: 10px 2px;
  }
  h2:focus {
    outline: none;
  }
  h2 {
    font-size: calc(1.125rem * var(--r));
    font-weight: 700;
    line-height: 1.5;
  }
</style>
