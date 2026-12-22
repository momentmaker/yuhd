import { describe, expect, it } from 'vitest';
import { braidOf } from './braid.ts';

const BLOCKS = [
  { y: 100, traditions: ['hd' as const] },
  { y: 300, traditions: ['hd' as const, 'jy' as const] },
  { y: 600, traditions: ['jy' as const, 'bz' as const, 'hd' as const, 'sky' as const] },
];
/** Every point a path passes through, as [x, y]. */
const points = (d: string) =>
  [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[ ,]*(?:C|$))/g)].map((m): [number, number] => [Number(m[1]), Number(m[2])]);

describe('braidOf', () => {
  it('knots at each paragraph that draws on more than one tradition, larger for more', () => {
    const braid = braidOf(BLOCKS, 800, false);
    expect(braid.knots.map((k) => [k.y, k.size])).toEqual([
      [300, 2],
      [600, 3],
    ]);
  });

  it("runs each tradition's strand down its own lane, and into the middle at the knots it is part of", () => {
    // #given the braid of a page 800 pixels tall, in a desktop's gutter
    const braid = braidOf(BLOCKS, 800, false);
    const strand = (t: string) => points(braid.strands.find((s) => s.tradition === t)?.d ?? '');
    // #then Human Design's strand meets the middle at both knots, BaZi's only at the last
    expect(
      strand('hd')
        .filter(([x]) => x === 32)
        .map(([, y]) => y),
    ).toEqual([300, 600]);
    expect(
      strand('bz')
        .filter(([x]) => x === 32)
        .map(([, y]) => y),
    ).toEqual([600]);
    expect([strand('hd')[0], strand('hd').at(-1)]).toEqual([
      [14, 0],
      [14, 800],
    ]);
  });

  it('never runs a strand back up the page, however close two knots are', () => {
    const braid = braidOf(
      [
        { y: 200, traditions: ['hd', 'jy'] },
        { y: 240, traditions: ['hd', 'jy'] },
      ],
      500,
      false,
    );
    for (const strand of braid.strands) {
      const ys = points(strand.d).map(([, y]) => y);
      expect(ys).toEqual([...ys].sort((a, b) => a - b));
    }
  });

  it('draws one narrow braid at the page edge on a phone', () => {
    const braid = braidOf(BLOCKS, 800, true);
    expect([braid.width, points(braid.strands[0]?.d ?? '')[0]]).toEqual([22, [4, 0]]);
  });
});
