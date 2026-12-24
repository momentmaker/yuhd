import { describe, expect, it } from 'vitest';
import { hmacHex, readToken, sameText, signToken, sixDigits } from './crypto.ts';

const NOW = Date.parse('2026-12-24T10:00:00Z');
const TOKEN = { reading: 'r1', provider: 'anthropic' as const, model: 'claude-opus-5-5', expires: NOW + 60_000 };

describe('hmacHex', () => {
  it('gives the same 64 hex digits for the same secret and text, and different ones under another secret', async () => {
    const [a, b, c] = await Promise.all([
      hmacHex('pepper', 'ana@x.com'),
      hmacHex('pepper', 'ana@x.com'),
      hmacHex('salt', 'ana@x.com'),
    ]);
    expect([/^[0-9a-f]{64}$/.test(a), a === b, a === c]).toEqual([true, true, false]);
  });
});

describe('sameText', () => {
  it('tells equal strings from strings that differ anywhere, or in length', () => {
    expect([sameText('abc', 'abc'), sameText('abc', 'abd'), sameText('abc', 'abcd')]).toEqual([true, false, false]);
  });
});

describe('sixDigits', () => {
  it('gives six digits each time', () => {
    expect(Array.from({ length: 50 }, sixDigits).every((code) => /^\d{6}$/.test(code))).toBe(true);
  });
});

describe('reading tokens (spec §6)', () => {
  it('reads back a token it signed', async () => {
    expect(await readToken('secret', await signToken('secret', TOKEN))).toEqual(TOKEN);
  });

  it('refuses a token signed under another secret', async () => {
    expect(await readToken('secret', await signToken('other', TOKEN))).toBeNull();
  });

  it('refuses a token whose claims were changed after signing', async () => {
    const [, signature] = (await signToken('secret', TOKEN)).split('.');
    const forged = btoa(JSON.stringify({ ...TOKEN, model: 'claude-fable-5-2' })).replace(/=+$/, '');
    expect(await readToken('secret', `${forged}.${signature}`)).toBeNull();
  });

  it('reads back a token past its expiry, for the caller to say it has expired', async () => {
    expect((await readToken('secret', await signToken('secret', { ...TOKEN, expires: NOW - 1 })))?.expires).toBe(
      NOW - 1,
    );
  });

  it('refuses text that isn’t a token at all', async () => {
    expect(await Promise.all(['', 'abc', 'a.b.c', '!!!.abc'].map((t) => readToken('secret', t)))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });
});
