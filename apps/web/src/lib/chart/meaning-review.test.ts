import { describe, expect, it } from 'vitest';
import { reviewPage } from './meaning-review.ts';

describe('a family’s review page (3c spec §7)', () => {
  const page = reviewPage([
    {
      family: 'jy-grahas-in-signs',
      status: 'draft',
      meanings: { 'jy:mars:sign:aries': 'Mars <rules> Aries.' },
    },
  ]);

  it('lists each meaning under its plain name, with its key, its word count, and the text escaped', () => {
    expect([
      page.startsWith('<!DOCTYPE html>'),
      page.includes('Mars in Aries'),
      page.includes('jy:mars:sign:aries'),
      page.includes('3 words'),
      page.includes('Mars &lt;rules&gt; Aries.'),
    ]).toEqual([true, true, true, true, true]);
  });

  it('flags the rules a meaning breaks, and the keys its family still lacks', () => {
    expect([page.includes('doesn’t name Jyotish'), page.includes('107 still to write')]).toEqual([true, true]);
  });
});
