<script lang="ts">
  // The contents, from 820 px (spec §7, UX 14): the sections, and the questions under each; the one being read in
  // the first ink, following the scroll (ExScroll.svelte), as Wikipedia's sticky contents do. Each entry is a jump,
  // which opens a closed question and moves focus to it.
  import Icon from '../components/Icon.svelte';
  import { ar } from '../text/arabic.ts';
  import { jump } from './fold.ts';
  import { HEADINGS } from './glance.ts';
  import { order } from './point.ts';
  import Rich from './Rich.svelte';
  import { useExplain } from './state.svelte.ts';

  const ex = useExplain();
  const c = ex.content!;
  const sections = (
    [
      ['points', 'p', 'meaning', c.points],
      ['lessons', 'l', 'lessons', c.lessons],
      ['eloquence', 'e', 'eloquence', c.eloquence],
    ] as const
  ).filter((x) => x[3].length);
  const more = [
    ['h-words', 'معاني الكلمات', 'words', c.hardWords.length],
    ['h-links', 'آيات استشهد بها العلماء', 'links', c.connections.verses.length],
    ['h-originals', 'نصوص الكتب', 'book', ex.segments.length],
  ] as const;

  function go(e: MouseEvent, id: string) {
    e.preventDefault();
    void jump(ex, id);
  }
</script>

<p class="toc-h">في هذه الآية</p>
<ul>
  {#each sections as [id, prefix, icon, list] (id)}
    <li>
      <a class="toc-s" href="#h-{id}" onclick={(e) => go(e, `h-${id}`)}>
        <Icon name={icon} /><span>{HEADINGS[id]}</span><span class="n">{ar(list.length)}</span>
      </a>
      <ul>
        {#each order(list) as i (i)}
          <li>
            <a
              href="#{prefix}{i}"
              class={{ on: ex.at === `${prefix}${i}` }}
              aria-current={ex.at === `${prefix}${i}` ? 'location' : undefined}
              onclick={(e) => go(e, `${prefix}${i}`)}
            >
              <Rich text={list[i]!.q} plain />
            </a>
          </li>
        {/each}
      </ul>
    </li>
  {/each}
  {#each more as [target, label, icon, n] (target)}
    {#if n}<li><a class="toc-s" href="#{target}" onclick={(e) => go(e, target)}><Icon name={icon} /><span>{label}</span></a></li>{/if}
  {/each}
</ul>

<style>
  .toc-h {
    margin-block-end: 4px;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--ink-2);
  }
  .toc-s {
    display: flex;
    align-items: center;
    gap: 8px;
    min-block-size: 44px;
    padding-inline: 8px;
    border-radius: var(--r-s);
    font-size: 0.9375rem;
    font-weight: 700;
    text-decoration: none;
  }
  .toc-s :global(svg) {
    inline-size: 18px;
    block-size: 18px;
    color: var(--ink-2);
    flex: none;
  }
  .n {
    margin-inline-start: auto;
    font-weight: 500;
    font-size: 0.8125rem;
    color: var(--ink-2);
  }
  ul ul a {
    display: block;
    padding-block: 6px;
    padding-inline: 34px 8px;
    border-radius: var(--r-s);
    font-size: 0.8125rem;
    line-height: 1.6;
    color: var(--ink-2);
    text-decoration: none;
  }
  ul ul a :global(.dk) {
    line-height: 1;
  }
  @media (hover: hover) {
    a:hover {
      background: var(--wash);
      color: var(--ink);
    }
  }
  /* the question being read: a straight rule at its start edge */
  a.on {
    color: var(--ink);
    font-weight: 700;
    border-radius: 0;
    box-shadow: inset -2px 0 0 var(--ink);
  }
  :global([dir='ltr']) a.on {
    box-shadow: inset 2px 0 0 var(--ink);
  }
</style>
