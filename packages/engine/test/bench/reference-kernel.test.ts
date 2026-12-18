import { describe, expect, it } from 'vitest';
import { referenceKernel, timeReferenceKernel } from '../../bench/reference-kernel.ts';

describe('speed-budget reference kernel', () => {
  it('computes the pinned checksum, so the workload cannot change without re-measuring the reference', () => {
    expect(referenceKernel()).toBeCloseTo(-482573.1987222758, 4);
  });

  it('reports a positive median time', () => {
    expect(timeReferenceKernel(3)).toBeGreaterThan(0);
  });
});
