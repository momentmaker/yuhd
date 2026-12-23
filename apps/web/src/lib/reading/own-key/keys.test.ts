import { describe, expect, it } from 'vitest';
import { cleanKey, KEYS_ITEM, KeyRing, storageOr } from './keys.ts';

/** localStorage's surface, kept in a map. */
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

describe('cleanKey', () => {
  it('takes a pasted key without the spaces and line breaks around it', () => {
    expect(cleanKey('  sk-ant-api03-abc_DEF-123\n')).toEqual({ ok: true, key: 'sk-ant-api03-abc_DEF-123' });
  });

  it("refuses a key with a space or a letter no key has, which the browser couldn't send", () => {
    // #given a key cut in two, and one pasted with typographic quotes from a document
    const refused = { ok: false, problem: 'That doesn’t look like a key. Copy it again from the provider’s page.' };
    expect([cleanKey('sk-ant api03'), cleanKey('“sk-ant-api03”'), cleanKey('')]).toEqual([refused, refused, refused]);
  });
});

describe('storageOr', () => {
  it("is no storage where the browser blocks a site's data, which throws on reaching for it", () => {
    const blocked = (): Storage => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    expect(storageOr(blocked)).toBeUndefined();
  });

  it('is the storage where the browser gives one', () => {
    const storage = memoryStorage();
    expect(storageOr(() => storage)).toBe(storage);
  });
});

describe('KeyRing', () => {
  it('holds a key for this visit only, keeping nothing on the device', () => {
    const storage = memoryStorage();
    const ring = new KeyRing(storage);
    ring.hold('anthropic', 'sk-1');
    expect([ring.key('anthropic'), ring.isRemembered('anthropic'), storage.length]).toEqual(['sk-1', false, 0]);
  });

  it('remembers a key on this device when asked, so a later visit has it', () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('openrouter', 'sk-or-1');
    const later = new KeyRing(storage);
    expect([later.key('openrouter'), later.isRemembered('openrouter')]).toEqual(['sk-or-1', true]);
  });

  it('forgets one provider’s key from the visit and the device, and keeps the others', () => {
    const storage = memoryStorage();
    const ring = new KeyRing(storage);
    ring.remember('openrouter', 'sk-or-1');
    ring.remember('anthropic', 'sk-ant-1');
    ring.forget('openrouter');
    expect([
      ring.key('openrouter'),
      new KeyRing(storage).key('openrouter'),
      new KeyRing(storage).key('anthropic'),
    ]).toEqual([undefined, undefined, 'sk-ant-1']);
  });

  it('holds a remembered key only in memory once the visitor unticks Remember', () => {
    const storage = memoryStorage();
    const ring = new KeyRing(storage);
    ring.remember('anthropic', 'sk-1');
    ring.hold('anthropic', 'sk-1');
    expect([ring.key('anthropic'), ring.isRemembered('anthropic'), new KeyRing(storage).key('anthropic')]).toEqual([
      'sk-1',
      false,
      undefined,
    ]);
  });

  it('forgets every key, held and remembered, as Forget everything does', () => {
    const storage = memoryStorage();
    const ring = new KeyRing(storage);
    ring.hold('anthropic', 'sk-1');
    ring.remember('openrouter', 'sk-or-1');
    ring.forgetAll();
    expect([ring.key('anthropic'), ring.key('openrouter'), storage.getItem(KEYS_ITEM)]).toEqual([
      undefined,
      undefined,
      null,
    ]);
  });

  it('has no remembered keys once the device storage is cleared, as Forget everything clears it', () => {
    const storage = memoryStorage();
    new KeyRing(storage).remember('anthropic', 'sk-1');
    storage.clear();
    expect(new KeyRing(storage).key('anthropic')).toBeUndefined();
  });

  it('reads a damaged entry as no keys, and keeps only text keys', () => {
    const storage = memoryStorage();
    storage.setItem(KEYS_ITEM, '{not json');
    const damaged = new KeyRing(storage).key('anthropic');
    storage.setItem(KEYS_ITEM, JSON.stringify({ anthropic: 42, openrouter: 'sk-or-1' }));
    const mixed = new KeyRing(storage);
    expect([damaged, mixed.key('anthropic'), mixed.key('openrouter')]).toEqual([undefined, undefined, 'sk-or-1']);
  });

  it("says when the device wouldn't keep a key, as a blocked storage refuses, and still holds it for the visit", () => {
    const blocked = memoryStorage();
    blocked.setItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    const ring = new KeyRing(blocked);
    expect([ring.remember('anthropic', 'sk-1'), ring.key('anthropic'), ring.isRemembered('anthropic')]).toEqual([
      false,
      'sk-1',
      false,
    ]);
  });

  it('never puts back a key another tab forgot, when this tab remembers another', () => {
    // #given two tabs on one device, the first remembering Anthropic's key, the second opened after
    const storage = memoryStorage();
    const first = new KeyRing(storage);
    first.remember('anthropic', 'sk-ant-1');
    const second = new KeyRing(storage);
    // #when the first forgets it, and then the second remembers OpenRouter's
    first.forget('anthropic');
    second.remember('openrouter', 'sk-or-1');
    // #then the device keeps only OpenRouter's, and the second tab no longer finds Anthropic's there
    expect([JSON.parse(storage.getItem(KEYS_ITEM) ?? '{}'), second.isRemembered('anthropic')]).toEqual([
      { openrouter: 'sk-or-1' },
      false,
    ]);
  });

  it("keeps another tab's remembered key when this tab, opened before it, remembers its own", () => {
    const storage = memoryStorage();
    const older = new KeyRing(storage);
    new KeyRing(storage).remember('anthropic', 'sk-ant-1');
    older.remember('openrouter', 'sk-or-1');
    expect(JSON.parse(storage.getItem(KEYS_ITEM) ?? '{}')).toEqual({ anthropic: 'sk-ant-1', openrouter: 'sk-or-1' });
  });

  it('works with no device storage at all', () => {
    const ring = new KeyRing(undefined);
    expect([ring.remember('anthropic', 'sk-1'), ring.key('anthropic')]).toEqual([false, 'sk-1']);
  });
});
