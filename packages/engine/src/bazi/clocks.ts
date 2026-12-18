import type { Moment } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';

export type WallClock = { year: number; month: number; day: number; hour: number; minute: number; second: number };
export const TERM_CLOCK_OFFSET_MINUTES = 480;

export function wallClockAt(unixMs: number, offsetMinutes: number): WallClock {
  const d = new Date(Math.floor((unixMs + offsetMinutes * 60_000) / 1000) * 1000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

export function unixMsOfWallClock(clock: WallClock, offsetMinutes: number): number {
  return (
    Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, clock.second) - offsetMinutes * 60_000
  );
}

export function termClock(moment: Moment): WallClock {
  return wallClockAt(moment.unixMs, TERM_CLOCK_OFFSET_MINUTES);
}

export function trueSolarOffsetMinutes(core: PositionCore, moment: Moment, lonDeg: number): number {
  return lonDeg * 4 + core.equationOfTimeMinutes(moment.jdUt);
}

export function trueSolarClock(core: PositionCore, moment: Moment, lonDeg: number): WallClock {
  return wallClockAt(moment.unixMs, trueSolarOffsetMinutes(core, moment, lonDeg));
}

export function formatWallClock(clock: WallClock): string {
  const p = (n: number, width = 2): string => String(n).padStart(width, '0');
  return `${p(clock.year, 4)}-${p(clock.month)}-${p(clock.day)}T${p(clock.hour)}:${p(clock.minute)}:${p(clock.second)}`;
}
