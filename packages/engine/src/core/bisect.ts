import { EngineError } from './errors.ts';

const DEFAULT_RESOLUTION_SECONDS = 0.01;

/** Precondition: `isBefore` is monotone, true at `lo` and false at `hi`; returns the first instant (within `resolutionSeconds`, default 0.01 s) where it is false. */
export function bisectInstant(
  isBefore: (jd: number) => boolean,
  lo: number,
  hi: number,
  resolutionSeconds = DEFAULT_RESOLUTION_SECONDS,
): number {
  if (!isBefore(lo) || isBefore(hi)) {
    throw new EngineError(
      'internal',
      `bisectInstant: interval is not bracketed: need isBefore(lo) true and isBefore(hi) false, lo=${lo} hi=${hi}`,
      { lo, hi },
    );
  }
  let a = lo;
  let b = hi;
  while ((b - a) * 86_400 > resolutionSeconds) {
    const mid = (a + b) / 2;
    if (isBefore(mid)) a = mid;
    else b = mid;
  }
  return b;
}
