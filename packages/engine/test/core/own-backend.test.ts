import { describe, expect, it, vi } from 'vitest';
import { defaultFetcher } from '../../src/core/ephemeris-files.ts';
import { createOwnBackend, instantiateSwiss } from '../../src/core/own-backend.ts';
import { loadRuntime } from '../../src/core/runtime.ts';

describe('runtime on the own SE 2.10.04 build', () => {
  it('loads Swiss Ephemeris 2.10.04 with both DE441 files', async () => {
    const runtime = await loadRuntime();
    expect(runtime.swiss.version).toBe('2.10.04');
    expect(runtime.swiss.ephemeris.map((e) => e.file)).toEqual(['sepl_18.se1', 'semo_18.se1']);
  });

  it('refuses a WASM file whose bytes changed', async () => {
    const tampered = async (url: URL): Promise<Uint8Array<ArrayBuffer>> => {
      const bytes = new Uint8Array(await defaultFetcher(url));
      if (url.pathname.endsWith('.wasm')) bytes[100] ^= 0xff;
      return bytes;
    };
    await expect(loadRuntime({ fetchFile: tampered })).rejects.toMatchObject({ code: 'wasm-load-failed' });
  });

  it('reports a WASM file that cannot be fetched as wasm-load-failed', async () => {
    const missing = async (url: URL): Promise<Uint8Array<ArrayBuffer>> => {
      if (url.pathname.endsWith('.wasm')) throw new Error('404');
      return defaultFetcher(url);
    };
    await expect(createOwnBackend(missing)).rejects.toMatchObject({ code: 'wasm-load-failed' });
  });

  it('says a secure context is needed when crypto.subtle is missing', async () => {
    vi.stubGlobal('crypto', {});
    try {
      await expect(createOwnBackend(async () => new Uint8Array(16))).rejects.toMatchObject({
        code: 'wasm-load-failed',
        message: expect.stringContaining('secure context'),
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('instantiation of the hashed bytes', () => {
  it('rejects bytes that do not compile as wasm-load-failed', async () => {
    await expect(instantiateSwiss(new Uint8Array(16), 'unused')).rejects.toMatchObject({ code: 'wasm-load-failed' });
  });

  it('instantiates exactly the bytes it was given, not a copy the glue loads itself', async () => {
    const emptyModule = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);
    await expect(instantiateSwiss(emptyModule, 'unused')).rejects.toMatchObject({ code: 'wasm-load-failed' });
  });
});
