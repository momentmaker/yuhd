import type {
  BirthInput,
  Body,
  ChartEnvelope,
  ConventionsOverride,
  EarthReport,
  Position,
  TimingReport,
} from '@yuhd/engine';
import type { EngineClient, Outcome } from '@yuhd/engine/worker';
import type { BirthDetails } from '../birth/resolve.ts';
import earthJson from '../earth/fixtures/earth.json';
import type { EngineHandle } from '../engine/engine-store.ts';
import { memoryProfileStore, type Profile, type ProfileStore } from '../storage/profiles.ts';
import exactJson from './fixtures/exact.json';
import positionsJson from './fixtures/positions.json';
import timingJson from './fixtures/timing.json';
import windowJson from './fixtures/window.json';
import windowTiming2018Json from './fixtures/window-timing-2018.json';

/** Fixtures and helpers for tests only; app code never imports this module. */
export const EXACT = exactJson as unknown as ChartEnvelope;
export const WINDOW = windowJson as unknown as ChartEnvelope;
export const TIMING = timingJson as unknown as TimingReport;
/** The window chart's year as of July 1, 2018. */
export const WINDOW_TIMING_2018 = windowTiming2018Json as unknown as TimingReport;

const EARTH = earthJson as unknown as Record<'exact' | 'day', EarthReport>;

type PositionFixture = Record<'exact' | 'window' | 'reading', { utc: string; positions: Record<string, Position> }>;
const POSITIONS = positionsJson as unknown as PositionFixture;

export const TOKYO: BirthDetails['place'] = {
  name: 'Tokyo',
  label: 'Tokyo, Japan',
  lat: 35.68,
  lon: 139.69,
  timeZone: 'Asia/Tokyo',
  lmtUntil: Date.UTC(1887, 11, 31, 15),
};
export const EXACT_DETAILS: BirthDetails = {
  place: TOKYO,
  date: '1990-12-30',
  time: { kind: 'exact', time: '22:49' },
  fold: null,
};
export const WINDOW_DETAILS: BirthDetails = { place: TOKYO, date: '1990-12-30', time: { kind: 'unknown' }, fold: null };

/** What the engine answers for these bodies at one of the fixtures' sky moments. */
export function positionsAt(utc: string, request: readonly Body[]): Position[] {
  const fixture = Object.values(POSITIONS).find((moment) => Date.parse(moment.utc) === Date.parse(utc));
  if (!fixture) throw new Error(`the positions fixture has no moment ${utc}`);
  return request.map((body) => {
    const position = fixture.positions[body];
    if (!position) throw new Error(`the positions fixture has no ${body}`);
    return position;
  });
}

export const EXACT_ID = '00000000-0000-4000-8000-000000000001';
export const WINDOW_ID = '00000000-0000-4000-8000-000000000002';
export const NOW = new Date('2026-12-18T12:00:00Z');

export function profileOf(envelope: ChartEnvelope, overrides: Partial<Profile> = {}): Profile {
  const exact = envelope.input.time.known;
  return {
    id: exact ? EXACT_ID : WINDOW_ID,
    label: exact ? 'Tokyo test' : 'Tokyo, time unknown',
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    details: exact ? EXACT_DETAILS : WINDOW_DETAILS,
    sex: envelope.input.sex,
    input: envelope.input,
    conventions: {},
    envelope,
    ...overrides,
  };
}

export async function storeWith(
  profiles: readonly Profile[],
  options: { persistent?: boolean; refuseWrites?: boolean; refuseSettings?: boolean } = {},
): Promise<ProfileStore> {
  const memory = memoryProfileStore();
  for (const profile of profiles) await memory.put(profile);
  const store: ProfileStore = { ...memory, persistent: options.persistent ?? true };
  if (options.refuseWrites) {
    store.put = async () => {
      throw new DOMException('The disk is full.', 'QuotaExceededError');
    };
  }
  if (options.refuseSettings) {
    store.setSetting = async () => {
      throw new DOMException('The disk is full.', 'QuotaExceededError');
    };
  }
  return store;
}

export type EngineCalls = {
  chart: ConventionsOverride[];
  sensitivity: number;
  timing: string[];
  positions: Body[][];
  /** The birth and places each Earth report was asked for. */
  earth: { input: BirthInput; places: { lat: number; lon: number }[] }[];
};
export type FakeEngine = EngineHandle & {
  calls: EngineCalls;
  resets: number;
  failNext(error: Error, times?: number): void;
  /** Holds every answer until the returned function is called; a reset meanwhile answers each one stale. */
  hold(): () => void;
};

function envelopeFor(input: BirthInput, conventions: ConventionsOverride): ChartEnvelope {
  const base = input.time.known ? EXACT : WINDOW;
  return {
    ...base,
    input,
    sensitivity: null,
    conventions: {
      ...base.conventions,
      jyotish: { ...base.conventions.jyotish, ...conventions.jyotish },
      humanDesign: { ...base.conventions.humanDesign, ...conventions.humanDesign },
      bazi: { ...base.conventions.bazi, ...conventions.bazi },
    },
  };
}

/**
 * Answers from the fixtures; like the real client, an answer a newer request of the same type replaced is stale, and
 * so is every answer still on its way when the engine is reset or terminated. A year is TIMING unless `timings` holds
 * one for the moment asked about.
 */
export function fakeEngine(
  options: { timings?: Readonly<Record<string, TimingReport>>; unanswered?: readonly string[] } = {},
): FakeEngine {
  const calls: EngineCalls = { chart: [], sensitivity: 0, timing: [], positions: [], earth: [] };
  const latest = { chart: 0, sensitivity: 0, timing: 0, positions: 0, earth: 0 };
  const failures: Error[] = [];
  const waiting = new Set<() => void>();
  let held: Promise<void> = Promise.resolve();
  let stops = 0;
  async function answer<T>(type: keyof typeof latest, value: T): Promise<Outcome<T>> {
    latest[type] += 1;
    const id = latest[type];
    const stopsBefore = stops;
    await new Promise<void>((resolve) => {
      const wake = (): void => {
        waiting.delete(wake);
        resolve();
      };
      waiting.add(wake);
      void held.then(() => setTimeout(wake, 0));
    });
    if (stops !== stopsBefore) return { status: 'stale' };
    return id === latest[type] ? { status: 'ok', value } : { status: 'stale' };
  }
  function stop(): void {
    stops += 1;
    for (const wake of waiting) wake();
    waiting.clear();
  }
  const client: EngineClient = {
    init: async () => ({ status: 'ok', value: { swiss: EXACT.engine.swiss } }),
    chart: (input, conventions = {}) => {
      calls.chart.push(conventions);
      return answer('chart', envelopeFor(input, conventions));
    },
    sensitivity: (input) => {
      calls.sensitivity += 1;
      return answer('sensitivity', input.time.known ? EXACT.sensitivity : null);
    },
    timing: (_envelope, asOfUtc) => {
      calls.timing.push(asOfUtc);
      // A year asked for as of one of these moments never answers, as a rebuild still on its way doesn't.
      if (options.unanswered?.includes(asOfUtc)) return new Promise<never>(() => {});
      return answer('timing', options.timings?.[asOfUtc] ?? TIMING);
    },
    positions: (utc, bodies) => {
      calls.positions.push(bodies);
      return answer('positions', positionsAt(utc, bodies));
    },
    earth: (input, places) => {
      calls.earth.push({ input, places: [...places] });
      const report = input.time.known ? EARTH.exact : EARTH.day;
      return answer('earth', { ...report, rising: places.map((_, i) => report.rising[i] ?? null) });
    },
    terminate: stop,
  };
  const handle: FakeEngine = {
    calls,
    resets: 0,
    async run<T>(job: (engine: EngineClient) => Promise<T>): Promise<T> {
      const failure = failures.shift();
      if (failure) throw failure;
      return job(client);
    },
    reset() {
      handle.resets += 1;
      stop();
    },
    failNext(error: Error, times = 1) {
      for (let i = 0; i < times; i += 1) failures.push(error);
    },
    hold() {
      let release = (): void => {};
      held = new Promise<void>((resolve) => {
        release = resolve;
      });
      return release;
    },
  };
  return handle;
}
