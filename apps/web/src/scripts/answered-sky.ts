import {
  type BirthPlace,
  EARLIEST_DATE,
  offsetAt,
  type Resolved,
  resolveBirth,
  type TimeMode,
} from '../lib/birth/resolve.ts';
import { clockTime, theirDate, theirTime } from './sky/clock-words.ts';
import type { Place } from './sky/places.ts';

/** What the birth sentence says so far; an unanswered blank is empty, or null for the city. */
export type Answers = { date: string; time: TimeMode; place: BirthPlace | null };
export type SkyAsked = { at: number; place: Place };

function momentOf(resolved: Resolved): number | null {
  if (resolved.status === 'ok') return Math.round((resolved.start.utcMs + resolved.end.utcMs) / 2);
  return resolved.status === 'ambiguous' ? resolved.earlier.utcMs : null;
}

/**
 * The sky the answers ask for so far, or none: a whole date, a city, or both. What they don't say yet stays as it is
 * tonight. It reads them as the chart will (resolveBirth), so the sky stands where "Looks right" then finds it.
 */
export function answeredSky(answers: Answers, tonight: SkyAsked, nowMs: number): SkyAsked | null {
  const { name, lat, lon, timeZone } = answers.place ?? tonight.place;
  const place: Place = { name, lat, lon, timeZone };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(answers.date) || answers.date < EARLIEST_DATE)
    return answers.place ? { at: tonight.at, place } : null;
  const untimed = 'time' in answers.time && answers.time.time === '';
  const time: TimeMode = untimed
    ? { kind: 'exact', time: clockTime(new Date(tonight.at), tonight.place.timeZone) }
    : answers.time;
  const details = { place: answers.place ?? { ...place, label: name, lmtUntil: null }, time, fold: null };
  let resolved = resolveBirth({ ...details, date: answers.date }, nowMs);
  if (resolved.status === 'skipped')
    resolved = resolveBirth(
      { ...details, date: resolved.suggestionDate ?? answers.date, time: { kind: 'exact', time: resolved.suggestion } },
      nowMs,
    );
  const at = momentOf(resolved);
  return at === null ? null : { at, place };
}

/**
 * The moment and place the sky shows, in one line, on the birthplace's own clock, local mean time included. The time
 * is only "about" when the answers give a window and the sky stands at its middle. It is written as the birth sentence
 * is, in the visitor's own date and clock format.
 */
export function momentLine(shown: SkyAsked, answers: Answers | null, locale?: string): string {
  const born = answers?.place;
  const local = new Date(born ? shown.at + offsetAt(born, shown.at) * 1000 : shown.at);
  const zone = born ? 'UTC' : shown.place.timeZone;
  const about = answers && answers.date !== '' && answers.time.kind !== 'exact' ? 'about ' : '';
  return `${theirDate(local, zone, locale)}, ${about}${theirTime(local, zone, locale)} · ${shown.place.name}`;
}
