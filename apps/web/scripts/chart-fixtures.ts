import { writeFileSync } from 'node:fs';
import { buildChart, computeSensitivity, loadRuntime, timing, withSensitivity } from '@yuhd/engine';

const OUT = new URL('../src/lib/chart/fixtures/', import.meta.url);
const runtime = await loadRuntime();
const exactInput = {
  time: { known: true as const, utc: '1990-12-30T13:49:32Z' },
  lat: 35.68,
  lon: 139.69,
  sex: 'female' as const,
};
const windowInput = {
  time: { known: false as const, windowStartUtc: '1990-12-29T15:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
  lat: 35.68,
  lon: 139.69,
  sex: 'female' as const,
};
/** The same evening in Tokyo, known only as "evening": 6 PM to midnight. */
const eveningInput = {
  time: { known: false as const, windowStartUtc: '1990-12-30T09:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
  lat: 35.68,
  lon: 139.69,
  sex: 'female' as const,
};
const AS_OF = '2026-12-18T00:00:00Z';
const exact = withSensitivity(buildChart(runtime, exactInput), computeSensitivity(runtime, exactInput));
const window = buildChart(runtime, windowInput);
const evening = buildChart(runtime, eveningInput);
const write = (name: string, value: unknown): void =>
  writeFileSync(new URL(name, OUT), `${JSON.stringify(value, null, 2)}\n`);
write('exact.json', exact);
write('window.json', window);
write('evening.json', evening);
write('timing.json', timing(runtime, exact, AS_OF, 120));
write('window-timing.json', timing(runtime, window, AS_OF, 120));
// A day inside the range the window's 2018 luck pillar could start in.
write('window-timing-2018.json', timing(runtime, window, '2018-07-01T00:00:00Z', 120));
write('evening-timing.json', timing(runtime, evening, AS_OF, 120));
console.log('wrote src/lib/chart/fixtures (engine', exact.engine.version, ')');
