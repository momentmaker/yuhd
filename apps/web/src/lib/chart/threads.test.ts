import { describe, expect, it } from 'vitest';
import { threadPath, threadRail, threadReach } from './threads.ts';

describe('threadPath', () => {
  it('curves from a placement up to the sky', () => {
    expect(threadPath({ x: 100, y: 800 }, { x: 400, y: 300 }, { phone: false, strong: true, firstTop: 700 })).toBe(
      'M100.0 800.0 C100.0 550.0, 400.0 550.0, 400.0 300.0',
    );
  });

  it('on a phone runs a stacked reading up the left of the column first, so it does not cross the readings above', () => {
    const d = threadPath({ x: 20, y: 900 }, { x: 200, y: 300 }, { phone: true, strong: true, firstTop: 700 });
    expect(d.startsWith('M20.0 900.0 Q9.0 900.0 9.0 888.0 L9.0 714.0 Q9.0 700.0 20.0 700.0 C20.0 500.0')).toBe(true);
  });

  it('does not detour above the sky when the first reading has scrolled up past the band', () => {
    const to = { x: 200, y: 37 };
    const d = threadPath({ x: 20, y: 900 }, to, { phone: true, strong: true, firstTop: -50 });
    const ys = (d.match(/-?\d+\.\d/g) ?? []).map(Number).filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(to.y - 1);
  });
});

describe('threadRail', () => {
  it('on a phone gives the stretch of a stacked reading’s thread that runs up the column’s left edge', () => {
    expect(threadRail({ x: 20, y: 900 }, { x: 200, y: 300 }, { phone: true, strong: true, firstTop: 700 })).toEqual({
      x: 9,
      top: 700,
      bottom: 900,
    });
  });

  it('gives none for the first reading, a lit placement, or a desktop', () => {
    const to = { x: 200, y: 300 };
    expect([
      threadRail({ x: 20, y: 700 }, to, { phone: true, strong: true, firstTop: 700 }),
      threadRail({ x: 20, y: 900 }, to, { phone: true, strong: false, firstTop: 700 }),
      threadRail({ x: 20, y: 900 }, to, { phone: false, strong: true, firstTop: 700 }),
    ]).toEqual([null, null, null]);
  });
});

describe('threadReach', () => {
  it('spans the threads’ ends, with room for a curve’s overshoot and the rings at its ends', () => {
    expect(
      threadReach(
        [
          { x: 400, y: 200 },
          { x: 100, y: 600 },
          { x: 700, y: 500 },
        ],
        { width: 1440, height: 900 },
      ),
    ).toEqual({ left: 60, top: 160, right: 740, bottom: 640 });
  });

  it('stops at the edges of the window', () => {
    expect(
      threadReach(
        [
          { x: 400, y: -100 },
          { x: 20, y: 880 },
        ],
        { width: 1440, height: 900 },
      ),
    ).toEqual({ left: 0, top: 0, right: 440, bottom: 900 });
  });
});
