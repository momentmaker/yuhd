import { describe, expect, it } from 'vitest';
import { meaningKeys, meaningLookup } from './meaning-keys.ts';

describe('meaningKeys (3c spec §3)', () => {
  it.each([
    ['hd:personality:sun:34.2', 'hd:gate:34'],
    ['hd:design:moon:1.6', 'hd:gate:1'],
    ['hd:gate:34.2', 'hd:gate:34'],
    ['hd:cross:rax:13-7-1-2', 'hd:cross:rax'],
    ['jy:lagna:nakshatra:mula:3', 'jy:nakshatra:mula'],
    ['jy:mars:nakshatra:mula:3', 'jy:nakshatra:mula'],
    ['jy:mars:nakshatra:mula', 'jy:nakshatra:mula'],
    ['jy:mars:house:3', 'jy:house:3'],
    ['jy:house:9:lord:mercury', 'jy:house:9'],
    ['jy:venus:dignity:exalted', 'jy:dignity:exalted'],
    ['jy:saturn:retrograde', 'jy:retrograde'],
    ['jy:venus:vargottama', 'jy:vargottama'],
    ['jy:dasha:saturn:venus:moon', 'jy:pratyantar:moon'],
    ['bz:pillar:month:jia-zi', 'bz:pillar:jia-zi'],
    ['bz:luck:jia-zi', 'bz:pillar:jia-zi'],
    ['bz:annual:2027:ding-wei', 'bz:pillar:ding-wei'],
    ['bz:hidden:day:gui', 'bz:stem:gui'],
    ['bz:ten-god:month:zheng-yin', 'bz:ten-god:zheng-yin'],
    ['bz:ten-god:day:hidden:pian-yin', 'bz:ten-god:pian-yin'],
  ])('steps %s back to %s, after the exact ID', (id, general) => {
    expect(meaningKeys(id)).toEqual([id, general]);
  });

  it('gives only the exact key for an ID with no general form, and for a meaning key itself', () => {
    expect([
      meaningKeys('hd:type:manifestor'),
      meaningKeys('jy:dasha:saturn:venus'),
      meaningKeys('bz:pillar:jia-zi'),
      meaningKeys('jy:retrograde'),
      meaningKeys('jy:mars:d9:aries'),
    ]).toEqual([
      ['hd:type:manifestor'],
      ['jy:dasha:saturn:venus'],
      ['bz:pillar:jia-zi'],
      ['jy:retrograde'],
      ['jy:mars:d9:aries'],
    ]);
  });
});

describe('meaningLookup', () => {
  const files = {
    'a.json': { family: 'jy-houses', meanings: { 'jy:house:3': 'The third house.' } },
    'b.json': { family: 'jy-grahas-in-signs', meanings: { 'jy:mars:sign:aries': 'Mars in Aries.' } },
  };

  it('finds a meaning by its exact ID, or by the general one it steps back to, and nothing for an unknown ID', () => {
    const lookup = meaningLookup(files);
    expect([lookup('jy:mars:sign:aries'), lookup('jy:mars:house:3'), lookup('jy:moon:sign:leo')]).toEqual([
      'Mars in Aries.',
      'The third house.',
      null,
    ]);
  });

  it('gives the exact meaning over the general one when both exist (Review Focus 5)', () => {
    const lookup = meaningLookup({
      ...files,
      'c.json': { family: 'x', meanings: { 'jy:mars:house:3': 'Mars in the third.' } },
    });
    expect(lookup('jy:mars:house:3')).toBe('Mars in the third.');
  });
});
