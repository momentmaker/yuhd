import { describe, expect, it } from 'vitest';
import { DISSOLVE_MS, FLIGHT_MS, grainAt, grainsFrom, moteAt, motesFrom } from './stardust.ts';

describe("a turned page's dust", () => {
  const lines = [
    { left: 100, top: 200, width: 560, height: 30 },
    { left: 100, top: 240, width: 70, height: 30 },
  ];

  it('scatters grains over each line of the old page, more for longer lines, at most 40 a line', () => {
    const grains = grainsFrom(lines, 7);
    expect(grains.length).toBe(40 + 5);
    expect(grains.every((g) => g.x >= 100 && g.x <= 660 && g.y >= 200 && g.y <= 270)).toBe(true);
  });

  it('drifts each grain upward and fades it out by the end of the turn', () => {
    const [grain] = grainsFrom(lines, 7);
    const start = grain ? grainAt(grain, 0) : null;
    const end = grain ? grainAt(grain, DISSOLVE_MS) : null;
    expect([(end?.y ?? 0) < (start?.y ?? 0), start?.alpha, end?.alpha]).toEqual([true, 0.75, 0]);
  });

  it('scatters the same dust for the same seed', () => {
    expect(grainsFrom(lines, 3)).toEqual(grainsFrom(lines, 3));
  });
});

describe("a checked tag's flight home", () => {
  it('sends a found mark’s motes to its bodies on the band, settling as light', () => {
    // #given a mark citing two bodies
    const motes = motesFrom(
      { x: 300, y: 600 },
      [
        { x: 500, y: 30 },
        { x: 700, y: 40 },
      ],
      true,
      1,
    );
    // #then fourteen motes fly, half to each body, land within a few pixels of it lit, and fade out as the flight ends
    const arriving = motes.map((m) => moteAt(m, 0.8));
    const landed = motes.map((m) => moteAt(m, 1));
    expect(motes.length).toBe(14);
    expect(landed.filter((p) => Math.abs(p.x - 500) < 4 && Math.abs(p.y - 30) < 4).length).toBe(7);
    expect([arriving.every((p) => p.alpha > 0.3), landed.every((p) => p.alpha === 0)]).toEqual([true, true]);
  });

  it('flies for a second, short enough to read as the answer to Check it', () => {
    expect(FLIGHT_MS).toBe(1000);
  });

  it('lets a tag not in the chart drift near its mark and fade out', () => {
    const motes = motesFrom({ x: 300, y: 600 }, [], false, 1);
    const landed = motes.map((m) => moteAt(m, 1));
    expect(landed.every((p) => Math.abs(p.x - 300) < 64 && p.alpha === 0)).toBe(true);
  });

  it('arcs up on its way, highest midway', () => {
    const [mote] = motesFrom({ x: 300, y: 600 }, [{ x: 300, y: 30 }], true, 1);
    const straight = mote ? mote.y + (mote.ty - mote.y) * (1 - (1 - 0.5) ** 3) : 0;
    expect(mote ? moteAt(mote, 0.5).y : 0).toBeLessThan(straight);
  });
});
