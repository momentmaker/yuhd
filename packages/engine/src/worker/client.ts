import { EngineError, messageOf } from '../core/errors.ts';
import type { Body, Position, SwissInfo, Zodiac } from '../core/types.ts';
import type { EarthReport, GeoPoint } from '../earth/earth.ts';
import type { BirthInput, ChartEnvelope, ConventionsOverride, Sensitivity } from '../envelope/types.ts';
import type { TimingReport } from '../timing/types.ts';
import type { Request, Response } from './protocol.ts';

export { EngineError, type EngineErrorCode } from '../core/errors.ts';

export type EnginePort = {
  postMessage(message: Request): void;
  addEventListener(type: 'message', listener: (event: MessageEvent<Response>) => void): void;
  addEventListener(type: 'error' | 'messageerror', listener: (event: Event) => void): void;
  start?(): void;
  terminate?(): void;
};
export type Outcome<T> = { status: 'ok'; value: T } | { status: 'stale' };
export type EngineClient = {
  init(): Promise<Outcome<{ swiss: SwissInfo }>>;
  chart(input: BirthInput, conventions?: ConventionsOverride): Promise<Outcome<ChartEnvelope>>;
  sensitivity(input: BirthInput, conventions?: ConventionsOverride): Promise<Outcome<Sensitivity | null>>;
  timing(envelope: ChartEnvelope, asOfUtc: string, horizonYears?: number): Promise<Outcome<TimingReport>>;
  positions(utc: string, bodies: Body[], zodiac: Zodiac): Promise<Outcome<Position[]>>;
  earth(input: BirthInput, places: GeoPoint[], conventions?: ConventionsOverride): Promise<Outcome<EarthReport>>;
  terminate(): void;
};
type Pending = {
  type: Request['type'];
  resolve: (outcome: Outcome<unknown>) => void;
  reject: (error: EngineError) => void;
};
type Unsent = Request extends infer R ? (R extends Request ? Omit<R, 'id'> : never) : never;

/** Starts the shipped engine worker: pass the URL of dist/worker's entry as the site serves it. */
export function createEngineWorker(url: string | URL): Worker {
  return new Worker(url, { type: 'module' });
}

function workerFailure(event: Event): EngineError {
  const message = (event as { message?: unknown }).message;
  return new EngineError(
    'wasm-load-failed',
    typeof message === 'string' && message !== ''
      ? `the engine worker failed: ${message}`
      : 'the engine worker failed to load or threw an uncaught error',
  );
}

export function createEngine(port: EnginePort): EngineClient {
  let nextId = 1;
  const pending = new Map<number, Pending>();
  const latest = new Map<Request['type'], number>();
  let closed: EngineError | null = null;
  const settleAll = (settle: (entry: Pending) => void): void => {
    const entries = [...pending.values()];
    pending.clear();
    for (const entry of entries) settle(entry);
  };
  port.addEventListener('message', (event) => {
    const response = event.data;
    const entry = pending.get(response.id);
    if (!entry) return;
    pending.delete(response.id);
    if (latest.get(entry.type) !== response.id) entry.resolve({ status: 'stale' });
    else if (response.ok) entry.resolve({ status: 'ok', value: response.result });
    else entry.reject(new EngineError(response.error.code, response.error.message, response.error.detail));
  });
  port.addEventListener('error', (event) => {
    const failure = workerFailure(event);
    closed = failure;
    settleAll((entry) => entry.reject(failure));
  });
  port.addEventListener('messageerror', () => {
    const failure = new EngineError('wasm-load-failed', 'the engine worker sent a reply that could not be read');
    settleAll((entry) => entry.reject(failure));
  });
  port.start?.();
  const send = <T>(request: Unsent): Promise<Outcome<T>> => {
    if (closed) return Promise.reject(closed);
    const id = nextId++;
    try {
      port.postMessage({ ...request, id } as Request);
    } catch (error) {
      return Promise.reject(
        new EngineError('invalid-input', `the engine could not be sent this request: ${messageOf(error)}`),
      );
    }
    latest.set(request.type, id);
    return new Promise((resolve, reject) => {
      pending.set(id, { type: request.type, resolve: resolve as (o: Outcome<unknown>) => void, reject });
    });
  };
  return {
    init: () => send({ type: 'init' }),
    chart: (input, conventions) => send({ type: 'chart', input, conventions }),
    sensitivity: (input, conventions) => send({ type: 'sensitivity', input, conventions }),
    timing: (envelope, asOfUtc, horizonYears) => send({ type: 'timing', envelope, asOfUtc, horizonYears }),
    positions: (utc, bodies, zodiac) => send({ type: 'positions', utc, bodies, zodiac }),
    earth: (input, places, conventions) => send({ type: 'earth', input, places, conventions }),
    terminate: () => {
      port.terminate?.();
      closed ??= new EngineError('internal', 'the engine was terminated');
      settleAll((entry) => entry.resolve({ status: 'stale' }));
    },
  };
}
