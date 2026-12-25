import { writeFileSync } from 'node:fs';
import { type BirthInput, earth, loadRuntime } from '@yuhd/engine';

/** The Earth under the fixtures' Tokyo birth: at its exact minute, within 15 minutes, and on a day with no hour. */
const PLACES = [
  { lat: 35.68, lon: 139.69 },
  { lat: 41.85, lon: -87.65 },
  { lat: 38.72, lon: -9.13 },
];
const tokyo = (time: BirthInput['time']): BirthInput => ({ time, lat: 35.68, lon: 139.69, sex: 'female' });
const runtime = await loadRuntime();
const fixture = {
  exact: earth(runtime, tokyo({ known: true, utc: '1990-12-30T13:49:32Z' }), PLACES),
  range: earth(
    runtime,
    tokyo({ known: false, windowStartUtc: '1990-12-30T13:34:32Z', windowEndUtc: '1990-12-30T14:04:32Z' }),
    PLACES,
  ),
  day: earth(
    runtime,
    tokyo({ known: false, windowStartUtc: '1990-12-29T15:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' }),
    PLACES,
  ),
};
writeFileSync(
  new URL('../src/lib/earth/fixtures/earth.json', import.meta.url),
  `${JSON.stringify(fixture, null, 2)}\n`,
);
console.log('wrote src/lib/earth/fixtures/earth.json');
