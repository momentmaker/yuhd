import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeaningFile } from './meaning-keys';
import { keepLoadingMeanings, meaningFor, startMeanings } from './meanings';

/** A family that fails to load the first `failures` times it is asked for, then gives the one meaning. */
function failingFirst(failures: number, key: string, text: string) {
  return vi.fn(async (): Promise<MeaningFile> => {
    if (failures-- > 0) throw new TypeError('Failed to fetch dynamically imported module');
    return { family: 'hd-types', meanings: { [key]: text } };
  });
}

describe('keeping after families that failed to load (3c review M3)', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it('tries a family that failed again after a while, and shows its meanings once it loads', async () => {
    // #given a family whose first load fails
    const load = failingFirst(1, 'hd:type:projector', 'A retried meaning.');
    // #when the page keeps loading, trying again after 10 ms
    void keepLoadingMeanings({ 'hd-types.json': load }, { retryAfter: 10 });
    // #then the second try brings its meaning
    await expect.poll(() => meaningFor('hd:type:projector')).toBe('A retried meaning.');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('tries again as soon as the browser is back online, without waiting out the while', async () => {
    // #given a family whose first load fails, and a long wait before trying again
    const load = failingFirst(1, 'hd:type:reflector', 'Back online.');
    void keepLoadingMeanings({ 'hd-types.json': load }, { retryAfter: 60_000 });
    await expect.poll(() => load.mock.calls.length).toBe(1);
    // #when the browser comes back online
    dispatchEvent(new Event('online'));
    // #then the family loads at once
    await expect.poll(() => meaningFor('hd:type:reflector')).toBe('Back online.');
  });

  it('gives up after its retries, so a family that is gone is not asked for forever', async () => {
    // #given a family that always fails
    const load = failingFirst(Number.POSITIVE_INFINITY, 'hd:type:none', 'Never.');
    // #when the page keeps loading with two retries
    await keepLoadingMeanings({ 'hd-types.json': load }, { retries: 2, retryAfter: 1 });
    // #then it was asked for three times in all
    expect(load).toHaveBeenCalledTimes(3);
  });
});

describe('starting the meanings, as a page does on mount (3c spec §5, the final review)', () => {
  it('loads the families once the page has loaded, and only once however often it is started', async () => {
    // #given a family to load, and the start called twice
    const load = vi.fn(async () => ({ family: 'hd-types', meanings: { 'hd:type:generator': 'A builder.' } }));
    startMeanings({ 'hd-types.json': load });
    startMeanings({ 'hd-types.json': load });
    // #then its meanings arrive, loaded once
    await expect.poll(() => meaningFor('hd:type:generator')).toBe('A builder.');
    expect(load).toHaveBeenCalledTimes(1);
  });
});
