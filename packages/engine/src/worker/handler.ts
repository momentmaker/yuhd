import { invalid, isRecord } from '../core/errors.ts';
import { AYANAMSAS, BODIES } from '../core/swiss-constants.ts';
import { parseUtc } from '../core/time.ts';
import type { Body, Position, Runtime, Zodiac } from '../core/types.ts';
import { earth } from '../earth/earth.ts';
import { buildChart } from '../envelope/envelope.ts';
import { computeSensitivity } from '../sensitivity/sensitivity.ts';
import { timing } from '../timing/timing.ts';
import { type Request, type Response, toErrorPayload } from './protocol.ts';

export type Handler = (request: unknown) => Promise<Response>;

const TYPES = ['init', 'chart', 'sensitivity', 'timing', 'positions', 'earth'];

export function positionsAt(runtime: Runtime, utc: string, bodies: unknown, zodiac: unknown): Position[] {
  const parts = parseUtc(utc, 'utc');
  if (!Array.isArray(bodies) || !bodies.every((b) => BODIES.includes(b)))
    throw invalid('bodies', `must list bodies from ${BODIES.join(', ')}`);
  const z = zodiac as Zodiac;
  const validZodiac = z?.kind === 'tropical' || (z?.kind === 'sidereal' && AYANAMSAS.includes(z.ayanamsa));
  if (!validZodiac) throw invalid('zodiac', 'must be tropical or sidereal with a known ayanamsa');
  const jdUt = runtime.core.toJulian(parts).jdUt;
  return (bodies as Body[]).map((body) => runtime.core.position(jdUt, body, z));
}

function validated(raw: unknown): Request {
  if (!isRecord(raw)) throw invalid('request', 'must be an object');
  if (!Number.isSafeInteger(raw.id)) throw invalid('id', 'must be a safe integer');
  return raw as Request;
}

export function createRequestHandler(load: () => Promise<Runtime>, now: () => Date = () => new Date()): Handler {
  let runtime: Promise<Runtime> | undefined;
  let queue: Promise<unknown> = Promise.resolve();
  const getRuntime = (): Promise<Runtime> => {
    runtime ??= load().catch((error: unknown) => {
      runtime = undefined;
      throw error;
    });
    return runtime;
  };
  const run = async (request: Request): Promise<unknown> => {
    if (!TYPES.includes(request.type)) throw invalid('type', `must be one of ${TYPES.join(', ')}`);
    const rt = await getRuntime();
    switch (request.type) {
      case 'init':
        return { swiss: rt.swiss };
      case 'chart':
        return buildChart(rt, request.input, request.conventions, { now });
      case 'sensitivity':
        return computeSensitivity(rt, request.input, request.conventions);
      case 'timing':
        return timing(rt, request.envelope, request.asOfUtc, request.horizonYears);
      case 'positions':
        return positionsAt(rt, request.utc, request.bodies, request.zodiac);
      case 'earth':
        return earth(rt, request.input, request.places, request.conventions);
    }
  };
  return (raw) => {
    const id = isRecord(raw) && Number.isSafeInteger(raw.id) ? (raw.id as number) : -1;
    const result = queue
      .then(() => run(validated(raw)))
      .then(
        (value): Response => ({ id, ok: true, result: value }),
        (error: unknown): Response => ({ id, ok: false, error: toErrorPayload(error) }),
      );
    queue = result;
    return result;
  };
}
