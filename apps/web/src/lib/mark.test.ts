import { describe, expect, it } from 'vitest';
import { MARK_LOOP, MARK_MERIDIAN_X, MARK_PATHS, MARK_SMALL_PATHS, MARK_SUN } from './mark';

describe('the mark, ゆ drawn with the sky’s lines', () => {
  it('sets the Sun on the meridian', () => {
    expect(MARK_SUN.cx).toBeCloseTo(MARK_MERIDIAN_X, 1);
  });

  it('sets the Sun on the Sun’s day, the loop, at its crossing above the center: noon', () => {
    // #given the loop as an upright ellipse
    const { cx, cy, rx, ry } = MARK_LOOP;
    // #then the Sun satisfies its equation, on the upper side
    const onLoop = ((MARK_SUN.cx - cx) / rx) ** 2 + ((MARK_SUN.cy - cy) / ry) ** 2;
    expect({ onLoop: Math.round(onLoop * 100) / 100, above: MARK_SUN.cy < cy }).toEqual({ onLoop: 1, above: true });
  });

  it('draws the meridian down the same line the Sun sits on, in both cuts', () => {
    expect([MARK_PATHS.meridian, MARK_SMALL_PATHS.meridian].map((d) => d.startsWith(`M ${MARK_MERIDIAN_X} `))).toEqual([
      true,
      true,
    ]);
  });

  it('drops the tail and the foot sweep from the small cut, which has no curves after its loop', () => {
    expect([MARK_SMALL_PATHS.loop.includes(' C '), MARK_SMALL_PATHS.meridian.includes(' C ')]).toEqual([false, false]);
  });
});
