import { describe, expect, it } from 'vitest';
import { masterPages, parseUndated, undatedMasters } from './load.ts';

describe('masterPages', () => {
  it('gives a page to every master with a kept reading, oldest birth first', () => {
    expect(masterPages().map((p) => p.master.slug)).toEqual(['lahiri-mahasaya', 'sri-yukteswar', 'yogananda']);
  });

  it('carries each page’s kept reading, its prompt, its saved chart and its reading checked', () => {
    for (const p of masterPages()) {
      expect(p.text.startsWith('# '), p.master.slug).toBe(true);
      expect(p.prompt.startsWith('# A reading of one birth moment'), p.master.slug).toBe(true);
      expect(p.chart.positions.sun, p.master.slug).toBeDefined();
      expect(p.model.count.found, p.master.slug).toBe(p.model.count.total);
    }
  });
});

describe('the undated masters', () => {
  it('names the series’ masters with no dated birth, with their eras as the series gives them', () => {
    expect(undatedMasters().map((u) => u.name)).toEqual(['Laozi', 'The Buddha']);
  });

  it('refuses an entry whose episode is not a Saints & Sages page', () => {
    expect(() => parseUndated([{ name: 'Laozi', era: 'x', episode: 'https://example.com/laozi' }])).toThrow(
      'saints-and-sages-undated.json: entry 1 has no episode under https://walktalkmeditate.com/saints-and-sages/',
    );
  });
});
