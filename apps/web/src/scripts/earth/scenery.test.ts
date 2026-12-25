import { describe, expect, it } from 'vitest';
import { kmBetween, pointOf } from '../../lib/earth/sphere.ts';
import { EARTH, TOKYO, tokyoBelonging } from '../../lib/earth/testing.ts';
import { sceneryOf } from './scenery.ts';

const AT = new Date('1990-12-30T13:49:32Z');

describe('sceneryOf', () => {
  it("draws each body where the engine's report has it overhead", () => {
    // #given the drawn sky's own positions, which are lighter than the engine's
    const { shown } = sceneryOf(AT, tokyoBelonging(), []);
    // #then each stands within 15 km of the engine's point, less than a line is wide
    expect(shown).toHaveLength(7);
    for (const { body, v } of shown) {
      const engine = EARTH.exact.overhead.find((point) => point.body === body);
      expect(engine && kmBetween(pointOf(v), engine)).toBeLessThan(15);
    }
  });

  it('has seven strong lines for an exact time, and the other 21 apart', () => {
    const { lines, others, rings, timed } = sceneryOf(AT, tokyoBelonging(), []);
    expect([lines.length, others.length, rings.length, timed]).toEqual([7, 21, 0, true]);
    const keys = [...lines, ...others].map(({ body, angle }) => `${body} ${angle}`);
    expect(new Set(keys).size).toBe(28);
  });

  it('has bands and no other lines for a time known within 15 minutes', () => {
    const { lines, others, band } = sceneryOf(AT, tokyoBelonging({ report: EARTH.range }), []);
    expect([lines.length, others.length, band]).toEqual([7, 0, true]);
    // #then a band's edges stand as far apart as its range turned the Earth
    const [first, last] = [lines[0]?.strands[0], lines[0]?.strands.at(-1)];
    const middle = Math.floor((first?.length ?? 0) / 2);
    const [west, east] = [first?.[middle], last?.[middle]];
    if (!west || !east) throw new Error('no band');
    expect(kmBetween(pointOf(west), pointOf(east))).toBeCloseTo(2 * EARTH.range.sweepDeg * 111.195, 0);
  });

  it('has only latitudes with no hour, the Moon’s as a band', () => {
    // #given a day the Moon moved 6.5° north, as it does near the equator
    const day = tokyoBelonging({ report: EARTH.day });
    const latitudes = day.latitudes.map((entry) =>
      entry.body === 'moon' ? { ...entry, lat: 6, south: 3, north: 9.5 } : entry,
    );
    const { lines, rings, timed } = sceneryOf(AT, { ...day, latitudes }, [TOKYO]);
    expect([lines.length, rings.length, timed]).toEqual([0, 7, false]);
    expect(rings.filter((ring) => ring.widthDeg > 0).map((ring) => ring.body)).toEqual(['moon']);
  });
});
