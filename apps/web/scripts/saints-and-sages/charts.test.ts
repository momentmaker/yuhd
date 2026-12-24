import { readFileSync } from 'node:fs';
import { type ChartEnvelope, loadRuntime } from '@yuhd/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { chartOf } from './charts.ts';

const fixture = (name: string): ChartEnvelope =>
  JSON.parse(readFileSync(new URL(`../../src/lib/chart/fixtures/${name}.json`, import.meta.url), 'utf8'));
let runtime: Awaited<ReturnType<typeof loadRuntime>>;
beforeAll(async () => {
  runtime = await loadRuntime();
});

describe('chartOf', () => {
  it('keeps the chart the engine built', () => {
    const envelope = fixture('exact');
    expect(chartOf(runtime, envelope).envelope).toEqual(envelope);
  });

  it('places the birth sky as the reading page’s band does: the planets and both nodes, tropical', () => {
    // #given the Tokyo test chart, born December 30, 1990 at 13:49 UTC
    // #when its sky is placed
    const { positions } = chartOf(runtime, fixture('exact'));
    // #then the Sun stands at about 8° Capricorn, and the nodes are opposite each other
    expect(positions.sun?.lon).toBeCloseTo(278.4, 0);
    const north = positions['north-node']?.lon ?? 0;
    expect(((positions['south-node']?.lon ?? 0) - north + 360) % 360).toBeCloseTo(180, 6);
  });

  it('gives an exact birth time’s Moon as a point, and no arc', () => {
    expect(chartOf(runtime, fixture('exact')).moon).toBeNull();
  });

  it('gives an unknown birth time’s Moon as the arc it crossed in the window', () => {
    // #given a birth known only to the day
    const { moon } = chartOf(runtime, fixture('window'));
    // #then the Moon's arc runs about 12 to 15 degrees, forward
    if (!moon) throw new Error('expected an arc');
    const span = (moon[1] - moon[0] + 360) % 360;
    expect(span).toBeGreaterThan(11);
    expect(span).toBeLessThan(16);
  });
});
