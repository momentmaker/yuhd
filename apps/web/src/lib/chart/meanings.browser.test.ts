import { describe, expect, it, vi } from 'vitest';
import { meaningFor, startMeanings } from './meanings';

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
