// Each dynamic import() in the built code carries the list of chunks to preload with it. Vite's list includes
// the chunks the importing chunk already imports statically, which ES modules load before the importer runs, so
// they are loaded by the time the import() happens. Listing them costs first-load bytes (each hash is ~40 bytes,
// and a page with a dozen lazy parts carries a long list) and does nothing: they are left out.
// Fail-safe: when the bundle or the importing chunk is not known, the list is kept as Vite made it.
import type { Plugin, ResolveModulePreloadDependenciesFn } from 'vite';

type Chunk = { type: 'chunk'; imports: string[] } | { type: 'asset' };

export function preloadDedupe(): { plugin: Plugin; resolveDependencies: ResolveModulePreloadDependenciesFn } {
  let bundle: Record<string, Chunk> | null = null;
  const closures = new Map<string, Set<string>>();
  /** every chunk a chunk imports statically, directly or through others */
  function loadedWith(file: string): Set<string> | null {
    if (bundle?.[file]?.type !== 'chunk') return null;
    let set = closures.get(file);
    if (set) return set;
    set = new Set();
    const stack = [file];
    while (stack.length) {
      const c = bundle[stack.pop()!];
      if (c?.type === 'chunk') for (const i of c.imports) if (!set.has(i)) stack.push((set.add(i), i));
    }
    closures.set(file, set);
    return set;
  }
  return {
    plugin: {
      name: 'tibyan:preload-dedupe',
      apply: 'build',
      renderStart() {
        bundle = null;
        closures.clear();
      },
      // before Vite's import analysis, which calls resolveDependencies from its own generateBundle
      generateBundle: {
        order: 'pre',
        handler(_, b) {
          bundle = b as unknown as Record<string, Chunk>;
          closures.clear();
        },
      },
    },
    resolveDependencies(_file, deps, { hostId, hostType }) {
      const loaded = hostType === 'js' ? loadedWith(hostId) : null;
      return loaded ? deps.filter((d) => !loaded.has(d)) : deps;
    },
  };
}
