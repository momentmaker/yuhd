import { describe, expect, it } from 'vitest';
import {
  challengeFor,
  finishSignIn,
  OPENROUTER_KEYS,
  SIGN_IN_ITEM,
  SIGN_IN_LIMIT_USD,
  signInCode,
  startSignIn,
  verifierFrom,
} from './openrouter.ts';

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

const PROFILE = '00000000-0000-4000-8000-000000000001';
const CALLBACK = 'https://yuhd.com/reading';

describe('the PKCE pair', () => {
  it("makes the S256 challenge of RFC 7636's own example", async () => {
    expect(await challengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('makes a verifier of 43 URL-safe characters from 32 random bytes', () => {
    const verifier = verifierFrom(new Uint8Array(32).fill(255));
    expect([verifier.length, /^[A-Za-z0-9_-]+$/.test(verifier)]).toEqual([43, true]);
  });
});

describe('startSignIn', () => {
  it("sends the visitor to OpenRouter's sign-in with a challenge, keeping the verifier and profile for the return", async () => {
    // #given a tab's session storage
    const storage = memoryStorage();
    // #when the visitor connects OpenRouter from a profile's reading page
    const address = new URL(await startSignIn(PROFILE, CALLBACK, { storage }));
    const kept = JSON.parse(storage.getItem(SIGN_IN_ITEM) ?? '{}');
    // #then the sign-in names the callback and the challenge of the verifier kept for this profile
    expect([
      `${address.origin}${address.pathname}`,
      address.searchParams.get('callback_url'),
      address.searchParams.get('code_challenge_method'),
      address.searchParams.get('code_challenge'),
      kept.profileId,
    ]).toEqual(['https://openrouter.ai/auth', CALLBACK, 'S256', await challengeFor(kept.verifier), PROFILE]);
  });

  it("pre-fills a spending cap and names the key, which the visitor can still change on OpenRouter's page", async () => {
    const address = new URL(await startSignIn(PROFILE, CALLBACK, { storage: memoryStorage() }));
    expect([address.searchParams.get('limit'), address.searchParams.get('key_label')]).toEqual([
      String(SIGN_IN_LIMIT_USD),
      'yuhd.com readings',
    ]);
  });
});

describe('startSignIn without a place to keep the verifier', () => {
  it("refuses to send the visitor away when this tab can't keep the verifier the return needs", async () => {
    const full = memoryStorage();
    full.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError');
    };
    const why = 'this browser keeps nothing for the tab, so the OpenRouter sign-in could not come back to this page';
    await expect(startSignIn(PROFILE, CALLBACK, { storage: null })).rejects.toThrow(why);
    await expect(startSignIn(PROFILE, CALLBACK, { storage: full })).rejects.toThrow(why);
  });
});

describe('Remember on this device, across the trip', () => {
  it("carries the visitor's Remember to OpenRouter and back, so the key comes home as they asked", async () => {
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage, remember: true });
    const fetcher = async (): Promise<Response> => Response.json({ key: 'sk-or-v1-new' });
    expect(await finishSignIn('abc-123', { storage, fetch: fetcher })).toEqual({
      ok: true,
      key: 'sk-or-v1-new',
      profileId: PROFILE,
      remember: true,
      request: null,
    });
  });
});

describe("the menu's choices, across the trip", () => {
  const request = { ticks: ['gifts', 'year'], voice: 'straight', question: 'Why now?', child: false } as const;

  it("carries the menu's request to OpenRouter and back, so the visitor needn't choose again", async () => {
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage, request: { ...request, ticks: [...request.ticks] } });
    const fetcher = async (): Promise<Response> => Response.json({ key: 'sk-or-v1-new' });
    const finished = await finishSignIn('abc-123', { storage, fetch: fetcher });
    expect(finished.ok && finished.request).toEqual({ ...request, ticks: ['gifts', 'year'] });
  });

  it('carries the places “Where you belong” reads', async () => {
    const storage = memoryStorage();
    const lisbon = { name: 'Lisbon', label: 'Lisbon, Portugal', lat: 38.72, lon: -9.13 };
    const lived = { stays: [{ ...lisbon, from: 2015, to: 2019 }], felt: 'lived1' as const };
    const about = { ...request, ticks: ['belong' as const], places: { home: null, wonder: [lisbon], lived } };
    await startSignIn(PROFILE, CALLBACK, { storage, request: about });
    const finished = await finishSignIn('abc-123', { storage, fetch: async () => Response.json({ key: 'k' }) });
    expect(finished.ok && finished.request).toEqual(about);
  });

  it('reads a request it can’t trust as none: an unknown question, voice, or one too long', async () => {
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage });
    const kept = JSON.parse(storage.getItem(SIGN_IN_ITEM) ?? '{}');
    storage.setItem(
      SIGN_IN_ITEM,
      JSON.stringify({
        ...kept,
        request: { ticks: ['nope'], voice: 'shouting', question: 'x'.repeat(900), child: false },
      }),
    );
    const finished = await finishSignIn('abc-123', { storage, fetch: async () => Response.json({ key: 'k' }) });
    expect(finished.ok && finished.request).toBeNull();
  });
});

describe('signInCode', () => {
  it("reads the code OpenRouter's sign-in returns in the address, and nothing else", () => {
    expect([signInCode('?code=abc-123'), signInCode(''), signInCode('?other=1')]).toEqual(['abc-123', null, null]);
  });

  it('reads an empty code as none, so it never spends the verifier', () => {
    expect(signInCode('?code=')).toBeNull();
  });
});

describe('finishSignIn', () => {
  it('trades the code and the kept verifier for a key, and forgets the verifier', async () => {
    // #given a sign-in started in this tab
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage });
    const { verifier } = JSON.parse(storage.getItem(SIGN_IN_ITEM) ?? '{}');
    const sent: Request[] = [];
    const fetcher = async (request: Request): Promise<Response> => {
      sent.push(request.clone());
      return Response.json({ key: 'sk-or-v1-new', user_id: 'user_1' });
    };
    // #when OpenRouter sends the visitor back with a code
    const finished = await finishSignIn('abc-123', { storage, fetch: fetcher });
    // #then the code is traded for the key, for the profile the sign-in started from
    expect([finished, sent[0]?.method, sent[0]?.url, await sent[0]?.json(), storage.getItem(SIGN_IN_ITEM)]).toEqual([
      { ok: true, key: 'sk-or-v1-new', profileId: PROFILE, remember: false, request: null },
      'POST',
      OPENROUTER_KEYS,
      { code: 'abc-123', code_verifier: verifier, code_challenge_method: 'S256' },
      null,
    ]);
  });

  it('refuses a code this tab never asked for, sending nothing', async () => {
    let calls = 0;
    const fetcher = async (): Promise<Response> => {
      calls += 1;
      return Response.json({ key: 'never' });
    };
    expect([await finishSignIn('abc-123', { storage: memoryStorage(), fetch: fetcher }), calls]).toEqual([
      { ok: false, problem: 'This sign-in didn’t start here. Connect OpenRouter again.' },
      0,
    ]);
  });

  it('says so when OpenRouter refuses the code, and forgets the verifier', async () => {
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage });
    const fetcher = async (): Promise<Response> =>
      Response.json({ error: { code: 400, message: 'Invalid code' } }, { status: 400 });
    expect([await finishSignIn('stale', { storage, fetch: fetcher }), storage.getItem(SIGN_IN_ITEM)]).toEqual([
      { ok: false, problem: 'OpenRouter didn’t finish the sign-in. Connect OpenRouter again.' },
      null,
    ]);
  });

  it('says OpenRouter is out of reach when the trade never arrives', async () => {
    const storage = memoryStorage();
    await startSignIn(PROFILE, CALLBACK, { storage });
    const fetcher = async (): Promise<Response> => {
      throw new TypeError('Failed to fetch');
    };
    expect(await finishSignIn('abc-123', { storage, fetch: fetcher })).toEqual({
      ok: false,
      problem: 'Can’t reach OpenRouter to finish the sign-in. Check your connection and connect again.',
    });
  });
});
