import { describe, expect, it } from 'vitest';
import { gliding } from './gliding.ts';

describe('a body on a sky that runs through time', () => {
  it('is whole while it moves little enough to follow', () => {
    expect([gliding('Moon', 0.5), gliding('Sun', 5), gliding('Saturn', 100)]).toEqual([1, 1, 1]);
  });

  it('is gone while it jumps about: the Moon first, then the Sun, the slow planets last', () => {
    expect([gliding('Moon', 4), gliding('Sun', 4), gliding('Sun', 60), gliding('Saturn', 60)]).toEqual([0, 1, 0, 1]);
  });

  it('comes back steadily as the sky slows', () => {
    const slowing = [3, 2.5, 2, 1.5, 1].map((days) => gliding('Moon', days));
    expect(slowing).toEqual([...slowing].sort((a, b) => a - b));
  });
});
