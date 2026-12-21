import type { SensitivityEntry } from '@yuhd/engine';

const plural = (n: number, unit: string): string => `${n} ${unit}${n === 1 ? '' : 's'}`;

/**
 * Whole minutes, rounded down. Birth times are written to the minute, so a margin of 9 min 59 s means a time written
 * 10 minutes off would change the fact: "±9 minutes" is the largest whole-minute error that still holds.
 */
function duration(seconds: number): string {
  if (seconds < 60) return 'less than a minute';
  if (seconds < 3600) return plural(Math.floor(seconds / 60), 'minute');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return minutes > 0 ? `${plural(hours, 'hour')} ${plural(minutes, 'minute')}` : plural(hours, 'hour');
}

const side = (seconds: number | null): string => (seconds === null ? 'more than 12 hours' : duration(seconds));

/** How far the birth time can move before a conclusion changes (the engine scans 12 hours each way). */
export function holdsText(entry: Pick<SensitivityEntry, 'holdsBeforeSeconds' | 'holdsAfterSeconds'>): string {
  const { holdsBeforeSeconds: before, holdsAfterSeconds: after } = entry;
  if (before === null && after === null) return 'Holds for any birth time within 12 hours either way.';
  const least = Math.min(before ?? Number.POSITIVE_INFINITY, after ?? Number.POSITIVE_INFINITY);
  const head =
    least < 60
      ? 'Holds only if your birth time is right to the minute'
      : `Holds if your birth time is right within ±${duration(least)}`;
  return before === after ? `${head}.` : `${head}: ${side(before)} earlier or ${side(after)} later.`;
}
