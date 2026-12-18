import { describe, expect, it } from 'vitest';
import { defaultFetcher, sha256Hex } from '../../src/core/ephemeris-files.ts';
import { SWISS_WASM_SHA256 } from '../../src/core/wasm-sha256.ts';

const text = new TextDecoder().decode(await defaultFetcher(new URL('../../wasm/SHA256SUMS', import.meta.url)));
const sums = new Map(
  text
    .trim()
    .split('\n')
    .map((line) => [line.split(/\s+/)[1], line.split(/\s+/)[0]]),
);

const rawGlue = import.meta.glob<string>('../../wasm/swisseph.mjs', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('own Swiss Ephemeris build', () => {
  it('bakes the committed swisseph.wasm hash into the loader', () => {
    expect(SWISS_WASM_SHA256).toBe(sums.get('swisseph.wasm'));
  });

  it('ships the swisseph.wasm bytes SHA256SUMS describes', async () => {
    const bytes = await defaultFetcher(new URL('../../wasm/swisseph.wasm', import.meta.url));
    expect(await sha256Hex(bytes, 'wasm-load-failed')).toBe(sums.get('swisseph.wasm'));
  });

  it('ships the swisseph.mjs text SHA256SUMS describes', async () => {
    const raw = Object.values(rawGlue)[0];
    expect(await sha256Hex(new TextEncoder().encode(raw), 'wasm-load-failed')).toBe(sums.get('swisseph.mjs'));
  });
});
