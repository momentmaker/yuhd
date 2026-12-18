import { describe, expect, it } from 'vitest';
import { seasonTint } from './season';

describe('season tint', () => {
  it('sits on the anchor at the solstices', () => {
    expect(seasonTint(90)).toEqual([232, 170, 104]);
    expect(seasonTint(270)).toEqual([140, 162, 204]);
  });

  it('moves a little with each solar term and wraps the year', () => {
    expect(seasonTint(255)).not.toEqual(seasonTint(270));
    expect(seasonTint(359.9)).toHaveLength(3);
  });
});
