<script lang="ts">
  // What a rhetorical device is, in a scholar's words (devices.ts): who says it, in which book and on which page,
  // then the quote as printed. Nothing when the library has no definition for it: the label shows alone.
  import { bookById } from '../content/books.ts';
  import type { Device } from '../content/devices.ts';
  import { volPage } from '../text/arabic.ts';

  let { device }: { device: Device } = $props();
  const def = $derived(device.definition);
  const book = $derived(def ? bookById.get(def.book) : undefined);
</script>

{#if def && book}
  <figure class="definition">
    <figcaption>تعريفه عند {book.by ?? book.author}، في «{book.title}»، {volPage(undefined, def.page)}:</figcaption>
    <blockquote>{def.quote}</blockquote>
  </figure>
{/if}

<style>
  .definition {
    margin-block: 0 1rem;
  }
  figcaption {
    color: var(--ink-2);
    font-size: 0.9em;
  }
  blockquote {
    margin-block-start: 0.35rem;
    padding-inline-start: 0.85rem;
    border-inline-start: 3px solid var(--line);
    line-height: 1.9;
  }
</style>
