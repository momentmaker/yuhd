import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  announce,
  forgetEverything,
  onProfilesChange,
  type ProfilesChange,
  persistenceState,
  requestPersistence,
} from './device.ts';
import { newProfile, openProfileStore } from './profiles.ts';

function fakeStorage(): Storage {
  const map = new Map<string, string>([['yuhd.kept-sky.v1', '{}']]);
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
});

describe('forgetEverything', () => {
  it('deletes the database, both storages and every cache', async () => {
    const store = await openProfileStore();
    await store.put(
      newProfile({
        details: {
          place: { name: 'T', label: 'T', lat: 0, lon: 0, timeZone: 'Etc/UTC', lmtUntil: null },
          date: '2000-01-01',
          time: { kind: 'unknown' },
          fold: null,
        },
        resolved: {
          status: 'ok',
          time: { known: false, windowStartUtc: '2000-01-01T00:00:00Z', windowEndUtc: '2000-01-02T00:00:00Z' },
          start: { utcMs: 0, offsetSeconds: 0, basis: 'zone' },
          end: { utcMs: 0, offsetSeconds: 0, basis: 'zone' },
        },
        sex: null,
        label: 'x',
      }),
    );
    const local = fakeStorage();
    const session = fakeStorage();
    const deleted: string[] = [];
    const caches = {
      keys: async () => ['yuhd-shell-abc', 'yuhd-runtime'],
      delete: async (key: string) => deleted.push(key) > 0,
    } as unknown as CacheStorage;
    await forgetEverything({ indexedDB: globalThis.indexedDB, localStorage: local, sessionStorage: session, caches });
    expect(local.length + session.length).toBe(0);
    expect(deleted).toEqual(['yuhd-shell-abc', 'yuhd-runtime']);
    expect(await (await openProfileStore()).list()).toEqual([]);
  });
});

function blockedFactory(): IDBFactory {
  return {
    deleteDatabase: () => {
      const request = {} as IDBOpenDBRequest;
      queueMicrotask(() => request.onblocked?.({} as IDBVersionChangeEvent));
      return request;
    },
  } as unknown as IDBFactory;
}

describe('forgetEverything when things go wrong', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('rejects after three seconds when another tab keeps the database open', async () => {
    vi.useFakeTimers();
    const outcome = expect(forgetEverything({ indexedDB: blockedFactory() })).rejects.toThrow(
      'Close your other yuhd tabs, then try again.',
    );
    await vi.advanceTimersByTimeAsync(3000);
    await outcome;
  });

  it('tells other listeners it forgot, but only when the deletion worked', async () => {
    const heard: ProfilesChange[] = [];
    const stop = onProfilesChange((change) => heard.push(change));
    await forgetEverything({ indexedDB: globalThis.indexedDB });
    await vi.waitFor(() => expect(heard).toEqual([{ type: 'forgotten' }]));
    vi.useFakeTimers();
    const outcome = expect(forgetEverything({ indexedDB: blockedFactory() })).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(3000);
    await outcome;
    vi.useRealTimers();
    await new Promise((resolve) => setTimeout(resolve, 50));
    stop();
    expect(heard).toEqual([{ type: 'forgotten' }]);
  });

  it('still clears both storages when a cache cannot be deleted, then rejects with that error', async () => {
    const local = fakeStorage();
    const session = fakeStorage();
    const caches = {
      keys: async () => ['a'],
      delete: async () => {
        throw new Error('cache refused');
      },
    } as unknown as CacheStorage;
    await expect(
      forgetEverything({ indexedDB: globalThis.indexedDB, localStorage: local, sessionStorage: session, caches }),
    ).rejects.toThrow('cache refused');
    expect(local.length + session.length).toBe(0);
  });
});

describe('persistence', () => {
  it('reports a grant, asking only when not already persisted', async () => {
    const persist = vi.fn(async () => true);
    expect(await requestPersistence({ persisted: async () => false, persist } as unknown as StorageManager)).toBe(
      'persisted',
    );
    expect(persist).toHaveBeenCalledTimes(1);
    const again = vi.fn(async () => true);
    expect(await requestPersistence({ persisted: async () => true, persist: again } as unknown as StorageManager)).toBe(
      'persisted',
    );
    expect(again).not.toHaveBeenCalled();
  });

  it('reports a refusal and a browser without the API', async () => {
    expect(
      await requestPersistence({
        persisted: async () => false,
        persist: async () => false,
      } as unknown as StorageManager),
    ).toBe('not-granted');
    expect(await persistenceState(undefined)).toBe('unsupported');
  });
});

describe('tabs in step', () => {
  it('tells other listeners that profiles changed', async () => {
    const heard = new Promise((resolve) => {
      const stop = onProfilesChange((change) => {
        stop();
        resolve(change);
      });
    });
    announce({ type: 'profiles-changed' });
    await expect(heard).resolves.toEqual({ type: 'profiles-changed' });
  });
});
