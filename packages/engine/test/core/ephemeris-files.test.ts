import { describe, expect, it, vi } from 'vitest';
import {
  defaultFetcher,
  EPHEMERIS_FILES,
  loadEphemerisFiles,
  verifyEphemerisFile,
} from '../../src/core/ephemeris-files.ts';

describe('ephemeris files', () => {
  it('loads both DE441 files and reads their headers', async () => {
    const files = await loadEphemerisFiles();
    expect(files.map((f) => f.file)).toEqual(['sepl_18.se1', 'semo_18.se1']);
    for (const file of files) expect(file.header).toContain('based on JPL Ephemeris DE441');
  });

  it('rejects a file whose bytes were changed', async () => {
    const spec = EPHEMERIS_FILES[0];
    const url = new URL(`../../ephe/${spec.file}`, import.meta.url);
    const data = new Uint8Array(await defaultFetcher(url));
    data[1000] ^= 0xff;
    await expect(verifyEphemerisFile(spec, data)).rejects.toMatchObject({ code: 'ephemeris-load-failed' });
  });

  it('rejects a truncated file', async () => {
    const spec = EPHEMERIS_FILES[1];
    await expect(verifyEphemerisFile(spec, new Uint8Array(10))).rejects.toMatchObject({
      code: 'ephemeris-load-failed',
    });
  });

  it('reports a missing local file as ephemeris-load-failed', async () => {
    const missing = new URL('../../ephe/does-not-exist.se1', import.meta.url);
    await expect(defaultFetcher(missing)).rejects.toMatchObject({ code: 'ephemeris-load-failed' });
  });

  it('says a secure context is needed when crypto.subtle is missing', async () => {
    vi.stubGlobal('crypto', {});
    try {
      await expect(verifyEphemerisFile(EPHEMERIS_FILES[1], new Uint8Array(10))).rejects.toMatchObject({
        code: 'ephemeris-load-failed',
        message: expect.stringContaining('secure context'),
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
