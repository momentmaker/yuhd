const KEY = 'yuhd.kept-sky.v1';

export interface KeptSky {
  /** The birth instant, ISO 8601 in UTC. */
  at: string;
  place: string;
  timeKnown: boolean;
}

function isKeptSky(v: unknown): v is KeptSky {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return typeof o['at'] === 'string' && typeof o['place'] === 'string' && typeof o['timeKnown'] === 'boolean';
}

export function loadKeptSky(storage: Storage | undefined = globalThis.localStorage): KeptSky | null {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isKeptSky(parsed) && !Number.isNaN(Date.parse(parsed.at)) ? parsed : null;
  } catch {
    return null;
  }
}

export function keepSky(sky: KeptSky, storage: Storage | undefined = globalThis.localStorage): boolean {
  try {
    storage?.setItem(KEY, JSON.stringify(sky));
    return Boolean(storage);
  } catch {
    return false;
  }
}

export function forgetSky(storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.removeItem(KEY);
  } catch {
    // Storage can be blocked; there is then nothing kept to forget.
  }
}
