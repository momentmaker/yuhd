import { describe, expect, it } from 'vitest';
import {
  dustAt,
  dustLeft,
  FIGURE_SHOWN_AT,
  figureAlpha,
  GATHER_MS,
  GATHERED_AT,
  pointsAlong,
  scatterDust,
  scatterInBox,
} from './stardust';

/** The home page's birth mark as it was written before this module, kept as the oracle the shared code must match. */
function homeScatter(targets: { x: number; y: number }[], width: number, horizonY: number) {
  let s = 31;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  return targets.map((to) => ({
    from: { x: rnd() * width, y: rnd() * horizonY * 0.95 },
    to,
    delay: rnd() * 0.35,
    twinkle: rnd() * Math.PI * 2,
  }));
}
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeInOut = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

describe('stardust', () => {
  const targets = [
    { x: 10, y: 20 },
    { x: 300, y: 140 },
    { x: -40, y: 75 },
  ];

  it('scatters exactly as the home page birth mark did', () => {
    const shared = scatterDust(targets, { width: 800, top: 0, bottom: 620 * 0.95 }, 31);
    const home = homeScatter(targets, 800, 620);
    shared.forEach((dust, i) => {
      const old = home[i];
      if (!old) throw new Error(`no grain ${i}`);
      expect(dust.from.x).toBeCloseTo(old.from.x, 9);
      expect(dust.from.y).toBeCloseTo(old.from.y, 9);
      expect(dust.to).toEqual(old.to);
      expect(dust.delay).toBeCloseTo(old.delay, 12);
      expect(dust.twinkle).toBeCloseTo(old.twinkle, 12);
    });
  });

  it('moves each grain as the home page did, from where it starts to where it settles', () => {
    const [dust] = scatterDust(targets, { width: 800, top: 0, bottom: 589 }, 31);
    if (!dust) throw new Error('one grain');
    for (const u of [0, 0.2, 0.5, 0.9, 1.2]) {
      const k = easeInOut((u - dust.delay) / 0.65);
      const frame = dustAt(dust, u, 1234);
      expect(frame.x).toBeCloseTo(dust.from.x + (dust.to.x - dust.from.x) * k, 9);
      expect(frame.y).toBeCloseTo(dust.from.y + (dust.to.y - dust.from.y) * k - Math.sin(k * Math.PI) * 30, 9);
      expect(frame.alpha).toBeCloseTo((0.3 + 0.5 * k) * (0.75 + 0.25 * Math.sin(1234 / 400 + dust.twinkle)), 9);
    }
    const settled = dustAt(dust, 1.4, 0);
    expect(settled.x).toBeCloseTo(10, 9);
    expect(settled.y).toBeCloseTo(20, 9);
    expect(settled.settle).toBeCloseTo(1, 9);
  });

  it('brings the figure in as the dust settles', () => {
    expect(figureAlpha(0.5)).toBe(0);
    expect(figureAlpha(1.25)).toBe(1);
    expect(GATHER_MS).toBe(2600);
  });

  describe('a chart’s grains', () => {
    const box = { width: 400, top: 200, height: 300 };
    const grains = scatterInBox(targets, box, 11);

    it('start inside the figure’s own box, not across the sky', () => {
      for (const grain of grains) {
        expect(grain.from.x).toBeGreaterThanOrEqual(0);
        expect(grain.from.x).toBeLessThanOrEqual(box.width);
        expect(grain.from.y).toBeGreaterThanOrEqual(box.top);
        expect(grain.from.y).toBeLessThanOrEqual(box.top + box.height);
      }
    });

    it('start around a narrow figure, not across a box far wider than it, so they gather in place (a deferred minor)', () => {
      // #given a figure 165 px wide in a 1000 px box, as a bodygraph in a page's figure row
      const narrow = Array.from({ length: 40 }, (_, i) => ({ x: 400 + (i * 165) / 39, y: 250 + (i % 7) * 20 }));
      const wide = { width: 1000, top: 200, height: 300 };
      // #then every grain starts within a little of the figure's own sides
      for (const grain of scatterInBox(narrow, wide, 7)) {
        expect(grain.from.x).toBeGreaterThanOrEqual(400 - 60);
        expect(grain.from.x).toBeLessThanOrEqual(565 + 60);
      }
    });

    it('are at least half as bright before they move as when they arrive', () => {
      for (const grain of grains) {
        expect(dustAt(grain, 0, 1234).alpha).toBeGreaterThanOrEqual(dustAt(grain, 1, 1234).alpha / 2);
      }
    });

    it('arrive as bright as the home page birth mark’s grains do', () => {
      const [home] = scatterDust(targets, { width: 800, top: 0, bottom: 589 }, 31);
      const [chart] = grains;
      if (!home || !chart) throw new Error('one grain each');
      const twinkle = (dust: { twinkle: number }): number => 0.75 + 0.25 * Math.sin(1234 / 400 + dust.twinkle);
      expect(dustAt(chart, 1, 1234).alpha / twinkle(chart)).toBeCloseTo(dustAt(home, 1, 1234).alpha / twinkle(home), 9);
    });

    it('settle on their targets', () => {
      grains.forEach((grain, i) => {
        const settled = dustAt(grain, GATHERED_AT, 0);
        expect(settled.x).toBeCloseTo(targets[i]?.x ?? Number.NaN, 9);
        expect(settled.y).toBeCloseTo(targets[i]?.y ?? Number.NaN, 9);
        expect(settled.settle).toBeCloseTo(1, 9);
      });
    });

    it('scatter the same way for the same seed', () => {
      expect(scatterInBox(targets, box, 11)).toEqual(grains);
    });

    it('fade out as the figure comes in, all there until every grain has arrived and gone once it shows in full', () => {
      expect([dustLeft(0.5), dustLeft(1), dustLeft(FIGURE_SHOWN_AT)]).toEqual([1, 1, 0]);
    });
  });

  it('shows the figure in full at FIGURE_SHOWN_AT', () => {
    expect(figureAlpha(FIGURE_SHOWN_AT)).toBe(1);
  });

  it('spreads points evenly along a figure', () => {
    expect(
      pointsAlong(
        [
          [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
          ],
          [
            { x: 10, y: 0 },
            { x: 10, y: 10 },
          ],
        ],
        4,
      ),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
    ]);
    expect(pointsAlong([], 4)).toEqual([]);
  });
});
