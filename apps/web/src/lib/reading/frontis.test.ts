import { describe, expect, it } from 'vitest';
import { EXACT, WINDOW } from '../chart/testing.ts';
import { bookOf } from './book.ts';
import { chartLight, frontispieces } from './frontis.ts';
import { parseReading } from './markdown.ts';
import type { ReadingRequest } from './menu.ts';

const pagesOf = (titles: readonly (string | null)[]) =>
  bookOf(
    parseReading(titles.map((t) => (t === null ? 'A few words first.' : `## ${t}\n\nWords.`)).join('\n\n'), new Set()),
  ).pages;
const asked = (ticks: ReadingRequest['ticks'], question = ''): ReadingRequest => ({
  ticks,
  voice: 'gentle',
  question,
  child: false,
});
const kinds = (list: ReturnType<typeof frontispieces>) =>
  list.map((f) => (f.kind === 'charts' && f.key ? 'key' : f.kind));

describe('frontispieces', () => {
  it("opens page one with the reading's key, then each question's own figure, in the prompt's order", () => {
    // #given a reading of the core, three questions and the visitor's own question
    const pages = pagesOf(['The core', 'Your gifts', 'This chapter', 'The year ahead', 'Your question']);
    const list = frontispieces(pages, asked(['gifts', 'chapter', 'year'], 'Why do I keep starting over?'), EXACT);
    // #then each page has its figure, and "Then and now" ends the book
    expect(kinds(list)).toEqual(['key', 'channels', 'chapter', 'year', 'question', 'then']);
    expect(list[4]).toEqual({ kind: 'question', text: 'Why do I keep starting over?' });
  });

  it('opens "Where you belong" with the Earth as it was at the birth', () => {
    const list = frontispieces(pagesOf(['The core', 'Where you belong']), asked(['belong']), EXACT);
    expect(kinds(list)).toEqual(['key', 'earth', 'then']);
  });

  it('draws the three charts for a question the comps gave no figure of its own', () => {
    const list = frontispieces(pagesOf(['The core', 'The shadow']), asked(['shadow']), EXACT);
    expect(kinds(list)).toEqual(['key', 'charts', 'then']);
  });

  it('reads a reading pasted with no prompt as the key, then the three charts on every page', () => {
    expect(kinds(frontispieces(pagesOf(['One', 'Two', 'Three']), null, EXACT))).toEqual([
      'key',
      'charts',
      'charts',
      'then',
    ]);
  });

  it('gives an untitled opening the key, and never shows the key twice', () => {
    const list = frontispieces(pagesOf([null, 'The core', 'Your gifts']), asked(['gifts']), EXACT);
    expect(kinds(list)).toEqual(['key', 'charts', 'channels', 'then']);
  });

  it('draws the three charts on the gifts page of a chart with no defined channel', () => {
    // #given a chart with no channel defined, as a Reflector's
    const open = { ...EXACT, humanDesign: { ...EXACT.humanDesign, channels: [] } };
    // #then its gifts page keeps a figure, the three charts
    expect(kinds(frontispieces(pagesOf(['The core', 'Your gifts']), asked(['gifts']), open))).toEqual([
      'key',
      'charts',
      'then',
    ]);
  });

  it("keeps this chapter's figure for an unknown birth time's luck pillars, and draws the charts when there is neither", () => {
    // #given an unknown birth time, whose dashas the engine can't fix, with and without luck pillars
    const pages = pagesOf(['The core', 'This chapter']);
    const none = { ...WINDOW, bazi: { ...WINDOW.bazi, luck: null } };
    // #then the chapter figure stays while there are luck pillars, and gives way to the three charts without them
    expect([
      kinds(frontispieces(pages, asked(['chapter']), WINDOW)),
      kinds(frontispieces(pages, asked(['chapter']), none)),
    ]).toEqual([
      ['key', 'chapter', 'then'],
      ['key', 'charts', 'then'],
    ]);
  });

  it("gives every page but the key the three charts when the sections don't match the prompt's parts", () => {
    // #given a model that split the core in two, and one that added a section at the end
    const split = pagesOf(['The core', 'More of the core', 'Your gifts', 'The question']);
    const added = pagesOf(['The core', 'Your gifts', 'A word more']);
    // #then no question's figure lands on another's page: the order no longer says which section answers what
    expect([
      kinds(frontispieces(split, asked(['gifts'], 'Why?'), EXACT)),
      kinds(frontispieces(added, asked(['gifts']), EXACT)),
    ]).toEqual([
      ['key', 'charts', 'charts', 'charts', 'then'],
      ['key', 'charts', 'charts', 'then'],
    ]);
  });
});

describe('chartLight', () => {
  it('lights a cited center, and a cited channel with both its centers', () => {
    const light = chartLight(['hd:center:ajna:defined', 'hd:channel:1-8'], EXACT);
    expect([[...light.centers].sort(), [...light.channels]]).toEqual([['ajna', 'g', 'throat'], ['1-8']]);
  });

  it("lights the center a cited gate or activation sits in, and an authority's center", () => {
    const light = chartLight(['hd:gate:58', 'hd:personality:sun:58.6', 'hd:authority:emotional'], EXACT);
    expect([...light.centers].sort()).toEqual(['root', 'solar-plexus']);
  });

  it("lights the sign a cited graha, the ascendant or a house's lord stands in", () => {
    // #given the Moon's sign, Saturn's house, and the lord of the house Saturn stands in
    const light = chartLight(['jy:moon:sign:taurus', 'jy:saturn:house:5', 'jy:house:5:lord:saturn'], EXACT);
    // #then the Moon's sign and Saturn's sign are lit, the fifth house being Saturn's
    expect([...light.signs].sort()).toEqual(['capricorn', 'taurus']);
  });

  it("lights a cited pillar, its ten gods and hidden stems, the day master's pillar and both of a clash's", () => {
    const light = chartLight(['bz:ten-god:hour:zheng-cai', 'bz:day-master:geng', 'bz:clash:year-month'], EXACT);
    expect([...light.pillars].sort()).toEqual(['day', 'hour', 'month', 'year']);
  });

  it("lights nothing for a reading's other tags", () => {
    const light = chartLight(['hd:type:manifestor', 'jy:dasha:jupiter', 'jy:moon:d9:virgo', 'bz:luck:yi-you'], EXACT);
    expect([light.centers.size, light.channels.size, light.signs.size, light.pillars.size]).toEqual([0, 0, 0, 0]);
  });
});
