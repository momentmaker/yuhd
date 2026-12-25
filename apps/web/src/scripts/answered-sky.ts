import { type BirthPlace, EARLIEST_DATE, type Resolved, resolveBirth, type TimeMode } from '../lib/birth/resolve.ts';
import type { Place } from './sky/places.ts';

/** What the birth sentence says so far; an unanswered blank is empty, or null for the city. */
export type Answers = { date: string; time: TimeMode; place: BirthPlace | null };
export type SkyAsked = { at: number; place: Place };

const clockIn = (at: number, timeZone: string): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);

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
  const time: TimeMode = untimed ? { kind: 'exact', time: clockIn(tonight.at, tonight.place.timeZone) } : answers.time;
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
