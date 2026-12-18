import type { BirthInput } from '@yuhd/engine';
import type { Place } from '../places/places.ts';
import { zoneOffsetSeconds } from './zone-offset.ts';

export type DayPart = 'night' | 'morning' | 'afternoon' | 'evening';
export type TimeMode =
  | { kind: 'exact'; time: string }
  | { kind: 'rough'; time: string; widthMinutes: 15 | 60 | 180 }
  | { kind: 'part'; part: DayPart }
  | { kind: 'unknown' };
export type BirthPlace = Pick<Place, 'name' | 'label' | 'lat' | 'lon' | 'timeZone' | 'lmtUntil'>;
export type BirthDetails = { place: BirthPlace; date: string; time: TimeMode; fold: 'earlier' | 'later' | null };
export type Reading = { utcMs: number; offsetSeconds: number; basis: 'zone' | 'local-mean-time' };
export type InvalidReason = 'date' | 'time' | 'too-early' | 'future' | 'date-skipped' | 'too-long';
export type Resolved =
  | { status: 'ok'; time: BirthInput['time']; start: Reading; end: Reading }
  | { status: 'ambiguous'; earlier: Reading; later: Reading }
  /** suggestion is the wall time after the gap; suggestionDate is set only when that time falls on the next day. */
  | { status: 'skipped'; suggestion: string; suggestionDate?: string }
  | { status: 'invalid'; reason: InvalidReason };
export type Wall = { year: number; month: number; day: number; hour: number; minute: number };

export const EARLIEST_DATE = '1800-01-01';
const DAY_PARTS: Readonly<Record<DayPart, readonly [number, number]>> = {
  night: [0, 6],
  morning: [6, 12],
  afternoon: [12, 18],
  evening: [18, 24],
};
const MINUTE = 60_000;
const DAY = 86_400_000;
const MAX_WINDOW = 36 * 3_600_000;

const wallMs = (w: Wall): number => Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
function wallAt(ms: number): Wall {
  const d = new Date(ms);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}
const iso = (ms: number): string => new Date(ms).toISOString().replace('.000Z', 'Z');
const pad = (n: number): string => String(n).padStart(2, '0');

export function localMeanOffsetSeconds(lon: number): number {
  return Math.round((lon / 15) * 3600);
}

/** The clock offset in force at an instant: the birthplace's own mean time before its zone adopted standard time. */
export function offsetAt(place: BirthPlace, utcMs: number): number {
  return place.lmtUntil !== null && utcMs < place.lmtUntil
    ? localMeanOffsetSeconds(place.lon)
    : zoneOffsetSeconds(place.timeZone, utcMs);
}

function readingAt(place: BirthPlace, utcMs: number): Reading {
  const basis = place.lmtUntil !== null && utcMs < place.lmtUntil ? 'local-mean-time' : 'zone';
  return { utcMs, offsetSeconds: offsetAt(place, utcMs), basis };
}

/** Every instant a local wall-clock time names at the place, earliest first: none in a gap, two in a fold. */
export function readWallTime(wall: Wall, place: BirthPlace): Reading[] {
  const local = wallMs(wall);
  const candidates = new Set([-DAY, 0, DAY].map((shift) => offsetAt(place, local + shift)));
  if (place.lmtUntil !== null) candidates.add(localMeanOffsetSeconds(place.lon));
  const readings = new Map<number, Reading>();
  for (const offsetSeconds of candidates) {
    const utcMs = local - offsetSeconds * 1000;
    if (offsetAt(place, utcMs) === offsetSeconds) readings.set(utcMs, readingAt(place, utcMs));
  }
  return [...readings.values()].sort((a, b) => a.utcMs - b.utcMs);
}

type Transition = { utcMs: number; before: number; after: number };

/** The instant, to the second, the clocks jumped over a wall time that never showed. */
function transitionOver(wall: Wall, place: BirthPlace): Transition | null {
  const local = wallMs(wall);
  const instants = [-DAY, DAY].map((shift) => local - offsetAt(place, local + shift) * 1000);
  let lo = Math.min(...instants);
  let hi = Math.max(...instants);
  const start = offsetAt(place, lo);
  if (start === offsetAt(place, hi)) return null;
  while (hi - lo > 1000) {
    const mid = lo + Math.floor((hi - lo) / 2000) * 1000;
    if (offsetAt(place, mid) === start) lo = mid;
    else hi = mid;
  }
  return { utcMs: hi, before: offsetAt(place, hi - 1000), after: offsetAt(place, hi) };
}

function parseDate(text: string): Pick<Wall, 'year' | 'month' | 'day'> | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day
    ? { year, month, day }
    : null;
}

function parseClock(text: string): Pick<Wall, 'hour' | 'minute'> | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(text);
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

/** A window edge inside a gap is the instant the clocks jumped. */
function edge(wall: Wall, place: BirthPlace, which: 'start' | 'end'): Reading {
  const readings = readWallTime(wall, place);
  const found = which === 'start' ? readings[0] : readings[readings.length - 1];
  if (found) return found;
  const transition = transitionOver(wall, place);
  return readingAt(place, transition ? transition.utcMs : wallMs(wall) - offsetAt(place, wallMs(wall)) * 1000);
}

function dateWasSkipped(date: Pick<Wall, 'year' | 'month' | 'day'>, place: BirthPlace): boolean {
  return [0, 6, 12, 18].every((hour) => readWallTime({ ...date, hour, minute: 0 }, place).length === 0);
}

/** The same instant read with the offset from before the gap, shown on the clock after it, the next day if need be. */
function suggestAfterGap(wall: Wall, place: BirthPlace): Resolved {
  const transition = transitionOver(wall, place);
  if (!transition) return { status: 'invalid', reason: 'date-skipped' };
  const later = wallAt(wallMs(wall) + (transition.after - transition.before) * 1000);
  const suggestion = `${pad(later.hour)}:${pad(later.minute)}`;
  if (later.day === wall.day && later.month === wall.month && later.year === wall.year) {
    return { status: 'skipped', suggestion };
  }
  return { status: 'skipped', suggestion, suggestionDate: `${later.year}-${pad(later.month)}-${pad(later.day)}` };
}

function windowBetween(startWall: Wall, endWall: Wall, place: BirthPlace, nowMs: number, center?: Wall): Resolved {
  const start = edge(startWall, place, 'start');
  const latest = edge(endWall, place, 'end');
  if (center && latest.utcMs <= start.utcMs) return suggestAfterGap(center, place);
  const nowFloor = Math.floor(nowMs / MINUTE) * MINUTE;
  const end = latest.utcMs > nowFloor ? readingAt(place, nowFloor) : latest;
  if (start.utcMs >= end.utcMs) return { status: 'invalid', reason: 'future' };
  if (end.utcMs - start.utcMs > MAX_WINDOW) return { status: 'invalid', reason: 'too-long' };
  return {
    status: 'ok',
    time: { known: false, windowStartUtc: iso(start.utcMs), windowEndUtc: iso(end.utcMs) },
    start,
    end,
  };
}

function chooseReading(readings: Reading[], fold: BirthDetails['fold']): Reading | undefined {
  if (readings.length === 1) return readings[0];
  if (fold === 'earlier') return readings[0];
  if (fold === 'later') return readings[readings.length - 1];
  return undefined;
}

export function resolveBirth(details: BirthDetails, nowMs: number = Date.now()): Resolved {
  const date = parseDate(details.date);
  if (!date) return { status: 'invalid', reason: 'date' };
  if (details.date < EARLIEST_DATE) return { status: 'invalid', reason: 'too-early' };
  const { place, time } = details;
  if (dateWasSkipped(date, place)) return { status: 'invalid', reason: 'date-skipped' };
  if (time.kind === 'exact' || time.kind === 'rough') {
    const clock = parseClock(time.time);
    if (!clock) return { status: 'invalid', reason: 'time' };
    const wall: Wall = { ...date, ...clock };
    if (time.kind === 'rough') {
      const center = wallMs(wall);
      const width = time.widthMinutes * MINUTE;
      return windowBetween(wallAt(center - width), wallAt(center + width), place, nowMs, wall);
    }
    const readings = readWallTime(wall, place);
    if (readings.length === 0) return suggestAfterGap(wall, place);
    const chosen = chooseReading(readings, details.fold);
    const earliest = readings[0];
    const latest = readings[readings.length - 1];
    if (!chosen) {
      return earliest && latest
        ? { status: 'ambiguous', earlier: earliest, later: latest }
        : { status: 'invalid', reason: 'time' };
    }
    if (chosen.utcMs > nowMs) return { status: 'invalid', reason: 'future' };
    return { status: 'ok', time: { known: true, utc: iso(chosen.utcMs) }, start: chosen, end: chosen };
  }
  const [fromHour, toHour] = time.kind === 'part' ? DAY_PARTS[time.part] : [0, 24];
  const startWall: Wall = { ...date, hour: fromHour, minute: 0 };
  const endWall = wallAt(wallMs({ ...date, hour: 0, minute: 0 }) + toHour * 3_600_000);
  return windowBetween(startWall, endWall, place, nowMs);
}
