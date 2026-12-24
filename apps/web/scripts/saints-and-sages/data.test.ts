import { readFileSync } from 'node:fs';
import { buildChart, loadRuntime } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { indexPlaces } from '../../src/lib/places/places.ts';
import { checkCitations, countCitations } from '../../src/lib/reading/citations.ts';
import { rememberedIds } from '../../src/lib/reading/remembered.ts';
import { birthOf } from '../../src/lib/saints-and-sages/masters.ts';
import { chartOf } from './charts.ts';
import { keptOf, keptProblems, readMasters, savedChartOf } from './read-masters.ts';

const places = indexPlaces(JSON.parse(readFileSync(new URL('../../src/data/places.json', import.meta.url), 'utf8')));
const NOW = Date.parse('2026-12-23T12:00:00Z');

describe('the Saints & Sages data (spec §8)', () => {
  it('reads every master’s file, oldest birth first', () => {
    const masters = readMasters();
    expect(masters.length).toBeGreaterThan(0);
    expect(masters.map((m) => m.born.date)).toEqual(masters.map((m) => m.born.date).sort());
  });

  it('finds every master’s birthplace in the state his file names, and resolves his birth', () => {
    for (const master of readMasters()) {
      expect(birthOf(master, places, NOW).place.label, master.slug).toContain(master.born.place.state);
    }
  });

  it('gives every kept reading what its page shows: a title, sections, a known prompt version and its prompt', () => {
    for (const master of readMasters()) {
      const kept = keptOf(master);
      if (kept && master.reading) expect(keptProblems(master.reading, kept), master.slug).toEqual([]);
    }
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

  it('keeps beside every kept reading his chart, as his birth computes it today', async () => {
    // #given the engine, and every master with a kept reading
    const runtime = await loadRuntime();
    for (const master of readMasters()) {
      if (!master.reading) continue;
      // #when his chart is computed afresh and his saved chart is read
      const fresh = chartOf(runtime, buildChart(runtime, birthOf(master, places, NOW).input));
      const saved = savedChartOf(master);
      // #then they agree, all but the moment each was computed: a changed engine fails here until they are written again
      if (!saved) throw new Error(`${master.slug}: no saved chart; run write:masters --charts`);
      // Compared as saved: JSON keeps no -0 (a node's latitude of zero, negated), so a fresh chart is read back first.
      const asSaved = (c: typeof fresh) =>
        JSON.parse(JSON.stringify({ ...c, envelope: { ...c.envelope, computedAt: '' } }));
      expect(asSaved(saved), `${master.slug}: run write:masters --charts`).toEqual(asSaved(fresh));
    }
  });
});
