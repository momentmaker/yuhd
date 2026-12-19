import { rev, sunAndMoon, sunAt } from './astro';
import { SHOWERS } from './meteors';
import {
  GATE_SPAN,
  GATE_START,
  gateOf,
  NAKSHATRA_SPAN,
  nakshatraOf,
  siderealLongitude,
  solarTermOf,
} from './traditions';

export type SkyEventKind = 'moon-mansion' | 'sun-gate' | 'solar-term' | 'new-moon' | 'full-moon' | 'meteor-peak';

export interface SkyEvent {
  kind: SkyEventKind;
  at: Date;
  /** The thing it becomes, e.g. 'Revati', 'gate 10, Treading', 'Winter Solstice', 'the Ursids'. */
  name: string;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const MOON_STEP_MS = 2 * HOUR_MS;
const SUN_STEP_MS = 12 * HOUR_MS;
const DEFAULT_HORIZON_DAYS = 40;
const SOLAR_TERM_SPAN = 15;

const sunLon = (date: Date): number => sunAt(date).lon;
const moonLon = (date: Date): number => sunAndMoon(date)[1].lon;

function elongation(date: Date): number {
  const [sun, moon] = sunAndMoon(date);
  return rev(moon.lon - sun.lon);
}

interface Boundary {
  kind: SkyEventKind;
  stepMs: number;
  /** An index that changes exactly when the boundary is crossed. */
  sectorAt: (date: Date) => number;
  /** When set, only a crossing into this sector counts. */
  enters?: number;
  name: (date: Date) => string;
}

const BOUNDARIES: readonly Boundary[] = [
  {
    kind: 'moon-mansion',
    stepMs: MOON_STEP_MS,
    sectorAt: (date) => Math.floor(siderealLongitude(moonLon(date), date) / NAKSHATRA_SPAN),
    name: (date) => nakshatraOf(moonLon(date), date).nakshatra.name,
  },
  {
    kind: 'sun-gate',
    stepMs: SUN_STEP_MS,
    sectorAt: (date) => Math.floor(rev(sunLon(date) - GATE_START) / GATE_SPAN),
    name: (date) => {
      const { gate, name } = gateOf(sunLon(date));
      return `gate ${gate}, ${name}`;
    },
  },
  {
    kind: 'solar-term',
    stepMs: SUN_STEP_MS,
    sectorAt: (date) => Math.floor(sunLon(date) / SOLAR_TERM_SPAN),
    name: (date) => solarTermOf(sunLon(date)),
  },
  {
    kind: 'new-moon',
    stepMs: MOON_STEP_MS,
    sectorAt: (date) => Math.floor(elongation(date) / 180),
    enters: 0,
    name: () => 'new Moon',
  },
  {
    kind: 'full-moon',
    stepMs: MOON_STEP_MS,
    sectorAt: (date) => Math.floor(elongation(date) / 180),
    enters: 1,
    name: () => 'full Moon',
  },
];

function narrowToMinute(sectorAt: (ms: number) => number, before: number, startMs: number, endMs: number): number {
  let lo = startMs;
  let hi = endMs;
  while (hi - lo > MINUTE_MS) {
    const mid = Math.floor((lo + hi) / 2);
    if (sectorAt(mid) === before) lo = mid;
    else hi = mid;
  }
  return hi;
}

function nextCrossing(boundary: Boundary, fromMs: number, horizonMs: number): number | undefined {
  const sectorAt = (ms: number): number => boundary.sectorAt(new Date(ms));
  let stepStart = fromMs;
  let before = sectorAt(stepStart);
  while (stepStart < horizonMs) {
    const stepEnd = Math.min(stepStart + boundary.stepMs, horizonMs);
    const after = sectorAt(stepEnd);
    if (after !== before && (boundary.enters === undefined || after === boundary.enters)) {
      return narrowToMinute(sectorAt, before, stepStart, stepEnd);
    }
    stepStart = stepEnd;
    before = after;
  }
  return undefined;
}

/** Every meteor shower peak strictly after `fromMs` and no later than `toMs`, sorted by time. */
function meteorPeaks(fromMs: number, toMs: number): SkyEvent[] {
  const peaks: SkyEvent[] = [];
  for (let year = new Date(fromMs).getUTCFullYear(); year <= new Date(toMs).getUTCFullYear(); year++) {
    for (const shower of SHOWERS) {
      const [month, day] = shower.peak;
      const atMs = Date.UTC(year, month - 1, day);
      if (atMs > fromMs && atMs <= toMs)
        peaks.push({ kind: 'meteor-peak', at: new Date(atMs), name: `the ${shower.name}` });
    }
  }
  return peaks.sort((a, b) => a.at.getTime() - b.at.getTime());
}

function horizonOf(from: Date, days: number): { fromMs: number; toMs: number } {
  const fromMs = from.getTime();
  if (Number.isNaN(fromMs)) throw new Error('Sky events need a valid date');
  if (!Number.isFinite(days) || days < 0) {
    throw new Error(`Horizon must be a finite, non-negative number of days, got ${days}`);
  }
  return { fromMs, toMs: fromMs + days * DAY_MS };
}

/** The first event of each kind strictly after `from` and within `horizonDays`, sorted by time. */
export function upcomingEvents(from: Date, horizonDays = DEFAULT_HORIZON_DAYS): SkyEvent[] {
  const { fromMs, toMs } = horizonOf(from, horizonDays);
  const events: SkyEvent[] = [];
  for (const boundary of BOUNDARIES) {
    const atMs = nextCrossing(boundary, fromMs, toMs);
    if (atMs === undefined) continue;
    const at = new Date(atMs);
    events.push({ kind: boundary.kind, at, name: boundary.name(at) });
  }
  const meteorPeak = meteorPeaks(fromMs, toMs)[0];
  if (meteorPeak) events.push(meteorPeak);
  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** Every event strictly after `from` and within `days`, of every kind, sorted by time. */
export function eventsBetween(from: Date, days: number): SkyEvent[] {
  const { fromMs, toMs } = horizonOf(from, days);
  const events: SkyEvent[] = [];
  for (const boundary of BOUNDARIES) {
    let atMs = nextCrossing(boundary, fromMs, toMs);
    while (atMs !== undefined) {
      const at = new Date(atMs);
      events.push({ kind: boundary.kind, at, name: boundary.name(at) });
      atMs = nextCrossing(boundary, atMs, toMs);
    }
  }
  events.push(...meteorPeaks(fromMs, toMs));
  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}
