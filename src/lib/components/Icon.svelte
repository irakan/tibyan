<script lang="ts">
  // One icon of the set (src/lib/icons.ts), in the text's colour: a <use> of its symbol in the page's sprite, so
  // no page's code carries icon drawings. `filled` is the bookmark's saved state.
  import type { IconName } from '../icons.ts';

  let { name, filled = false }: { name: IconName; filled?: boolean } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
  <use href="#i-{filled && name === 'bookmark' ? 'bookmarked' : name}" />
</svg>
