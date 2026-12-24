import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseChart, parseMaster } from './masters.ts';
import { bornLine, masterReading, modelWords } from './reading.ts';

const read = (name: string): string =>
  readFileSync(new URL(`../../data/saints-and-sages/${name}`, import.meta.url), 'utf8');
const load = (slug: string) => ({
  master: parseMaster(JSON.parse(read(`${slug}.json`)), slug),
  kept: { text: read(`${slug}.reading.md`), prompt: read(`${slug}.prompt.md`) },
  chart: parseChart(JSON.parse(read(`${slug}.chart.json`)), slug),
});
const yogananda = load('yogananda');
const model = masterReading(yogananda.master, yogananda.kept, yogananda.chart);

describe("a master's reading, as his page shows it", () => {
  it('reads his kept reading as a book: its own title and its four sections', () => {
    expect(model.title).toBe('The Water That Learned Its Shape');
    expect(model.book.pages.map((p) => p.title)).toEqual(['The core', 'His gifts', 'Calling', 'Purpose']);
  });

  it('checks every mark against what a remembered reading of him may cite', () => {
    expect(model.count).toMatchObject({ found: 62, total: 62 });
    expect(model.book.pages.flatMap((p) => p.blocks).length).toBeGreaterThan(10);
  });

  it('gives each page the figure the book gives a remembered reading: the key, his channels, the charts', () => {
    expect(model.frontis.map((f) => f.kind)).toEqual(['charts', 'channels', 'charts', 'charts', 'then']);
    expect(model.frontis[0]).toEqual({ kind: 'charts', key: true });
  });

  it('names the facts his marks rest on from the prompt that wrote the reading', () => {
    expect(model.facts.get('bz:day-master:ren')?.[0]?.section).toBe('BaZi');
  });

  it('gives the reading’s opening sentence, tags and all left out', () => {
    expect(model.opening).toBe('He was a man of depth before he was a man of display.');
  });

  it('lists the bodies the reading leans on, in the order it first cites them, each with how often', () => {
    expect(model.cited[0]).toEqual({ body: 'jupiter', n: expect.any(Number) });
    expect(new Set(model.cited.map((c) => c.body)).size).toBe(model.cited.length);
    expect(model.cited.every((c) => c.n > 0)).toBe(true);
  });
});

describe('bornLine', () => {
  it('gives an unknown birth time as not recorded, on the line with his death', () => {
    expect(bornLine(yogananda.master)).toEqual({
      born: 'Born January 5, 1893, in Gorakhpur',
      died: 'Died March 7, 1952 · birth time not recorded',
    });
  });

  it('gives a recorded hour in the source’s own words, on the line with his birth', () => {
    expect(bornLine(load('lahiri-mahasaya').master)).toEqual({
      born: 'Born September 30, 1828, about 9 in the morning, in Ghurni, now Krishnanagar',
      died: 'Died September 26, 1895',
    });
  });
});

describe('modelWords', () => {
  it('names a model as its provider does, and keeps an ID it doesn’t know', () => {
    expect(modelWords('claude-opus-5-5')).toBe('Claude Opus 5.5');
    expect(modelWords('some-new-model')).toBe('some-new-model');
  });
});
