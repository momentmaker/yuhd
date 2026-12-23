/** The one localStorage entry "Remember on this device" keeps keys in; "Forget everything" clears it with the rest. */
export const KEYS_ITEM = 'yuhd.keys.v1';

/** A key as providers issue them: visible ASCII with no spaces, the only bytes a browser sends in a header. */
const KEY_SHAPE = /^[\x21-\x7e]+$/;
const NOT_A_KEY = 'That doesn’t look like a key. Copy it again from the provider’s page.';

export type CleanKey = { ok: true; key: string } | { ok: false; problem: string };

/**
 * A browser storage, or none where the browser blocks this site's data: reaching for `localStorage` there throws, and
 * keys are then held for the visit only.
 */
export function storageOr(reach: () => Storage | undefined): Storage | undefined {
  try {
    return reach();
  } catch {
    return undefined;
  }
}

/** A pasted key without the spaces and line breaks around it, or why it can't be one. */
export function cleanKey(text: string): CleanKey {
  const key = text.trim();
  return KEY_SHAPE.test(key) ? { ok: true, key } : { ok: false, problem: NOT_A_KEY };
}

function remembered(storage: Storage | undefined): Map<string, string> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(KEYS_ITEM) ?? '{}');
    if (typeof parsed !== 'object' || parsed === null) return new Map();
    return new Map(Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
  } catch {
    // A damaged or unreadable entry is no keys: the visitor pastes the key again.
    return new Map();
  }
}

/**
 * The keys a visit holds, by preset (spec §7): in memory by default; on this device too for the providers the visitor
 * chose "Remember on this device" for. The device's keys are read afresh each time, and each change writes only itself,
 * so one tab can't put back a key another tab forgot, or drop one another tab remembered.
 */
export class KeyRing {
  readonly #storage: Storage | undefined;
  readonly #held = new Map<string, string>();

  constructor(storage: Storage | undefined = storageOr(() => globalThis.localStorage)) {
    this.#storage = storage;
  }

  key(preset: string): string | undefined {
    return this.#held.get(preset) ?? remembered(this.#storage).get(preset);
  }

  isRemembered(preset: string): boolean {
    return remembered(this.#storage).has(preset);
  }

  /** Holds the key for this visit only, and forgets any copy on the device. */
  hold(preset: string, key: string): void {
    this.#held.set(preset, key);
    this.#change((keys) => keys.delete(preset));
  }

  /** Holds the key and keeps it on the device; false when the device wouldn't keep it. */
  remember(preset: string, key: string): boolean {
    this.#held.set(preset, key);
    return this.#change((keys) => keys.set(preset, key));
  }

  forget(preset: string): void {
    this.#held.delete(preset);
    this.#change((keys) => keys.delete(preset));
  }

  forgetAll(): void {
    this.#held.clear();
    this.#change((keys) => keys.clear());
  }

  /** Applies one change to the keys on the device as they are now; false when the device wouldn't keep it. */
  #change(apply: (keys: Map<string, string>) => void): boolean {
    try {
      if (!this.#storage) return false;
      const keys = remembered(this.#storage);
      apply(keys);
      if (keys.size === 0) this.#storage.removeItem(KEYS_ITEM);
      else this.#storage.setItem(KEYS_ITEM, JSON.stringify(Object.fromEntries(keys)));
      return true;
    } catch {
      // Storage can be blocked or full; the key is still held for this visit.
      return false;
    }
  }
}
