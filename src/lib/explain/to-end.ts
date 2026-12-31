// «إلى آخر الشرح»: to «فهمتُها», which comes with the sections after the first frame (later.ts). Not first-load code:
// the link is drawn with the first frame, and its work comes with the sections.
import { tick } from 'svelte';
import type { Explain } from './state.svelte.ts';

export async function toEnd(ex: Explain): Promise<void> {
  await ex.restCode;
  await tick();
  // «فهمتُها» comes a moment after the sections: wait for it (a second at most)
  const found = (n: number): Promise<HTMLElement | null> => {
    const at = document.getElementById('done');
    return at || !n ? Promise.resolve(at) : new Promise((r) => setTimeout(() => r(found(n - 1)), 50));
  };
  const el = await found(20);
  if (!el) return;
  el.focus({ preventScroll: true });
  const { bringIntoView } = await import('./view.ts');
  await bringIntoView(el, 'start');
}
