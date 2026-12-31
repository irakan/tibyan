<script lang="ts">
  // AI text with its inline tokens (D37): Quran words drawn from the Quran data inside ﴿ ﴾, terms as buttons with
  // the red dotted line (the only buttons inside a sentence, spec §8), and the names the writer marked, dotted where
  // the page shows them first (names.ts: people, groups of people, places). A scholar's words quoted after «قال …:» keep the scholars' face (spec §3).
  import { parseTokens, plainText, quotedText, type Token } from '../content/tokens.ts';
  import { peekSurah } from '../quran/data.ts';
  import { verseRef } from '../text/arabic.ts';
  import { useExplain } from './state.svelte.ts';
  import { scholarRanges, untatweel } from './text.ts';

  /**
   * plain: no buttons and no dotted names, where a control may not hold another (a question's <summary>) or the
   * text is a label; sid: the sentence's id, to dot the names first seen in it
   */
  let { text, plain = false, sid = '' }: { text: string; plain?: boolean; sid?: string } = $props();
  const ex = useExplain();
  const tokens = $derived(parseTokens(untatweel(text)));
  /** the names first seen in this sentence, each dotted once (its first occurrence here) */
  const firsts = $derived(!plain && sid && ex?.people ? ex.sights.get(sid) : undefined);

  type Piece = { text: string; sch?: true; person?: string };
  /**
   * Each top-level text run and name, cut where a scholar's words are quoted. A name is a mark the writer made
   * (⟦n:id⟧…⟦/n⟧, D92), dotted where the page shows it first; the quotes are found across the whole sentence, so a
   * name inside a scholar's words keeps the scholars' face.
   */
  const split = $derived.by(() => {
    const out = new Map<Token, Piece[]>();
    const used = new Set<string>();
    // the sentence's own words in order, a Quran token or a term standing as one sign, to find the quotes in
    const flat = tokens.map((t) => (t.kind === 'text' ? t.text : t.kind === 'name' ? plainText(t.children) : '\ufffc')).join('');
    const quoted = plain ? [] : scholarRanges(flat);
    let at = 0;
    for (const t of tokens) {
      const text = t.kind === 'text' ? t.text : t.kind === 'name' ? plainText(t.children) : '\ufffc';
      const from = at;
      at += text.length;
      if (t.kind !== 'text' && t.kind !== 'name') continue;
      let person: string | undefined;
      if (t.kind === 'name' && firsts?.has(t.id) && !used.has(t.id)) {
        used.add(t.id);
        person = t.id;
      }
      // cut at every quote edge inside this run
      const cuts = [0, ...quoted.flatMap(([a, b]) => [a - from, b - from]).filter((x) => x > 0 && x < text.length), text.length];
      const list: Piece[] = [];
      for (let k = 0; k + 1 < cuts.length; k++) {
        const piece = text.slice(cuts[k], cuts[k + 1]);
        const mid = from + cuts[k]!;
        const sch = quoted.some(([a, b]) => mid >= a && mid < b) ? (true as const) : undefined;
        if (piece) list.push({ text: piece, sch, person });
      }
      out.set(t, list);
    }
    return out;
  });

  function words(t: Extract<Token, { kind: 'quran' }>): string {
    const v = peekSurah(t.s)?.verses[t.a - 1];
    return v ? quotedText(v.words, t) : '…';
  }
</script>

{#snippet run(list: Token[])}
  {#each list as t, i (i)}
    {#if t.kind === 'text' || t.kind === 'name'}{#each split.get(t) ?? [{ text: t.kind === 'text' ? t.text : plainText(t.children) } as Piece] as p, j (j)}{#if p.person}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><span
            class={['pn', 'mk-u', { sch: p.sch }]}
            onclick={(e) => {
              e.stopPropagation();
              ex.show(ex.people!.card(p.person!, p.text), e.currentTarget);
            }}
          >
            {p.text}
          </span>{:else if p.sch}<q class="sch">{p.text}</q>{:else}{p.text}{/if}{/each}{:else if t.kind === 'quran'}{const w = $derived(words(t))}<span
        class={['qr', { nw: w.split(' ').length <= 4 }]}
      >
        <span class="orn">﴿</span><span class="dk" lang="ar">{w}</span><span class="orn">﴾</span>
      </span>{#if t.s !== ex?.s || t.a !== ex?.a}<span class="ref">{` [${verseRef(t.s, t.a)}]`}</span>{/if}{:else if plain}{@render run(
        t.children,
      )}{:else}<button
        type="button"
        class="term mk-u"
        aria-haspopup="dialog"
        onclick={(e) => {
          e.stopPropagation();
          const term = ex?.term(t.id);
          if (term && ex) ex.show({ kind: 'term', term }, e.currentTarget);
        }}
      >
        {@render run(t.children)}
      </button>{/if}
  {/each}
{/snippet}

{@render run(tokens)}

<style>
  /* Allah's words inside our sentence: the full ink (the sentence around them is a step softer, --ink-own), Digital
     Khatt at --q-quote with its own word spacing, inside ﴿ ﴾. Never a colour: red means only «this explains». */
  .qr {
    white-space: normal;
    color: var(--ink);
  }
  .qr.nw {
    white-space: nowrap;
  }
  .dk {
    font-family: var(--quran);
    font-weight: 400;
    font-size: var(--q-quote);
    line-height: 1;
    word-spacing: var(--q-space);
  }
  /* ﴿ ﴾ in the interface face, a little above the text and firm (app.css .orn): Digital Khatt has no such glyphs */
  .orn {
    font-family: var(--ui);
    font-size: 1.1em;
    font-weight: 600;
    line-height: 1;
    color: var(--ink);
  }
  .ref {
    font-family: var(--ui);
    font-size: 0.74em;
    color: var(--ink-2);
    white-space: nowrap;
  }
  :global(.big-text) .qr.nw,
  :global(.big-text) .ref {
    white-space: normal;
  }
  :global(.big-text) .ref {
    overflow-wrap: anywhere;
  }
  /* a screen narrower than four long Quran words (a phone zoomed to 200%): short quotes wrap too */
  @media (max-width: 260px) {
    .qr.nw,
    .ref {
      white-space: normal;
    }
  }
  /* a person's name on first sight: the links' quiet line in the ink, not the red dotted one (red dots read as a
     spelling mistake, and red is A's mark for what explains a word; the coordinator's review of phase 2) */
  .pn.mk-u {
    text-decoration: underline dotted color-mix(in oklch, var(--ink-2) 70%, transparent);
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.42em;
  }
  q.sch,
  .pn.sch {
    font-family: var(--read);
    font-size: 1em;
    quotes: none;
  }
  q.sch::before,
  q.sch::after {
    content: none;
  }
  .term {
    display: inline;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
  }
</style>
