import { invalid } from './errors.ts';

export type UtcParts = { year: number; month: number; day: number; hour: number; minute: number; second: number };
export type Moment = { jdUt: number; unixMs: number };

export const MIN_YEAR = 1583;
export const MAX_YEAR = 2999;
export const UNIX_EPOCH_JD = 2440587.5;
const MS_PER_DAY = 86_400_000;
const ISO_UTC = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2}(?:\.\d{1,3})?)Z$/;

export function unixMsOf(parts: UtcParts): number {
  return (
    Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, 0) + Math.round(parts.second * 1000)
  );
}

export function parseUtc(iso: string, field: string): UtcParts {
  const match = ISO_UTC.exec(iso);
  if (!match) throw invalid(field, `expected an ISO 8601 UTC time such as 1990-12-30T13:49:32Z, got "${iso}"`);
  const [year, month, day, hour, minute] = [match[1], match[2], match[3], match[4], match[5]].map(Number);
  const second = Number(match[6]);
  if (year < MIN_YEAR || year > MAX_YEAR) throw invalid(field, `year must be between ${MIN_YEAR} and ${MAX_YEAR}`);
  const check = new Date(Date.UTC(year, month - 1, day));
  const realDate = check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
  if (!realDate || hour > 23 || minute > 59 || second >= 60) {
    throw invalid(field, `"${iso}" is not a real date and time`);
  }
  return { year, month, day, hour, minute, second };
}

export function shiftMoment(moment: Moment, seconds: number): Moment {
  return { jdUt: moment.jdUt + seconds / 86_400, unixMs: moment.unixMs + seconds * 1000 };
}

export function momentFromJd(anchor: Moment, jdUt: number): Moment {
  return { jdUt, unixMs: anchor.unixMs + (jdUt - anchor.jdUt) * MS_PER_DAY };
}

export function momentFromUnixMs(unixMs: number): Moment {
  return { jdUt: UNIX_EPOCH_JD + unixMs / MS_PER_DAY, unixMs };
}

export function isoFromUnixMs(ms: number): string {
  return new Date(Math.round(ms)).toISOString();
}

export function isoFromJd(anchor: Moment, jdUt: number): string {
  return isoFromUnixMs(momentFromJd(anchor, jdUt).unixMs);
}
