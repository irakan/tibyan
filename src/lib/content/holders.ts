// Which person a view's holder names (D92): the card whose alias is the holder, or begins it before a space, the
// longest alias first; «الإمام» before the name is dropped. «مالك في رواية» is Malik, with «في رواية» kept beside his
// name (`qualifier`). Shared by the app (names.ts) and the card check (pipeline/check/cards.ts, holder-card), so a
// holder the check passes is one the app can open.
import type { Person } from './schema.ts';

export type Holders = { holder: (h: string) => Person | undefined; qualifier: (h: string) => string };

export function holderLookup(list: readonly Person[]): Holders {
  const byId = new Map(list.map((p) => [p.id, p]));
  const alias = new Map<string, string>();
  for (const p of list) for (const a of p.aliases) if (!alias.has(a)) alias.set(a, p.id);
  const all = [...alias.keys()].toSorted((x, y) => y.length - x.length);
  const find = (h: string) => {
    const t = h.replace(/^الإمام /, '');
    const a = all.find((x) => t === x || t.startsWith(`${x} `));
    return { t, a };
  };
  return {
    holder(h) {
      const { a } = find(h);
      return a ? byId.get(alias.get(a)!) : undefined;
    },
    qualifier(h) {
      const { t, a } = find(h);
      return a ? t.slice(a.length).trim() : '';
    },
  };
}
