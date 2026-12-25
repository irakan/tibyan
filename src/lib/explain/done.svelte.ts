// «فهمتُها» on a verse page: the end-of-verse button and the bottom bar's. Marking says «سُجّلت» with «تراجع» for a
// few seconds (spec §7); a write that fails says why, calmly, and changes nothing (progress.svelte.ts writes first,
// shows after). Loaded with them, after the first frame.
import { bookmarks, done, loadUser, setDone } from '../user/progress.svelte.ts';
import type { Explain } from './state.svelte.ts';

void loadUser();
export const user = { done, bookmarks };

let timer = 0;
function note(ex: Explain, text: string, undo?: () => void) {
  clearTimeout(timer);
  ex.toast = { text, undo };
  timer = window.setTimeout(() => (ex.toast = null), 5000);
}

let busy = false;
export async function toggleDone(ex: Explain): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    await loadUser();
    const on = !done.has(ex.key);
    await setDone(ex.key, on);
    if (on)
      note(ex, 'سُجّلت', () => {
        ex.toast = null;
        void setDone(ex.key, false).catch((e: unknown) => note(ex, e instanceof Error ? e.message : 'تعذّر الحفظ.'));
      });
    else if (ex.toast?.undo) ex.toast = null;
  } catch (e) {
    note(ex, e instanceof Error ? e.message : 'تعذّر الحفظ.');
  } finally {
    busy = false;
  }
}
