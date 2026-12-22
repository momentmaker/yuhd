import { describe, expect, it } from 'vitest';
import type { EclipticPositions } from '../chart/birth-sky.ts';
import { bookOf } from './book.ts';
import { constellationOf } from './constellation.ts';
import { parseReading } from './markdown.ts';

const SKY: EclipticPositions = {
  moon: { lon: 50, lat: 0 },
  jupiter: { lon: 112, lat: 0 },
  saturn: { lon: 290, lat: 0 },
};
const IDS = ['jy:moon:sign:taurus', 'jy:saturn:sign:capricorn', 'jy:jupiter:sign:cancer', 'jy:moon:house:9'];
const { pages } = bookOf(
  parseReading(
    [
      '## One',
      'Saturn ⟦jy:saturn:sign:capricorn⟧, the Moon ⟦jy:moon:sign:taurus⟧ and the Moon again ⟦jy:moon:house:9⟧.',
      '## Two',
      'Jupiter ⟦jy:jupiter:sign:cancer⟧ and a tag not in the chart ⟦jy:mars:sign:aries⟧.',
    ].join('\n\n'),
    new Set(IDS),
  ),
);
const named = (c: ReturnType<typeof constellationOf>) => c.stars.filter((s) => s.seen).map((s) => s.body);

describe('constellationOf', () => {
  it('joins the bodies the reading has cited so far, in the order it first cites them', () => {
    // #given the first page read
    const first = constellationOf(pages, 0, SKY);
    // #then Saturn and the Moon are its stars, joined by one line, with Jupiter still to come
    expect([named(first), first.lines.length, first.seen, first.all]).toEqual([['moon', 'saturn'], 1, 2, 3]);
  });

  it('adds each page’s stars, and completes on "Then and now"', () => {
    const last = constellationOf(pages, pages.length, SKY);
    expect([named(last), last.lines.length, last.seen, last.all]).toEqual([['moon', 'jupiter', 'saturn'], 2, 3, 3]);
  });

  it('sets each star where its body stood at birth, larger the more it is cited', () => {
    const c = constellationOf(pages, pages.length, SKY);
    const star = (body: string) => c.stars.find((s) => s.body === body);
    expect((star('moon')?.r ?? 0) > (star('jupiter')?.r ?? 0)).toBe(true);
    expect(c.stars.every((s) => Math.abs(((s.x - 110) / 92) ** 2 + ((s.y - 90) / 72) ** 2 - 1) < 0.01)).toBe(true);
  });

  it("rings the stars of the page being read, but not on the keepsake's cover, where the stars yet to come are left out", () => {
    const reading = constellationOf(pages, 1, SKY);
    const cover = constellationOf(pages.slice(0, 1), 1, SKY, { ink: true });
    expect([reading.stars.filter((s) => s.here).map((s) => s.body), cover.stars.filter((s) => s.here)]).toEqual([
      ['jupiter'],
      [],
    ]);
    expect(cover.stars.every((s) => s.seen)).toBe(true);
  });

  it('names the stars it has, for a screen reader, in the order they were cited', () => {
    expect(constellationOf(pages, pages.length, SKY).label).toBe(
      "This reading's constellation: Saturn, Moon and Jupiter",
    );
  });

  it('has no stars until the birth sky is placed', () => {
    expect(constellationOf(pages, 0, null).stars).toEqual([]);
  });
});
