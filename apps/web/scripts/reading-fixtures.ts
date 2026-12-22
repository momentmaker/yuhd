import { readFileSync, writeFileSync } from 'node:fs';
import { buildChart, type ChartEnvelope, computeSensitivity, loadRuntime, timing, withSensitivity } from '@yuhd/engine';

/**
 * The reading's fixtures: a child's chart, and timing for the next 12 months (what /reading asks the engine for) for
 * it and for the chart fixtures' exact and window charts, as of the chart fixtures' date.
 */
const CHART = new URL('../src/lib/chart/fixtures/', import.meta.url);
const OUT = new URL('../src/lib/reading/fixtures/', import.meta.url);
const AS_OF = '2026-12-18T00:00:00Z';
/** A synthetic birth: Lisbon, May 14, 2017, 8:30 AM (UTC+1), so nine years old on the fixtures' date. */
const childInput = {
  time: { known: true as const, utc: '2017-05-14T07:30:00Z' },
  lat: 38.72,
  lon: -9.14,
  sex: 'male' as const,
};

const runtime = await loadRuntime();
const read = (name: string): ChartEnvelope => JSON.parse(readFileSync(new URL(name, CHART), 'utf8'));
const write = (name: string, value: unknown): void =>
  writeFileSync(new URL(name, OUT), `${JSON.stringify(value, null, 2)}\n`);
const child = withSensitivity(buildChart(runtime, childInput), computeSensitivity(runtime, childInput));
write('child.json', child);
write('child-timing.json', timing(runtime, child, AS_OF, 1));
write('exact-timing-1y.json', timing(runtime, read('exact.json'), AS_OF, 1));
write('window-timing-1y.json', timing(runtime, read('window.json'), AS_OF, 1));
console.log('wrote src/lib/reading/fixtures (engine', child.engine.version, ')');
