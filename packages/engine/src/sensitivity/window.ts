import { bisectInstant } from '../core/bisect.ts';
import type { FactVariation, ValueShare } from '../envelope/types.ts';

export type FactSampler = (offsetSeconds: number) => ReadonlyMap<string, string>;
export type Segment = { value: string; from: number; to: number };

export const WINDOW_STEP_SECONDS = 600;

const SECONDS_PER_DAY = 86_400;

/** Precondition: `valueAt(from)` differs from `valueAt(to)`, so a change is bracketed. */
export function firstChange(valueAt: (t: number) => string, from: number, to: number, resolutionSeconds = 1): number {
  const initial = valueAt(from);
  const loDay = from / SECONDS_PER_DAY;
  const hiDay = to / SECONDS_PER_DAY;
  // The day scaling does not round-trip exactly, so the two ends map back to the caller's own offsets.
  const secondsOf = (day: number): number => (day === loDay ? from : day === hiDay ? to : day * SECONDS_PER_DAY);
  return secondsOf(bisectInstant((day) => valueAt(secondsOf(day)) === initial, loDay, hiDay, resolutionSeconds));
}

export function sweepFacts(sample: FactSampler, durationSeconds: number, stepSeconds: number): Map<string, Segment[]> {
  const cache = new Map<number, ReadonlyMap<string, string>>();
  const factsAt = (t: number): ReadonlyMap<string, string> => {
    const hit = cache.get(t);
    if (hit) return hit;
    const fresh = sample(t);
    cache.set(t, fresh);
    return fresh;
  };
  const factValue =
    (key: string) =>
    (t: number): string =>
      factsAt(t).get(key) ?? 'null';
  const keys = [...factsAt(0).keys()];
  const segments = new Map(
    keys.map((key): [string, Segment[]] => [key, [{ value: factValue(key)(0), from: 0, to: durationSeconds }]]),
  );
  for (let a = 0; a < durationSeconds; a += stepSeconds) {
    const b = Math.min(a + stepSeconds, durationSeconds);
    for (const key of keys) {
      const at = factValue(key);
      const list = segments.get(key) ?? [];
      let lo = a;
      while (at(lo) !== at(b)) {
        const change = firstChange(at, lo, b);
        list[list.length - 1].to = change;
        list.push({ value: at(change), from: change, to: durationSeconds });
        lo = change;
      }
    }
  }
  return segments;
}

const byCodeUnit = (x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0);

export function summarizeSegments(
  segments: readonly Segment[],
  durationSeconds: number,
  keepShare: number,
  isoAt: (offset: number) => string,
): FactVariation {
  const byValue = new Map<string, { seconds: number; ranges: ValueShare['ranges'] }>();
  for (const segment of segments) {
    const entry = byValue.get(segment.value) ?? { seconds: 0, ranges: [] };
    entry.seconds += segment.to - segment.from;
    entry.ranges.push({ fromUtc: isoAt(segment.from), toUtc: isoAt(segment.to) });
    byValue.set(segment.value, entry);
  }
  const ordered = [...byValue.entries()].sort(([xv, x], [yv, y]) => y.seconds - x.seconds || byCodeUnit(xv, yv));
  const values: ValueShare[] = ordered.map(([value, { seconds, ranges }]) => ({
    value,
    share: seconds / durationSeconds,
    ranges,
  }));
  const top = values[0];
  const kept = top.share >= keepShare ? top.value : null;
  return { kept, share: kept === null ? null : top.share, values };
}
