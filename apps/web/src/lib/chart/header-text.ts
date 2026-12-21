import type { BirthInput, ChartEnvelope, WarningCode } from '@yuhd/engine';
import { clockText, confirmationSentence } from '../birth/confirm.ts';
import { type BirthDetails, offsetAt, type Resolved } from '../birth/resolve.ts';
import { skyMoment } from './birth-sky.ts';

const PLAIN: Readonly<Record<Exclude<WarningCode, 'time-unknown'>, string>> = {
  'moshier-ephemeris':
    'Some positions for this date fall outside the years the planet tables cover, so they come from the Moshier ephemeris, a formula good to about 2 arcseconds.',
  'high-latitude':
    'Above 66° latitude the ascendant moves erratically, so take the ascendant and the houses with care.',
  'luck-pillars-omitted': 'Sex was skipped, so the BaZi luck pillars are left out. They are never assumed.',
};
const UNKNOWN_WARNING = 'The engine noted something about this chart that this page has no words for yet.';
const NEEDS_TIME = 'the ascendant, the houses and the hour pillar need an exact time.';

export function birthDate(date: string): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    Date.UTC(year, month - 1, day),
  );
}

export function birthLine(details: BirthDetails, resolved: Extract<Resolved, { status: 'ok' }>): string {
  return `Born ${birthDate(details.date)} in ${details.place.label}. ${confirmationSentence(details, resolved)}`;
}

/** The birthplace's own clock at the instant the sky is drawn for: the birth time, or a window's middle. */
export function skyClock(details: BirthDetails, input: BirthInput): string {
  const at = skyMoment(input).getTime();
  const wall = new Date(at + offsetAt(details.place, at) * 1000);
  const clock = clockText(`${wall.getUTCHours()}:${wall.getUTCMinutes()}`);
  return clock === '12:00 PM' ? 'noon' : clock;
}

export function skyLabel(details: BirthDetails, input: BirthInput, daylight: boolean): string {
  const facing = details.place.lat >= 0 ? 'south' : 'north';
  return `The ${daylight ? 'daytime' : 'night'} sky over ${details.place.name} at ${skyClock(details, input)} on ${birthDate(details.date)}, facing ${facing}.`;
}

function timeLine(details: BirthDetails, input: BirthInput): string {
  const clock = skyClock(details, input);
  if (details.time.kind === 'unknown') {
    return `Your birth time is unknown, so the sky is drawn at ${clock}. Facts that change during the day show each possibility; ${NEEDS_TIME}`;
  }
  return `Your birth time is known roughly, so the sky is drawn at ${clock}, the middle of your window. Facts that change within it show each possibility; ${NEEDS_TIME}`;
}

/** The engine's warnings in plain words; its own messages are written for developers and are never shown. */
export function warningLines(envelope: ChartEnvelope, details: BirthDetails): string[] {
  return envelope.warnings.map((warning) =>
    warning.code === 'time-unknown' ? timeLine(details, envelope.input) : (PLAIN[warning.code] ?? UNKNOWN_WARNING),
  );
}

export function recomputedLine(version: string): string {
  return `Recomputed with engine ${version}.`;
}
