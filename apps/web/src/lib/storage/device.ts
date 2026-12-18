import { DB_NAME } from './profiles.ts';

export type Persistence = 'persisted' | 'not-granted' | 'unsupported';
export type ProfilesChange = { type: 'profiles-changed' } | { type: 'forgotten' };
export type DeviceEnv = {
  indexedDB: IDBFactory;
  localStorage?: Storage | undefined;
  sessionStorage?: Storage | undefined;
  caches?: CacheStorage | undefined;
};

const CHANNEL = 'yuhd-profiles';

export async function persistenceState(
  storage: StorageManager | undefined = globalThis.navigator?.storage,
): Promise<Persistence> {
  if (!storage?.persisted) return 'unsupported';
  return (await storage.persisted()) ? 'persisted' : 'not-granted';
}

export async function requestPersistence(
  storage: StorageManager | undefined = globalThis.navigator?.storage,
): Promise<Persistence> {
  if (!storage?.persist) return 'unsupported';
  if (await storage.persisted?.()) return 'persisted';
  return (await storage.persist()) ? 'persisted' : 'not-granted';
}

export function announce(change: ProfilesChange): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CHANNEL);
  channel.postMessage(change);
  channel.close();
}

export function onProfilesChange(listener: (change: ProfilesChange) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel(CHANNEL);
  channel.addEventListener('message', (event: MessageEvent<ProfilesChange>) => listener(event.data));
  return () => channel.close();
}

const BLOCKED_WAIT_MS = 3000;
const BLOCKED_MESSAGE = 'Close your other yuhd tabs, then try again.';

function deleteDatabase(factory: IDBFactory): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = factory.deleteDatabase(DB_NAME);
    let timer: ReturnType<typeof setTimeout> | undefined;
    request.onblocked = () => {
      timer ??= setTimeout(() => reject(new Error(BLOCKED_MESSAGE)), BLOCKED_WAIT_MS);
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      resolve();
    };
    request.onerror = () => {
      clearTimeout(timer);
      reject(request.error ?? new Error('the profile database could not be deleted'));
    };
  });
}

async function clearCaches(caches: CacheStorage): Promise<void> {
  for (const key of await caches.keys()) await caches.delete(key);
}

/** Clears everything this site keeps on the device, then tells other open tabs. */
export async function forgetEverything(
  env: DeviceEnv = {
    indexedDB: globalThis.indexedDB,
    localStorage: globalThis.localStorage,
    sessionStorage: globalThis.sessionStorage,
    caches: globalThis.caches,
  },
): Promise<void> {
  const errors: unknown[] = [];
  const attempt = async (step: () => void | Promise<void>): Promise<boolean> => {
    try {
      await step();
      return true;
    } catch (error) {
      errors.push(error);
      return false;
    }
  };
  const databaseDeleted = await attempt(() => deleteDatabase(env.indexedDB));
  await attempt(() => env.localStorage?.clear());
  await attempt(() => env.sessionStorage?.clear());
  if (env.caches) {
    const caches = env.caches;
    await attempt(() => clearCaches(caches));
  }
  if (databaseDeleted) announce({ type: 'forgotten' });
  if (errors.length > 0) throw errors[0];
}
