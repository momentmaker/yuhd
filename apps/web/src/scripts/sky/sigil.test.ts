import { describe, expect, it } from 'vitest';
import { sigilFor, sigilTargets } from './sigil';

describe('sigil', () => {
  it('joins the bodies in zodiac order on the orbit', () => {
    const s = sigilFor([300, 10, 120], 200);
    expect(s.figure).toHaveLength(3);
    const again = sigilFor([10, 120, 300], 200);
    expect(again.figure).toEqual(s.figure);
  });

  it('keeps every figure point on the tilted orbit, inside the mark', () => {
    for (const p of sigilFor([0, 45, 90, 180, 270], 200).figure) {
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(0.46 * 200 + 0.001);
    }
  });

  it('spreads the requested number of targets along its lines', () => {
    expect(sigilTargets(sigilFor([0, 90, 200], 200), 300)).toHaveLength(300);
  });
});
