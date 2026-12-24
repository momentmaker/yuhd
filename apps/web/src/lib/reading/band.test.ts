import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type EclipticPositions, eclipticPositions, skyMoment, skyRequest } from '../chart/birth-sky.ts';
import type { SkyBody } from '../chart/links.ts';
import { EXACT, positionsAt } from '../chart/testing.ts';
import { BAND_HEIGHT, bandOf, circularMean, citedBodies, movingBodies } from './band.ts';
import { bookOf } from './book.ts';
import { parseReading } from './markdown.ts';

const SKY: EclipticPositions = {
  sun: { lon: 278, lat: 0 },
  moon: { lon: 50, lat: 0 },
  mercury: { lon: 262, lat: 0 },
  jupiter: { lon: 112, lat: 0 },
  saturn: { lon: 290, lat: 0 },
};
const VIEW = 1200;
const lit = (band: ReturnType<typeof bandOf>) => band.dots.filter((d) => d.lit).map((d) => d.body);

describe('circularMean', () => {
  it('averages longitudes the short way round the circle', () => {
    expect(circularMean([350, 10])).toBeCloseTo(0, 6);
  });

  it('has no mean for nothing, or for two bodies opposite each other', () => {
    expect([circularMean([]), circularMean([0, 180])]).toEqual([null, null]);
  });
});

describe('bandOf', () => {
  it('slides the band so the lit bodies sit at the middle of the screen', () => {
    // #given the Sun and Saturn lit
    const band = bandOf(SKY, ['sun', 'saturn'], VIEW);
    // #when the band is laid out
    // #then the point midway between them, by longitude, is at the screen's middle
    const sun = band.homes.get('sun');
    const saturn = band.homes.get('saturn');
    expect(((sun?.x ?? 0) + (saturn?.x ?? 0)) / 2).toBeCloseTo(VIEW / 2, 0);
  });

  it('keeps every lit body on the screen, centering the shortest stretch of the path that holds them', () => {
    // #given the Tokyo test chart's birth sky, and the lit sets a page or a menu choice gives it
    const request = skyRequest('true');
    const sky = eclipticPositions(request, positionsAt(skyMoment(EXACT.input).toISOString(), request));
    const sets: SkyBody[][] = [
      ['jupiter', 'moon', 'saturn'],
      ['sun', 'moon', 'saturn', 'jupiter'],
      ['sun', 'earth', 'moon'],
      ['north-node', 'south-node', 'sun'],
    ];
    // #then on a phone and on a desktop, every lit body sits within the screen
    for (const view of [390, 1440]) {
      for (const lit of sets) {
        const band = bandOf(sky, lit, view);
        const xs = lit.map((body) => band.homes.get(body)?.x ?? Number.NaN);
        expect({ view, lit, inside: xs.every((x) => x >= 0 && x <= view) }).toEqual({ view, lit, inside: true });
      }
    }
  });

  it('shows three hundred degrees of the path across the screen', () => {
    // #given a band 1,200 pixels across
    const band = bandOf(SKY, ['sun'], VIEW);
    // #then 300 degrees of longitude span the screen, out of the 720 drawn
    expect([band.width, (band.homes.get('saturn')?.x ?? 0) - (band.homes.get('sun')?.x ?? 0)]).toEqual([2880, 48]);
  });

  it('lights one copy of each lit body, the one nearest the middle', () => {
    expect(lit(bandOf(SKY, ['moon', 'jupiter'], VIEW))).toEqual(['moon', 'jupiter']);
  });

  it('draws every body of the birth sky, lit or not, at each place the path passes it', () => {
    // #given five bodies and the path drawn from -180 to 540 degrees
    const band = bandOf(SKY, [], VIEW);
    // #then each body sits on it twice, the Moon and Jupiter, early in the circle, three times
    expect(band.dots.filter((d) => d.body === 'moon').length).toBe(2);
    expect(band.dots.length).toBe(10);
  });

  it('rests at the middle of the winter sky when nothing is lit', () => {
    const band = bandOf(SKY, [], VIEW);
    expect([lit(band), band.labels]).toEqual([[], []]);
    expect((band.homes.get('sun')?.x ?? 0) - VIEW / 2).toBeCloseTo(((278 - 270) / 720) * 2880, 0);
  });

  it('names each lit body above its point, and lets crowded names take turns above and below the line', () => {
    // #given the Sun, Mercury and Saturn lit, 16 and 12 degrees apart: 64 and 48 pixels on this screen
    const band = bandOf(SKY, ['sun', 'mercury', 'saturn'], VIEW);
    // #when their names are placed, from west to east, each centered on its point
    // #then the first sits above the line, the next below, the third back above
    expect(band.labels.map((l) => [l.name, l.side])).toEqual([
      ['Mercury', 'above'],
      ['Sun', 'below'],
      ['Saturn', 'above'],
    ]);
    expect(band.labels.every((l) => l.x === band.dots.find((d) => d.lit && d.body === l.body)?.x)).toBe(true);
  });

  it('names close bodies whose names are short enough to fit beside each other, taking turns above and below', () => {
    // #given the Moon, Earth and Jupiter lit 8 and 7 degrees apart (32 and 28 pixels), as page 1 lights them on a phone
    const close: EclipticPositions = {
      moon: { lon: 100, lat: 0 },
      earth: { lon: 108, lat: 0 },
      jupiter: { lon: 115, lat: 0 },
    };
    const band = bandOf(close, ['moon', 'earth', 'jupiter'], VIEW);
    // #then every one is named: Jupiter fits above beside the Moon's short name
    expect(band.labels.map((l) => [l.name, l.side])).toEqual([
      ['Moon', 'above'],
      ['Earth', 'below'],
      ['Jupiter', 'above'],
    ]);
  });

  it('leaves off the name of a body crowded on both sides, rather than write one name over another', () => {
    // #given Venus, Saturn and the north node lit within a few degrees of each other
    const close: EclipticPositions = {
      venus: { lon: 300, lat: 0 },
      saturn: { lon: 303, lat: 0 },
      'north-node': { lon: 306, lat: 0 },
    };
    const band = bandOf(close, ['venus', 'saturn', 'north-node'], VIEW);
    // #then the first two are named, above and below, and the third is a lit point only
    expect(band.labels.map((l) => [l.name, l.side])).toEqual([
      ['Venus', 'above'],
      ['Saturn', 'below'],
    ]);
  });

  it('keeps every name inside the band, above the line or below it', () => {
    const band = bandOf(SKY, ['sun', 'mercury', 'saturn', 'moon', 'jupiter'], VIEW);
    expect(band.labels.every((l) => l.y >= 14 && l.y <= BAND_HEIGHT - 5)).toBe(true);
  });

  it('keeps every name on a phone’s screen whole, a body at the edge named just inside it', () => {
    // #given Lahiri Mahasaya's sky on a 390-pixel screen, nine bodies lit as his last page lights them
    const chart = JSON.parse(
      readFileSync(new URL('../../data/saints-and-sages/lahiri-mahasaya.chart.json', import.meta.url), 'utf8'),
    );
    const many: SkyBody[] = ['earth', 'south-node', 'moon', 'saturn', 'venus', 'north-node', 'sun', 'jupiter', 'mars'];
    const band = bandOf(chart.positions, many, 390);
    // #then no name, at about 7 pixels a letter, runs off either side of the screen
    const cut = band.labels.filter((l) => {
      const half = (l.name.length * 7) / 2;
      return l.x + band.shift - half < 0 || l.x + band.shift + half > 390;
    });
    expect(cut.map((l) => l.name)).toEqual([]);
  });
});

const pageOf = (text: string, ids: readonly string[]) => bookOf(parseReading(text, new Set(ids))).pages;

describe('citedBodies', () => {
  it("lists the bodies a page's found tags are about, once each, in the order it cites them", () => {
    // #given a page citing Saturn, the type, the Moon, Saturn again and a tag not in the chart
    const [page] = pageOf(
      '## The core\n\nA ⟦jy:saturn:sign:capricorn⟧ ⟦hd:type:manifestor⟧ b ⟦jy:moon:house:4⟧ c ⟦jy:saturn:house:12⟧ ⟦jy:mars:sign:aries⟧.',
      ['jy:saturn:sign:capricorn', 'hd:type:manifestor', 'jy:moon:house:4', 'jy:saturn:house:12'],
    );
    // #then Saturn and the Moon, and nothing for the type or the missing tag
    expect(citedBodies(page?.blocks ?? [])).toEqual(['saturn', 'moon']);
  });
});

describe('movingBodies', () => {
  it('lists the bodies whose moments a reading cites: its transits, dashas and contacts', () => {
    // #given a reading citing a natal Moon, a Jupiter transit and a Rahu maha dasha
    const pages = pageOf(
      '## One\n\nA ⟦jy:moon:sign:taurus⟧.\n\n## Two\n\nB ⟦jy:transit:jupiter:cancer⟧ ⟦jy:dasha:rahu⟧.',
      ['jy:moon:sign:taurus', 'jy:transit:jupiter:cancer', 'jy:dasha:rahu'],
    );
    // #then Jupiter and the north node, the Moon's natal place left out
    expect(movingBodies(pages)).toEqual(['jupiter', 'north-node']);
  });
});
