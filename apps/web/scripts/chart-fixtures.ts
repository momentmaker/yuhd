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
const exact = withSensitivity(buildChart(runtime, exactInput), computeSensitivity(runtime, exactInput));
const window = buildChart(runtime, windowInput);
writeFileSync(new URL('exact.json', OUT), `${JSON.stringify(exact, null, 2)}\n`);
writeFileSync(new URL('window.json', OUT), `${JSON.stringify(window, null, 2)}\n`);
writeFileSync(
  new URL('timing.json', OUT),
  `${JSON.stringify(timing(runtime, exact, '2026-12-18T00:00:00Z', 120), null, 2)}\n`,
);
console.log('wrote src/lib/chart/fixtures (engine', exact.engine.version, ')');
