/** The one localStorage entry "Remember on this device" keeps keys in; "Forget everything" clears it with the rest. */
export const KEYS_ITEM = 'yuhd.keys.v1';

/** A key as providers issue them: visible ASCII with no spaces, the only bytes a browser sends in a header. */
const KEY_SHAPE = /^[\x21-\x7e]+$/;
const NOT_A_KEY = 'That doesn’t look like a key. Copy it again from the provider’s page.';

export type CleanKey = { ok: true; key: string } | { ok: false; problem: string };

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
 * chose "Remember on this device" for.
 */
export class KeyRing {
  readonly #storage: Storage | undefined;
  readonly #held = new Map<string, string>();
  readonly #remembered: Map<string, string>;

  constructor(storage: Storage | undefined = globalThis.localStorage) {
    this.#storage = storage;
    this.#remembered = remembered(storage);
  }

  key(preset: string): string | undefined {
    return this.#held.get(preset) ?? this.#remembered.get(preset);
  }

  isRemembered(preset: string): boolean {
    return this.#remembered.has(preset);
  }

  /** Holds the key for this visit only, and forgets any copy on the device. */
  hold(preset: string, key: string): void {
    this.#held.set(preset, key);
    if (this.#remembered.delete(preset)) this.#store();
  }

  /** Holds the key and keeps it on the device; false when the device wouldn't keep it. */
  remember(preset: string, key: string): boolean {
    this.#held.set(preset, key);
    this.#remembered.set(preset, key);
    if (this.#store()) return true;
    this.#remembered.delete(preset);
    return false;
  }

  forget(preset: string): void {
    this.#held.delete(preset);
    if (this.#remembered.delete(preset)) this.#store();
  }

  forgetAll(): void {
    this.#held.clear();
    this.#remembered.clear();
    this.#store();
  }

  #store(): boolean {
    try {
      if (!this.#storage) return false;
      if (this.#remembered.size === 0) this.#storage.removeItem(KEYS_ITEM);
      else this.#storage.setItem(KEYS_ITEM, JSON.stringify(Object.fromEntries(this.#remembered)));
      return true;
    } catch {
      // Storage can be blocked or full; the key is still held for this visit.
      return false;
    }
  }
}
