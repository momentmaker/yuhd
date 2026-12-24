import type { ChartEnvelope, Runtime } from '@yuhd/engine';
import { eclipticPositions, skyMoment, skyRequest } from '../../src/lib/chart/birth-sky.ts';
import type { MasterChart } from '../../src/lib/saints-and-sages/masters.ts';

/** The Julian day of a UTC moment, as the engine's worker reads one (packages/engine/src/worker/handler.ts). */
function julian(runtime: Runtime, utc: string): number {
  const d = new Date(utc);
  const second = d.getUTCSeconds() + d.getUTCMilliseconds() / 1000;
  return runtime.core.toJulian({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second,
  }).jdUt;
}

/**
 * A master's chart to save beside his file (the Saints & Sages pages, plan 2): the engine's chart, the birth sky placed
 * exactly as the reading page asks the worker for it (the planets and the node Human Design uses, tropical, at the
 * birth or the middle of its window), and where the Moon stood at each end of an unknown birth time's window.
 */
export function chartOf(runtime: Runtime, envelope: ChartEnvelope): MasterChart {
  const request = skyRequest(envelope.conventions.humanDesign.node);
  const at = julian(runtime, skyMoment(envelope.input).toISOString());
  const positions = eclipticPositions(
    request,
    request.map((body) => runtime.core.position(at, body, { kind: 'tropical' })),
  );
  const time = envelope.input.time;
  const moonAt = (utc: string): number => runtime.core.position(julian(runtime, utc), 'moon', { kind: 'tropical' }).lon;
  return {
    envelope,
    positions,
    moon: time.known ? null : [moonAt(time.windowStartUtc), moonAt(time.windowEndUtc)],
  };
}
