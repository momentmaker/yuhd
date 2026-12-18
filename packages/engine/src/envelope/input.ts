import { invalid, isRecord } from '../core/errors.ts';
import { type Moment, parseUtc, unixMsOf } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';
import type { BirthInput, Sex } from './types.ts';

export const MAX_WINDOW_SECONDS = 36 * 3600;
export type KnownInput = { kind: 'known'; utc: string; moment: Moment; lat: number; lon: number; sex: Sex | null };
export type WindowInput = {
  kind: 'window';
  startUtc: string;
  endUtc: string;
  start: Moment;
  end: Moment;
  mid: Moment;
  durationSeconds: number;
  lat: number;
  lon: number;
  sex: Sex | null;
};
export type ValidatedInput = KnownInput | WindowInput;

function numberIn(value: unknown, field: string, limit: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < -limit || value > limit) {
    throw invalid(field, `must be a number from -${limit} to ${limit}`);
  }
  return value;
}

export function momentFromUtc(core: PositionCore, iso: string, field: string): Moment {
  const parts = parseUtc(iso, field);
  return { jdUt: core.toJulian(parts).jdUt, unixMs: unixMsOf(parts) };
}

export function validateInput(core: PositionCore, input: unknown): ValidatedInput {
  if (!isRecord(input)) throw invalid('input', 'must be an object');
  const lat = numberIn(input.lat, 'lat', 90);
  if (Math.abs(lat) === 90) throw invalid('lat', 'must be strictly between -90 and 90: the poles have no ascendant');
  const lon = numberIn(input.lon, 'lon', 180);
  const sex = input.sex;
  if (sex !== 'male' && sex !== 'female' && sex !== null) throw invalid('sex', "must be 'male', 'female' or null");
  const time = input.time;
  if (!isRecord(time) || typeof time.known !== 'boolean') throw invalid('time', 'must say whether the time is known');
  if (time.known) {
    if (typeof time.utc !== 'string') throw invalid('time.utc', 'must be a string');
    return { kind: 'known', utc: time.utc, moment: momentFromUtc(core, time.utc, 'time.utc'), lat, lon, sex };
  }
  if (typeof time.windowStartUtc !== 'string') throw invalid('time.windowStartUtc', 'must be a string');
  if (typeof time.windowEndUtc !== 'string') throw invalid('time.windowEndUtc', 'must be a string');
  const start = momentFromUtc(core, time.windowStartUtc, 'time.windowStartUtc');
  const end = momentFromUtc(core, time.windowEndUtc, 'time.windowEndUtc');
  const durationSeconds = (end.unixMs - start.unixMs) / 1000;
  if (durationSeconds <= 0) throw invalid('time.windowEndUtc', 'must be after time.windowStartUtc');
  if (durationSeconds > MAX_WINDOW_SECONDS) {
    throw invalid('time.windowEndUtc', 'the window may be at most 36 hours long');
  }
  const mid = { jdUt: (start.jdUt + end.jdUt) / 2, unixMs: (start.unixMs + end.unixMs) / 2 };
  return {
    kind: 'window',
    startUtc: time.windowStartUtc,
    endUtc: time.windowEndUtc,
    start,
    end,
    mid,
    durationSeconds,
    lat,
    lon,
    sex,
  };
}

export function birthInputOf(input: ValidatedInput): BirthInput {
  const time: BirthInput['time'] =
    input.kind === 'known'
      ? { known: true, utc: input.utc }
      : { known: false, windowStartUtc: input.startUtc, windowEndUtc: input.endUtc };
  return { time, lat: input.lat, lon: input.lon, sex: input.sex };
}
