import { bodies, bodyNamed, rev } from './astro';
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

const sunLon = (date: Date): number => bodyNamed(bodies(date), 'Sun').lon;
const moonLon = (date: Date): number => bodyNamed(bodies(date), 'Moon').lon;

function elongation(date: Date): number {
  const list = bodies(date);
  return rev(bodyNamed(list, 'Moon').lon - bodyNamed(list, 'Sun').lon);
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

function nextMeteorPeak(fromMs: number, horizonMs: number): SkyEvent | undefined {
  const year = new Date(fromMs).getUTCFullYear();
  let next: SkyEvent | undefined;
  for (const peakYear of [year, year + 1]) {
    for (const shower of SHOWERS) {
      const [month, day] = shower.peak;
      const atMs = Date.UTC(peakYear, month - 1, day);
      const sooner = next === undefined || atMs < next.at.getTime();
      if (atMs > fromMs && atMs <= horizonMs && sooner) {
        next = { kind: 'meteor-peak', at: new Date(atMs), name: `the ${shower.name}` };
      }
    }
  }
  return next;
}

/** The first event of each kind strictly after `from` and within `horizonDays`, sorted by time. */
export function upcomingEvents(from: Date, horizonDays = DEFAULT_HORIZON_DAYS): SkyEvent[] {
  const fromMs = from.getTime();
  if (Number.isNaN(fromMs)) throw new Error('upcomingEvents needs a valid date');
  if (!Number.isFinite(horizonDays) || horizonDays < 0) {
    throw new Error(`Horizon must be a finite, non-negative number of days, got ${horizonDays}`);
  }
  const horizonMs = fromMs + horizonDays * DAY_MS;

  const events: SkyEvent[] = [];
  for (const boundary of BOUNDARIES) {
    const atMs = nextCrossing(boundary, fromMs, horizonMs);
    if (atMs === undefined) continue;
    const at = new Date(atMs);
    events.push({ kind: boundary.kind, at, name: boundary.name(at) });
  }
  const meteorPeak = nextMeteorPeak(fromMs, horizonMs);
  if (meteorPeak) events.push(meteorPeak);

  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}
