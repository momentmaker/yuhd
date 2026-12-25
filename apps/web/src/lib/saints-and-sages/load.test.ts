import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { masterPages, masterPagesFrom, parseUndated, undatedMasters } from './load.ts';

/** One master's files as the data folder holds them, keyed as Vite's glob keys them, for a test to change. */
function filesOf(slug: string): { json: Record<string, unknown>; texts: Record<string, string> } {
  const read = (file: string) => readFileSync(new URL(`../../data/saints-and-sages/${file}`, import.meta.url), 'utf8');
  const key = (file: string) => `../../data/saints-and-sages/${file}`;
  return {
    json: {
      [key(`${slug}.json`)]: JSON.parse(read(`${slug}.json`)),
      [key(`${slug}.chart.json`)]: JSON.parse(read(`${slug}.chart.json`)),
    },
    texts: {
      [key(`${slug}.reading.md`)]: read(`${slug}.reading.md`),
      [key(`${slug}.prompt.md`)]: read(`${slug}.prompt.md`),
    },
  };
}

describe('masterPages', () => {
  it('gives a page to every master with a kept reading, oldest birth first, whoever the data folder holds', () => {
    // #given every kept reading in the data folder, by its slug (a deferred minor: no slugs named here)
    const kept = readdirSync(new URL('../../data/saints-and-sages/', import.meta.url))
      .filter((file) => file.endsWith('.reading.md'))
      .map((file) => file.replace('.reading.md', ''));
    const pages = masterPages();
    // #then each has a page, born in order
    const born = pages.map((p) => p.master.born.date);
    expect([pages.map((p) => p.master.slug).sort(), born]).toEqual([kept.sort(), [...born].sort()]);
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

describe('the build refuses a master it can’t give a true page (spec §6.2)', () => {
  it('fails on a kept reading whose text is missing, rather than leave his page out', () => {
    // #given Yogananda's files, his kept reading's text gone
    const { json, texts } = filesOf('yogananda');
    delete texts['../../data/saints-and-sages/yogananda.reading.md'];
    // #then the build stops, naming the file
    expect(() => masterPagesFrom(json, texts)).toThrow('yogananda: a kept reading has no yogananda.reading.md');
  });

  it('fails on a reading with a mark his chart does not hold', () => {
    // #given his reading with one more claim, tagged with a placement his chart lacks
    const { json, texts } = filesOf('yogananda');
    texts['../../data/saints-and-sages/yogananda.reading.md'] += '\n\nOne more claim ⟦jy:mars:sign:aries⟧.\n';
    // #then the build stops, saying how many marks miss
    expect(() => masterPagesFrom(json, texts)).toThrow(/^yogananda: 1 of the reading’s \d+ marks are not in his chart/);
  });
});

describe('the undated masters', () => {
  it('names the series’ masters with no dated birth, with their eras as the series gives them', () => {
    expect(undatedMasters().map((u) => u.name)).toEqual(['Laozi', 'The Buddha']);
  });

  it('reads each one’s pronoun, so the index words her episode or his (a deferred minor)', () => {
    const episode = 'https://walktalkmeditate.com/saints-and-sages/x';
    expect(parseUndated([{ name: 'X', era: 'x', episode, pronoun: 'she' }])[0]?.pronoun).toBe('she');
  });

  it('refuses an entry whose episode is not a Saints & Sages page', () => {
    expect(() =>
      parseUndated([{ name: 'Laozi', era: 'x', episode: 'https://example.com/laozi', pronoun: 'he' }]),
    ).toThrow(
      'saints-and-sages-undated.json: entry 1 has no episode under https://walktalkmeditate.com/saints-and-sages/',
    );
  });
});

describe('the social cards of Saints & Sages', () => {
  it('has one drawn for the index and for every master: a new master needs pnpm build, then pnpm cards', () => {
    const drawn = (slug: string): boolean => existsSync(new URL(`../../../public/og/${slug}.png`, import.meta.url));
    const pages = ['saints-and-sages', ...masterPages().map((page) => page.master.slug)];
    expect(pages.filter((slug) => !drawn(slug))).toEqual([]);
  });
});
