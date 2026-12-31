<script lang="ts">
  // «انتقل إلى»: by surah, juz', hizb or page (spec «Navigation»).
  import { loadMeta } from '../quran/data.ts';
  import { surahs } from '../quran/surahs.ts';
  import type { Meta } from '../quran/types.ts';
  import { ar, versesCount } from '../text/arabic.ts';
  import { normaliseLoose } from '../text/normalise.ts';

  let { current, ongo }: { current: number; ongo: (key: string) => void } = $props();

  type Tab = 'surah' | 'juz' | 'hizb' | 'page';
  let tab: Tab = $state('surah');
  let filter = $state('');
  let pageNo = $state('');
  let meta = $state<Meta | null>(null);
  $effect(() => {
    if (tab !== 'surah' && !meta) void loadMeta().then((m) => (meta = m));
  });

  const shown = $derived.by(() => {
    const q = normaliseLoose(filter);
    return q ? surahs.filter((x) => normaliseLoose(x.name).includes(q) || String(x.s) === filter.trim()) : surahs;
  });

  function goPage() {
    const n = Number(pageNo.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)));
    if (meta && n >= 1 && n <= 604) ongo(meta.pageStart[String(n)]!);
  }
  const tabs: [Tab, string][] = [
    ['surah', 'السور'],
    ['juz', 'الأجزاء'],
    ['hizb', 'الأحزاب'],
    ['page', 'الصفحات'],
  ];
</script>

<div class="tabs" role="tablist" aria-label="طريقة الانتقال">
  {#each tabs as [id, label] (id)}
    <button type="button" role="tab" aria-selected={tab === id} onclick={() => (tab = id)}>{label}</button>
  {/each}
</div>

{#if tab === 'surah'}
  <input
    class="filter"
    type="search"
    placeholder="ابحث باسم السورة أو رقمها"
    value={filter}
    oninput={(e) => (filter = e.currentTarget.value)}
    aria-label="ابحث عن سورة"
  />
  <ul class="list">
    {#each shown as x (x.s)}
      <li>
        <button type="button" class="row" aria-current={x.s === current ? 'true' : undefined} onclick={() => ongo(`${x.s}:1`)}>
          <span class="num">{ar(x.s)}</span><span class="name">{x.name}</span><span class="sub">{x.type}، {versesCount(x.verses)}</span>
        </button>
      </li>
    {/each}
  </ul>
{:else if !meta}
  <p class="sub">…</p>
{:else if tab === 'juz'}
  <ul class="grid">
    {#each meta.juz as j (j.n)}<li><button type="button" class="cell" onclick={() => ongo(j.key)}>الجزء {ar(j.n)}</button></li>{/each}
  </ul>
{:else if tab === 'hizb'}
  <ul class="grid">
    {#each meta.hizb as h (h.n)}<li><button type="button" class="cell" onclick={() => ongo(h.key)}>الحزب {ar(h.n)}</button></li>{/each}
  </ul>
{:else}
  <form
    class="page-form"
    onsubmit={(e) => {
      e.preventDefault();
      goPage();
    }}
  >
    <label for="page-no">رقم الصفحة (١–٦٠٤)</label>
    <div class="page-row">
      <input id="page-no" inputmode="numeric" value={pageNo} oninput={(e) => (pageNo = e.currentTarget.value)} autocomplete="off" />
      <button type="submit" class="btn primary">انتقل</button>
    </div>
  </form>
{/if}

<style>
  .tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 0.25rem;
    padding: 0.25rem;
    margin-block-end: 0.75rem;
    border-radius: var(--r-m);
    background: var(--wash);
  }
  [role='tab'] {
    min-block-size: 40px;
    border: 0;
    border-radius: var(--r-m);
    background: none;
    color: var(--ink-2);
  }
  [role='tab'][aria-selected='true'] {
    background: var(--paper-up);
    color: var(--ink);
    font-weight: 600;
    box-shadow: var(--shadow);
  }
  .filter,
  input {
    inline-size: 100%;
    min-block-size: 44px;
    padding-inline: 0.9rem;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--paper);
  }
  .list {
    margin-block-start: 0.5rem;
  }
  .row {
    display: grid;
    grid-template-columns: 2.5rem 1fr auto;
    align-items: center;
    inline-size: 100%;
    min-block-size: 48px;
    padding-inline: 0.5rem;
    border: 0;
    border-radius: 10px;
    background: none;
    text-align: start;
  }
  .row:hover,
  .row[aria-current] {
    background: var(--wash);
  }
  .num {
    color: var(--ink-2);
    font-size: 0.875rem;
  }
  .name {
    font-weight: 600;
  }
  .sub {
    color: var(--ink-2);
    font-size: 0.8125rem;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(6.5rem, 100%), 1fr));
    gap: 0.4rem;
  }
  .cell {
    inline-size: 100%;
    min-block-size: 48px;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--paper);
  }
  .cell:hover {
    border-color: var(--ink);
  }
  .page-form {
    display: grid;
    gap: 0.5rem;
  }
  .page-row {
    display: flex;
    gap: 0.5rem;
  }
</style>
