// apps/web/src/lib/chart/meanings.test.ts
import { describe, expect, it, vi } from 'vitest';

describe('the meanings the site loads (3c spec §5)', () => {
  it('lists only files directly in the meanings folder, never one in drafts/ below it (Review Focus 3)', async () => {
    // From Task 7 on, real drafts sit in drafts/ while this runs; the pattern must never reach them.
    const { MEANING_FILES } = await import('./meanings.ts');
    expect(
      Object.keys(MEANING_FILES).filter((path) => !/^\.\.\/\.\.\/content\/meanings\/[^/]+\.json$/.test(path)),
    ).toEqual([]);
  });

  it('gives nothing and starts no loading where no browser runs, as on a page rendered on the server (Review Focus 2)', async () => {
    const { meaningFor } = await import('./meanings.ts');
    expect(meaningFor('hd:type:reflector')).toBeNull();
  });

  it('keeps the page working when a family can’t load: one warning, the rest still loaded (Review Focus 1)', async () => {
    const { loadMeanings, meaningFor } = await import('./meanings.ts');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await loadMeanings({
      'gone.json': () => Promise.reject(new Error('offline')),
      'here.json': async () => ({ family: 'hd-types', meanings: { 'hd:type:projector': 'A guide.' } }),
    });
    expect([meaningFor('hd:type:projector'), warn.mock.calls.length]).toEqual(['A guide.', 1]);
    warn.mockRestore();
  });

  it('says which family couldn’t load and why, so a failure can be traced', async () => {
    // #given a family that fails to load
    const { loadMeanings } = await import('./meanings.ts');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // #when it is loaded
    await loadMeanings({ 'gone.json': () => Promise.reject(new Error('offline')) });
    // #then the warning carries the family and its reason
    expect(warn.mock.calls[0]?.slice(1)).toEqual([{ 'gone.json': new Error('offline') }]);
    warn.mockRestore();
  });

  it('finds a loaded meaning through the general key its ID steps back to (3c spec §3)', async () => {
    const { loadMeanings, meaningFor } = await import('./meanings.ts');
    await loadMeanings({
      'houses.json': async () => ({ family: 'jy-houses', meanings: { 'jy:house:3': 'The third.' } }),
    });
    expect(meaningFor('jy:mars:house:3')).toBe('The third.');
  });
});
