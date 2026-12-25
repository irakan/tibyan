<script lang="ts">
  // The device names a «ما قاله العلماء في ألفاظ الآية» answer is labelled with (D64, D68): the app's classification, after the
  // answer, which never needs it (D75). Each name has the red dotted line: a tap opens what it is, in plain words
  // first, then a scholar's definition, and its other verses in «الفهرس». Loaded only for answers that have names.
  import { deviceById, type DeviceId } from '../content/devices.ts';
  import { andSplit } from '../text/lists.ts';
  import { useExplain } from './state.svelte.ts';

  let { ids }: { ids: DeviceId[] } = $props();
  const ex = useExplain();
  const list = $derived(ids.flatMap((id) => deviceById.get(id) ?? []));
</script>

<p class="devices">
  <span class="dev-h">اسم الأسلوب عند العلماء:</span>
  {#each list as d, i (d.id)}{const [lead, waw] = $derived(andSplit(i, list.length))}{lead}<span class="and">
      {waw}<button type="button" class="dev mk-u" aria-haspopup="dialog" onclick={(e) => ex.show({ kind: 'device', id: d.id }, e.currentTarget)}>
        {d.label}
      </button>
    </span>{/each}
</p>

<style>
  .devices {
    font-size: calc(0.875rem * var(--r));
    line-height: 2.75;
    color: var(--ink-2);
  }
  .dev {
    color: var(--ink);
    font-weight: 500;
  }
</style>
