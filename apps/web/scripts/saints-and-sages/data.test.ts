import { readFileSync } from 'node:fs';
import { buildChart, loadRuntime } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { indexPlaces } from '../../src/lib/places/places.ts';
import { checkCitations, countCitations } from '../../src/lib/reading/citations.ts';
import { rememberedIds } from '../../src/lib/reading/remembered.ts';
import { birthOf } from '../../src/lib/saints-and-sages/masters.ts';
import { keptOf, readMasters } from './read-masters.ts';

const places = indexPlaces(JSON.parse(readFileSync(new URL('../../src/data/places.json', import.meta.url), 'utf8')));
const NOW = Date.parse('2026-12-23T12:00:00Z');

describe('the Saints & Sages data (spec §8)', () => {
  it('reads every master’s file, oldest birth first', () => {
    expect(readMasters().map((m) => m.slug)).toEqual(['lahiri-mahasaya', 'sri-yukteswar', 'yogananda']);
  });

  it('finds every master’s birthplace and resolves his birth', () => {
    expect(readMasters().map((m) => birthOf(m, places, NOW).place.label)).toEqual([
      'Krishnanagar, West Bengal, India',
      'Shrīrāmpur, West Bengal, India',
      'Gorakhpur, Uttar Pradesh, India',
    ]);
  });

  it('keeps a reading’s text and prompt beside every file that says one is kept, and none beside the others', () => {
    for (const master of readMasters()) {
      expect(keptOf(master) !== null, master.slug).toBe(master.reading !== null);
    }
  });

  it('cites in every kept reading only facts in the chart rebuilt from his birth', async () => {
    // #given the engine, and every master with a kept reading
    const runtime = await loadRuntime();
    for (const master of readMasters()) {
      const kept = keptOf(master);
      if (!kept) continue;
      // #when his chart is rebuilt and the reading's marks are checked against what a remembered reading may cite
      const envelope = buildChart(runtime, birthOf(master, places, NOW).input);
      const count = countCitations(checkCitations(kept.text, new Set(rememberedIds(envelope, master.died.date))));
      // #then every mark is found
      expect({ slug: master.slug, found: count.found }).toEqual({ slug: master.slug, found: count.total });
    }
  });
});
