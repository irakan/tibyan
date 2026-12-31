<script lang="ts">
  // «أسماء الأساليب» in the index: one group per device name used in the explained verses, the most used first. A
  // group opens with what the name means (Tibyan's plain words, then the scholar's definition word for word if there
  // is one), then its places. Loaded only when this tab is shown: the names and definitions are not first-screen code.
  import DeviceDefinition from '../components/DeviceDefinition.svelte';
  import DevicePlain from '../components/DevicePlain.svelte';
  import { deviceById, devices, type DeviceId } from '../content/devices.ts';
  import Groups from './Groups.svelte';

  let { counts, open, onopen }: { counts: Partial<Record<DeviceId, number>>; open: string | null; onopen: (id: string) => void } = $props();
  const groups = $derived(
    devices
      .filter((d) => counts[d.id])
      .map((d) => ({ id: d.id, label: d.label, count: counts[d.id]! }))
      .toSorted((x, y) => y.count - x.count),
  );
</script>

<p class="note">
  يُذكر اسم الأسلوب حيث يسمّيه العالم في النص المنقول، إلا «مناسبة ختام الآية» و«اختيار اللفظ»، فهما اسمان لما يسأل عنه السؤال. وشرح الاسم بعبارة الذكاء
  الاصطناعي، وتحته تعريفه من كلام العلماء بحروفه إن وُجد.
</p>
{#if groups.length}
  <Groups kind="device" {groups} {open} {onopen}>
    {#snippet about(id)}
      {const d = $derived(deviceById.get(id as DeviceId))}
      {#if d}
        <div class="about">
          <DevicePlain device={d} />
          <DeviceDefinition device={d} />
        </div>
      {/if}
    {/snippet}
  </Groups>
{:else}
  <p class="note">لم تُجمع أسماء الأساليب في الآيات المشروحة بعد.</p>
{/if}

<style>
  .note {
    margin-block: 6px 10px;
    color: var(--ink-2);
    font-size: 0.875rem;
    line-height: 1.8;
  }
  .about {
    margin-block: 2px 8px;
    padding: 12px 14px 2px;
    border-radius: var(--r-m);
    background: var(--wash);
  }
</style>
