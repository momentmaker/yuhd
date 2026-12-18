import { describe, expect, it } from 'vitest';
import { meaningLookup } from './meanings.ts';

describe('meaningLookup', () => {
  it('finds a meaning by citation ID across content files, and nothing for an unknown ID', () => {
    const lookup = meaningLookup({
      '../../content/meanings/hd.json': {
        meanings: { 'hd:authority:sacral': 'Your gut answers before your head does.' },
      },
      '../../content/meanings/bz.json': { meanings: { 'bz:day-master:jia': 'Tall timber.' } },
    });
    expect(lookup('hd:authority:sacral')).toBe('Your gut answers before your head does.');
    expect(lookup('bz:day-master:jia')).toBe('Tall timber.');
    expect(lookup('jy:moon:sign:leo')).toBeNull();
  });
});
