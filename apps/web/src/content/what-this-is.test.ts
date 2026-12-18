import { describe, expect, it } from 'vitest';
import { WHAT_THIS_IS } from './what-this-is.ts';

describe('what this is', () => {
  it('has a plain line for every kind of fact, without claiming physics', () => {
    for (const [kind, line] of Object.entries(WHAT_THIS_IS)) {
      expect(line.length, kind).toBeGreaterThan(40);
      expect(line, kind).not.toMatch(/\b(energy field|vibration|influences? you|causes?)\b/i);
    }
  });
});
