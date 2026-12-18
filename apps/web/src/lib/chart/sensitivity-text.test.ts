import { describe, expect, it } from 'vitest';
import { holdsText } from './sensitivity-text.ts';

describe('holdsText', () => {
  it.each([
    [540, 540, 'Holds if your birth time is right within ±9 minutes.'],
    [240, 720, 'Holds if your birth time is right within ±4 minutes: 4 minutes earlier or 12 minutes later.'],
    [
      null,
      3720,
      'Holds if your birth time is right within ±1 hour 2 minutes: more than 12 hours earlier or 1 hour 2 minutes later.',
    ],
    [30, 600, 'Holds only if your birth time is right to the minute: less than a minute earlier or 10 minutes later.'],
    [null, null, 'Holds for any birth time within 12 hours either way.'],
  ] as const)('%s s before, %s s after', (before, after, text) => {
    expect(holdsText({ holdsBeforeSeconds: before, holdsAfterSeconds: after })).toBe(text);
  });
});
