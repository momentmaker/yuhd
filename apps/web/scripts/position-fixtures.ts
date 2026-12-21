import { writeFileSync } from 'node:fs';
import { type Body, loadRuntime } from '@yuhd/engine';

/** The bodies the chart page asks for, both lunar nodes, at the chart fixtures' sky moments. */
const BODIES: readonly Body[] = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'true-node',
  'mean-node',
];
const MOMENTS = { exact: '1990-12-30T13:49:32Z', window: '1990-12-30T03:00:00Z' } as const;

const runtime = await loadRuntime();

function positionsAt(utc: string): Record<string, unknown> {
  const d = new Date(utc);
  const { jdUt } = runtime.core.toJulian({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  });
  return Object.fromEntries(BODIES.map((body) => [body, runtime.core.position(jdUt, body, { kind: 'tropical' })]));
}

const fixture = Object.fromEntries(
  Object.entries(MOMENTS).map(([name, utc]) => [name, { utc, positions: positionsAt(utc) }]),
);
writeFileSync(
  new URL('../src/lib/chart/fixtures/positions.json', import.meta.url),
  `${JSON.stringify(fixture, null, 2)}\n`,
);
console.log('wrote src/lib/chart/fixtures/positions.json');
