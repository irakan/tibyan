// The user's records in IndexedDB: verses marked «فهمتُها» and bookmarks. Loaded lazily, after the first paint.
// Records are sync-ready: natural keys ("2:255"), updatedAt on every record, soft deletes.
// A few lines over the raw API rather than a library: two key-value stores need no more, and it keeps
// ~30 KB of gzipped JavaScript off the first load (decisions: deviation from stack.md §7, which named Dexie).

export type Mark = { key: string; s: number; a: number; updatedAt: number; deleted: 0 | 1 };
type StoreName = 'done' | 'bookmarks';

const NAME = 'tibyan';
const VERSION = 1;

/** Why the device would not keep a record: storage full, or no usable IndexedDB (blocked, private mode, newer schema). */
export class StorageError extends Error {
  readonly full: boolean;
  constructor(cause: unknown) {
    const full = cause instanceof DOMException && cause.name === 'QuotaExceededError';
    super(full ? 'تعذّر الحفظ: مساحة التخزين على الجهاز ممتلئة.' : 'تعذّر الحفظ: هذا المتصفح لا يسمح للتطبيق بحفظ التقدّم.');
    this.full = full;
  }
}

let opening: Promise<IDBDatabase> | null = null;

function request(version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = version ? indexedDB.open(NAME, version) : indexedDB.open(NAME);
    req.addEventListener('upgradeneeded', () => {
      for (const name of ['done', 'bookmarks'] satisfies StoreName[]) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: 'key' });
      }
    });
    req.addEventListener('success', () => {
      // another tab upgrading, or the database deleted: let go, and reopen on next use
      req.result.addEventListener('versionchange', () => {
        req.result.close();
        opening = null;
      });
      resolve(req.result);
    });
    req.addEventListener('error', () => reject(req.error));
    // an older tab holds the database open and does not let go
    req.addEventListener('blocked', () => reject(new DOMException('blocked', 'InvalidStateError')));
  });
}

function open(): Promise<IDBDatabase> {
  opening ??= (async () => {
    if (typeof indexedDB === 'undefined') throw new StorageError(null);
    try {
      return await request(VERSION);
    } catch (e) {
      // a newer version of the app upgraded the database: open it as it is (its stores are a superset of ours)
      if (e instanceof DOMException && e.name === 'VersionError') return request();
      throw e;
    }
  })().catch((e: unknown) => {
    opening = null;
    throw e instanceof StorageError ? e : new StorageError(e);
  });
  return opening;
}

async function transact<T>(name: StoreName, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open();
  try {
    const tx = db.transaction(name, mode);
    const req = run(tx.objectStore(name));
    return await new Promise((resolve, reject) => {
      tx.addEventListener('complete', () => resolve(req ? req.result : (undefined as T)));
      tx.addEventListener('error', () => reject(tx.error));
      tx.addEventListener('abort', () => reject(tx.error));
    });
  } catch (e) {
    throw e instanceof StorageError ? e : new StorageError(e);
  }
}

function table(name: StoreName) {
  return {
    toArray: () => transact<Mark[]>(name, 'readonly', (s) => s.getAll()),
    put: (m: Mark) => transact<void>(name, 'readwrite', (s) => void s.put(m)),
    bulkPut: (list: Mark[]) =>
      transact<void>(name, 'readwrite', (s) => {
        for (const m of list) s.put(m);
      }),
  };
}

export const db = { done: table('done'), bookmarks: table('bookmarks') };
