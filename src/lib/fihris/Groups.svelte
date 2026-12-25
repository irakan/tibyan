<script lang="ts">
  // The index by device name (fihris, «أسماء الأساليب»): one folded group per name, its count on its row. Opening a
  // group loads its list (fihris/device/…), drawn 50 verses at a time; each verse lists its headings, each opening its
  // point in the explanation. (The lists of «قوائم الآيات» are fihris/Lists.svelte.)
  import { onMount, type Snippet } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import type { FihrisEntry } from '../content/fihris.ts';
  import { loadFihris } from '../quran/data.ts';
  import { parseKey } from '../quran/surahs.ts';
  import { ar, verseRef, versesCount } from '../text/arabic.ts';
  import Heading from './Heading.svelte';

  type Group = { id: string; label: string; count: number };
  let {
    kind,
    groups,
    open,
    onopen,
    about,
  }: {
    kind: 'device';
    groups: Group[];
    /** the group open when the page opens (from the address) */
    open: string | null;
    onopen: (id: string) => void;
    /** what the group is, above its verses (a device's meaning) */
    about?: Snippet<[string]>;
  } = $props();

  const STEP = 50;
  /** the groups opened so far: only their insides are drawn (a closed group's meaning would load its examples' surahs) */
  let seen = $state<Record<string, boolean>>({});
  let lists = $state<Record<string, FihrisEntry[] | 'failed'>>({});
  let shown = $state<Record<string, number>>({});

  async function load(id: string) {
    seen[id] = true;
    if (Array.isArray(lists[id])) return;
    delete lists[id];
    try {
      lists[id] = await loadFihris<FihrisEntry[]>(`${kind}/${id}.json`);
    } catch {
      lists[id] = 'failed';
    }
  }
  const href = (key: string, id?: string) => {
    const { s, a } = parseKey(key);
    return `/${s}/${a}${id ? `#${id}` : ''}`;
  };
  const rest = (n: number) => (n > STEP ? `اعرض ${ar(STEP)} أخرى` : `اعرض الـ${ar(n)} الباقية`);

  $effect(() => {
    if (open) void load(open);
  });
  // a group named by the address (a device's card links to its group) is brought into view
  onMount(() => {
    if (open) document.getElementById(`f-${open}`)?.scrollIntoView({ block: 'start' });
  });
</script>

<div class="groups">
  {#each groups as g (g.id)}
    {const list = $derived(lists[g.id])}
    {const n = $derived(shown[g.id] ?? STEP)}
    <details
      class="f-group"
      id="f-{g.id}"
      open={open === g.id}
      ontoggle={(e) => {
        if (!e.currentTarget.open) return;
        void load(g.id);
        onopen(g.id);
      }}
    >
      <summary>
        <span class="grow">{g.label}</span>
        <span class="count">{versesCount(g.count)}</span>
        <Icon name="down" />
      </summary>
      <div class="body">
        {#if seen[g.id]}
          {@render about?.(g.id)}
          {#if list === 'failed'}
            <p class="fail">تعذّر تحميل هذه القائمة. <button type="button" class="link-btn" onclick={() => load(g.id)}>جرّب مرة أخرى</button></p>
          {:else if list}
            <ul class="verses">
              {#each list.slice(0, n) as e (e.key)}
                {const v = $derived(parseKey(e.key))}
                <li>
                  <a class="ref" href={href(e.key)}>{verseRef(v.s, v.a)}</a>
                  <ul>
                    {#each e.items as x (x.id)}<li><a class="f-q" href={href(e.key, x.id)}><Heading q={x.q} /></a></li>{/each}
                  </ul>
                </li>
              {/each}
            </ul>
            {#if list.length > n}<button type="button" class="more" onclick={() => (shown[g.id] = n + STEP)}>{rest(list.length - n)}</button>{/if}
          {:else}
            <div class="wait" aria-busy="true"><span class="sk"></span><span class="sk"></span><span class="sk"></span></div>
          {/if}
        {/if}
      </div>
    </details>
  {/each}
</div>

<style>
  .groups {
    container-type: inline-size;
  }
  .f-group + .f-group {
    border-block-start: 1px solid var(--line);
  }
  .f-group {
    scroll-margin-block-start: calc(var(--bar) + 8px);
  }
  summary {
    display: flex;
    align-items: center;
    gap: 10px;
    min-block-size: 56px;
    padding: 10px 4px;
    border-radius: var(--r-s);
    font-size: 1.0625rem;
    font-weight: 700;
    list-style: none;
    cursor: pointer;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  @media (hover: hover) {
    summary:hover {
      background: var(--wash);
    }
  }
  summary .grow {
    flex: 1;
    min-inline-size: 0;
  }
  .count {
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 500;
  }
  summary :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    flex: none;
    color: var(--ink-2);
    transition: rotate 220ms var(--ease-settle);
  }
  [open] > summary :global(svg) {
    rotate: 180deg;
  }
  .body {
    padding-block-end: 12px;
  }
  .verses > li {
    padding-block: 6px;
  }
  .ref {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 700;
    text-decoration: none;
  }
  .f-q {
    display: block;
    min-block-size: 44px;
    margin-inline: -10px;
    padding: 8px 10px;
    border-radius: var(--r-s);
    color: var(--ink);
    line-height: 1.8;
    text-decoration: none;
  }
  @media (hover: hover) {
    .f-q:hover,
    .ref:hover {
      background: var(--wash);
    }
  }
  .f-q:active {
    background: var(--wash);
  }
  .fail {
    color: var(--ink-2);
  }
  .wait {
    display: grid;
    gap: 10px;
    padding-block: 8px;
  }
  .wait .sk {
    block-size: 1.2em;
  }
  .wait .sk:nth-child(2) {
    inline-size: 80%;
  }
  .wait .sk:nth-child(3) {
    inline-size: 60%;
  }
  @media (prefers-reduced-motion: reduce) {
    summary :global(svg) {
      transition: none;
    }
  }
</style>
