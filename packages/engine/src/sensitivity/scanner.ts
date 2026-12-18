import { firstChange } from './window.ts';

export type Probe = {
  stepSeconds: number;
  fingerprint: (offsetSeconds: number) => string;
  evaluate: (offsetSeconds: number) => string;
};
export type Hold = { holdsSeconds: number | null; neighbor: string | null };
export const SCAN_LIMIT_SECONDS = 12 * 3600;

const BISECT_RESOLUTION_SECONDS = 0.01;

export function scanDirection(probe: Probe, direction: 1 | -1, limitSeconds: number = SCAN_LIMIT_SECONDS): Hold {
  const original = probe.evaluate(0);
  let from = 0;
  let fingerprint = probe.fingerprint(0);
  while (Math.abs(from) < limitSeconds) {
    const to = direction * Math.min(Math.abs(from) + probe.stepSeconds, limitSeconds);
    if (probe.fingerprint(to) === fingerprint) {
      from = to;
      continue;
    }
    const distance = firstChange(
      (d) => probe.fingerprint(direction * d),
      Math.abs(from),
      Math.abs(to),
      BISECT_RESOLUTION_SECONDS,
    );
    const changed = direction * distance;
    const held = direction * Math.max(Math.abs(from), distance - BISECT_RESOLUTION_SECONDS);
    const value = probe.evaluate(changed);
    if (value !== original) return { holdsSeconds: Math.floor(Math.abs(held)), neighbor: value };
    from = changed;
    fingerprint = probe.fingerprint(changed);
  }
  return { holdsSeconds: null, neighbor: null };
}
