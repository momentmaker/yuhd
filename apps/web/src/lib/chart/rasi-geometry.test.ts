import { describe, expect, it } from 'vitest';
import { lagnaSign, nakshatraTicks, northHouses, placeGrahas, ringPoint, SIGNS, southCell } from './rasi-geometry.ts';
import { EXACT } from './testing.ts';

const grahas = EXACT.jyotish.grahas;
const at = (list: ReturnType<typeof placeGrahas>, graha: string) => list.find((p) => p.graha === graha);

describe('the rasi geometry', () => {
  it('puts the twelve signs around the border of the South Indian square, Pisces at the top left', () => {
    const cells = SIGNS.map((sign) => southCell(sign));
    expect(new Set(cells.map((c) => `${c.x},${c.y}`)).size).toBe(12);
    for (const c of cells) expect(c.x === 0 || c.x === 360 || c.y === 0 || c.y === 360).toBe(true);
    expect(southCell('pisces')).toEqual({ x: 0, y: 0 });
    expect(southCell('aries')).toEqual({ x: 120, y: 0 });
  });

  it('moves the Sun from Sagittarius in the D1 to Leo in the D9 and Aries in the D10', () => {
    expect(at(placeGrahas(grahas, 'd1', 'south', 'virgo', false), 'sun')).toMatchObject({
      sign: 'sagittarius',
      x: 14,
      y: 398,
    });
    expect(at(placeGrahas(grahas, 'd9', 'south', 'capricorn', false), 'sun')).toMatchObject({
      sign: 'leo',
      x: 374,
      y: 278,
    });
    expect(at(placeGrahas(grahas, 'd10', 'south', 'taurus', false), 'sun')).toMatchObject({
      sign: 'aries',
      x: 134,
      y: 38,
    });
  });

  it('stacks the grahas that share a sign, further apart on a phone', () => {
    const desktop = placeGrahas(grahas, 'd1', 'south', 'virgo', false).filter((p) => p.sign === 'sagittarius');
    expect(desktop.map((p) => [p.graha, p.y])).toEqual([
      ['sun', 398],
      ['mercury', 416],
      ['venus', 434],
    ]);
    const phone = placeGrahas(grahas, 'd1', 'south', 'virgo', true).filter((p) => p.sign === 'sagittarius');
    expect(phone.map((p) => p.y)).toEqual([398, 420, 442]);
  });

  it('counts the North Indian houses from the ascendant', () => {
    expect(lagnaSign(EXACT, 'd1')).toBe('virgo');
    expect(northHouses('virgo')[0]).toMatchObject({ sign: 'virgo', number: 6 });
    expect(northHouses(null)).toEqual([]);
    expect(at(placeGrahas(grahas, 'd1', 'north', 'virgo', false), 'sun')).toMatchObject({ x: 90, y: 226 });
  });

  it('traces the 27 nakshatras along the border, starting at the start of Aries', () => {
    expect(nakshatraTicks()).toHaveLength(27);
    expect(ringPoint(0)).toEqual({ x: 120, y: 0, nx: 0, ny: -1 });
    const end = ringPoint(359.99);
    expect(end.x).toBeCloseTo(119.92, 2);
    expect(end.y).toBe(0);
    expect(end.ny).toBe(-1);
  });

  it('runs the ring without a jump all the way round the border', () => {
    let last = ringPoint(0);
    for (let lon = 0.5; lon <= 360; lon += 0.5) {
      const next = ringPoint(lon);
      expect(Math.hypot(next.x - last.x, next.y - last.y)).toBeLessThanOrEqual(5);
      last = next;
    }
  });

  it('keeps six grahas in one South Indian sign inside the cell, in two columns with short names', () => {
    for (const [phone, count] of [
      [false, 6],
      [true, 5],
    ] as const) {
      const crowded = grahas.slice(0, count).map((g) => ({ ...g, sign: 'taurus' as const }));
      const placed = placeGrahas(crowded, 'd1', 'south', 'virgo', phone);
      const cell = southCell('taurus');
      expect(placed).toHaveLength(count);
      expect(Math.max(...placed.map((p) => p.y))).toBeLessThanOrEqual(cell.y + 114);
      expect(new Set(placed.map((p) => p.x))).toEqual(new Set([cell.x + 14, cell.x + 64]));
      expect(placed.every((p) => p.short)).toBe(true);
    }
  });

  it('puts six grahas in one North Indian house in two columns', () => {
    const crowded = grahas.slice(0, 6).map((g) => ({ ...g, sign: 'virgo' as const }));
    const placed = placeGrahas(crowded, 'd1', 'north', 'virgo', false);
    expect(new Set(placed.map((p) => p.x))).toEqual(new Set([178, 226]));
    expect(placed.every((p) => p.short)).toBe(true);
  });

  it('keeps full names in a cell that is not crowded', () => {
    expect(placeGrahas(grahas, 'd1', 'south', 'virgo', false).find((p) => p.sign === 'sagittarius')?.short).toBe(false);
  });
});
