import { zoneOffsetSeconds } from '../../lib/birth/zone-offset';
import { horizontal, localSiderealDegrees, sunAt } from './astro';
import { eventsBetween, type SkyEvent, type SkyEventKind } from './calendar';

export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
/** How far the ruler reaches either side of now. */
export const SCRUB_DAYS = 30;
/** A moment this close to the shown time is the one under the needle. */
export const NEAR_MS = HOUR_MS;
/** Letting go with a moment's dot this close to the needle settles on it. */
export const SNAP_PX = 28;
/** The Sun's center at this altitude is sunrise or sunset: refraction plus the Sun's radius. */
export const SUNRISE_ALTITUDE = -0.833;
const SUN_STEP_MS = 10 * MINUTE_MS;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

export interface Moment {
  at: number;
  kind: SkyEventKind;
  sentence: string;
}

export interface Span {
  start: number;
  end: number;
}

export interface LocalDay extends Span {
  /** Days since 1970-01-01 on the zone's own calendar, so one key names one local day. */
  key: number;
  weekday: number;
  date: number;
  /** The instants the zone's clocks read 06:00, 12:00 and 18:00. */
  quarters: number[];
}

/** Every sky event from `days` before `now` to `days` after it, each worded for the page. */
export function momentsAround(now: number, days: number, word: (e: SkyEvent) => string): Moment[] {
  return eventsBetween(new Date(now - days * DAY_MS), 2 * days).map((e) => ({
    at: e.at.getTime(),
    kind: e.kind,
    sentence: word(e),
  }));
}

export function clampOffset(ms: number, days = SCRUB_DAYS): number {
  const reach = days * DAY_MS;
  return Math.min(reach, Math.max(-reach, ms));
}

function nearest(moments: readonly Moment[], at: number, within: number): Moment | null {
  let best: Moment | null = null;
  for (const m of moments) {
    const gap = Math.abs(m.at - at);
    if (gap <= within && (!best || gap < Math.abs(best.at - at))) best = m;
  }
  return best;
}

/** The moment under the needle: the closest within an hour of the shown time. */
export function momentNear(moments: readonly Moment[], at: number, within = NEAR_MS): Moment | null {
  return nearest(moments, at, within);
}

/** Where a released ruler settles: the closest moment whose dot lies within `withinPx` of the needle. */
export function snapTarget(
  moments: readonly Moment[],
  at: number,
  pxPerDay: number,
  withinPx = SNAP_PX,
): Moment | null {
  return nearest(moments, at, (withinPx / pxPerDay) * DAY_MS);
}

/** The first moment after the shown time, or the last one before it; one sat on is neither. */
export function stepMoment(moments: readonly Moment[], at: number, direction: -1 | 1): Moment | null {
  if (direction > 0) return moments.find((m) => m.at > at + MINUTE_MS) ?? null;
  return moments.findLast((m) => m.at < at - MINUTE_MS) ?? null;
}

const plural = (n: number, unit: string): string => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** Under a minute from the ruler's zero is the zero itself: the readout says so and the way back hides. */
export const atZero = (ms: number): boolean => Math.abs(ms) < MINUTE_MS;

/** An offset split the way a person says it: hours and minutes under a day, days and hours past it. */
function parts(ms: number): { days: number; hours: number; minutes: number } {
  const abs = Math.abs(ms);
  const minutes = Math.round(abs / MINUTE_MS);
  if (minutes < 24 * 60) return { days: 0, hours: Math.floor(minutes / 60), minutes: minutes % 60 };
  const hours = Math.round(abs / HOUR_MS);
  return { days: Math.floor(hours / 24), hours: hours % 24, minutes: 0 };
}

/** The same split, spelled out for a screen reader: "2 days 4 hours". */
function spokenParts(ms: number): string {
  const { days, hours, minutes } = parts(ms);
  const words = [
    days ? plural(days, 'day') : '',
    hours ? plural(hours, 'hour') : '',
    minutes ? plural(minutes, 'minute') : '',
  ];
  return words.filter(Boolean).join(' ');
}

/** The readout: "now" (or the zero's own word), "+3 h 20 min", "−2 days 4 h". */
export function offsetWords(ms: number, zeroWord = 'now'): string {
  if (atZero(ms)) return zeroWord;
  const sign = ms < 0 ? '−' : '+';
  const { days, hours, minutes } = parts(ms);
  const said = days
    ? [plural(days, 'day'), hours ? `${hours} h` : '']
    : [hours ? `${hours} h` : '', minutes ? `${minutes} min` : ''];
  return sign + said.filter(Boolean).join(' ');
}

/** What the slider says to a screen reader: "3 hours 20 minutes ahead", then the moment's sentence when on one. */
export function sliderValueText(ms: number, moment: Moment | null): string {
  const said = atZero(ms) ? 'now' : `${spokenParts(ms)} ${ms > 0 ? 'ahead' : 'back'}`;
  return moment ? `${said}. ${moment.sentence}` : said;
}

/** The same around a birth: "at your arrival", "3 hours after your arrival", "2 days before your arrival". */
export function arrivalValueText(ms: number, moment: Moment | null): string {
  const said = atZero(ms) ? 'at your arrival' : `${spokenParts(ms)} ${ms > 0 ? 'after' : 'before'} your arrival`;
  return moment ? `${said}. ${moment.sentence}` : said;
}

/** An offset in one rounded unit, as a title says it: minutes under an hour, hours under a day, otherwise days. */
function roundedWords(ms: number): string {
  const abs = Math.abs(ms);
  const minutes = Math.round(abs / MINUTE_MS);
  if (minutes < 60) return plural(minutes, 'minute');
  const hours = Math.round(abs / HOUR_MS);
  if (hours < 24) return plural(hours, 'hour');
  return plural(Math.round(abs / DAY_MS), 'day');
}

/** The title over a birth's sky: "The sky when you arrived.", "The sky 3 hours after you arrived." */
export function arrivalTitle(ms: number): string {
  if (atZero(ms)) return 'The sky when you arrived.';
  return `The sky ${roundedWords(ms)} ${ms > 0 ? 'after' : 'before'} you arrived.`;
}

/**
 * The instant a zone's clocks show a wall time, given as milliseconds since the epoch read as UTC. A known nearby
 * offset saves a lookup; the offset found at the first guess settles it.
 */
function instantOfWall(wallMs: number, timeZone: string, nearOffsetMs?: number): number {
  const guess = wallMs - (nearOffsetMs ?? zoneOffsetSeconds(timeZone, wallMs) * 1000);
  return wallMs - zoneOffsetSeconds(timeZone, guess) * 1000;
}

export function localDayKey(ms: number, timeZone: string): number {
  return Math.floor((ms + zoneOffsetSeconds(timeZone, ms) * 1000) / DAY_MS);
}

/** Every day on the zone's calendar that overlaps the span, midnight to midnight. */
export function localDays(from: number, to: number, timeZone: string): LocalDay[] {
  const days: LocalDay[] = [];
  let key = localDayKey(from, timeZone);
  let start = instantOfWall(key * DAY_MS, timeZone);
  while (start < to) {
    const offset = key * DAY_MS - start;
    const end = instantOfWall((key + 1) * DAY_MS, timeZone, offset);
    const wall = new Date(key * DAY_MS);
    const clocksChange = end - start !== DAY_MS;
    days.push({
      start,
      end,
      key,
      weekday: wall.getUTCDay(),
      date: wall.getUTCDate(),
      quarters: [6, 12, 18].map((h) =>
        clocksChange ? instantOfWall(key * DAY_MS + h * HOUR_MS, timeZone, offset) : start + h * HOUR_MS,
      ),
    });
    key += 1;
    start = end;
  }
  return days;
}

/** The label under a day's midnight tick: the zero's own day by its word ("today", "born"), others as "fri 19". */
export function dayLabel(day: LocalDay, zeroKey: number, zeroWord = 'today'): string {
  return day.key === zeroKey ? zeroWord : `${WEEKDAYS[day.weekday]} ${day.date}`;
}

/** A zone's wall clock at an instant, read back as UTC fields. */
const wallAt = (at: number, timeZone: string): Date => new Date(at + zoneOffsetSeconds(timeZone, at) * 1000);
const clockOf = (wall: Date): string =>
  `${String(wall.getUTCHours()).padStart(2, '0')}:${String(wall.getUTCMinutes()).padStart(2, '0')}`;

/** When a moment falls, said from now: "tomorrow, 21:32", "today, 04:10", or "wed 23, 19:28". */
export function momentDate(at: number, now: number, timeZone: string): string {
  const key = localDayKey(at, timeZone);
  const words: Record<number, string> = { [-1]: 'yesterday', 0: 'today', 1: 'tomorrow' };
  const day = words[key - localDayKey(now, timeZone)];
  const wall = wallAt(at, timeZone);
  return `${day ?? `${WEEKDAYS[wall.getUTCDay()]} ${wall.getUTCDate()}`}, ${clockOf(wall)}`;
}

/** When a moment falls around a birth, where "today" and "tomorrow" mean nothing: "dec 31, 04:12". */
export function plainMomentDate(at: number, timeZone: string): string {
  const wall = wallAt(at, timeZone);
  return `${MONTHS[wall.getUTCMonth()]} ${wall.getUTCDate()}, ${clockOf(wall)}`;
}

/** The Sun's altitude in degrees at a place and instant, from the home page's own sky model. */
export function sunAltitude(ms: number, lat: number, lon: number): number {
  const date = new Date(ms);
  const sun = sunAt(date);
  return horizontal(sun.ra, sun.dec, localSiderealDegrees(date, lon), lat).alt;
}

/**
 * The stretches of a span when the Sun is up at a place, sampled every 10 minutes; each sunrise and sunset is
 * placed between its two samples where the altitude crosses.
 */
export function daylight(span: Span, lat: number, lon: number): Span[] {
  const spans: Span[] = [];
  const cross = (t0: number, a0: number, t1: number, a1: number): number =>
    t0 + ((SUNRISE_ALTITUDE - a0) / (a1 - a0)) * (t1 - t0);
  let t = span.start;
  let alt = sunAltitude(t, lat, lon);
  let rose: number | null = alt > SUNRISE_ALTITUDE ? t : null;
  while (t < span.end) {
    const next = Math.min(t + SUN_STEP_MS, span.end);
    const nextAlt = sunAltitude(next, lat, lon);
    const up = nextAlt > SUNRISE_ALTITUDE;
    if (up && rose === null) rose = cross(t, alt, next, nextAlt);
    if (!up && rose !== null) {
      spans.push({ start: rose, end: cross(t, alt, next, nextAlt) });
      rose = null;
    }
    t = next;
    alt = nextAlt;
  }
  if (rose !== null) spans.push({ start: rose, end: span.end });
  return spans;
}
