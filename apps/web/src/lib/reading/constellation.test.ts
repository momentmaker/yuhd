import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type EclipticPositions, eclipticPositions, skyMoment, skyRequest } from '../chart/birth-sky.ts';
import { EXACT, positionsAt } from '../chart/testing.ts';
import { bookOf } from './book.ts';
import { constellationOf, nameBox } from './constellation.ts';
import { parseReading } from './markdown.ts';

const SKY: EclipticPositions = {
  moon: { lon: 50, lat: 0 },
  jupiter: { lon: 112, lat: 0 },
  saturn: { lon: 290, lat: 0 },
};
const IDS = ['jy:moon:sign:taurus', 'jy:saturn:sign:capricorn', 'jy:jupiter:sign:cancer', 'jy:moon:house:9'];
const { pages } = bookOf(
  parseReading(
    [
      '## One',
      'Saturn ⟦jy:saturn:sign:capricorn⟧, the Moon ⟦jy:moon:sign:taurus⟧ and the Moon again ⟦jy:moon:house:9⟧.',
      '## Two',
      'Jupiter ⟦jy:jupiter:sign:cancer⟧ and a tag not in the chart ⟦jy:mars:sign:aries⟧.',
    ].join('\n\n'),
    new Set(IDS),
  ),
);
const named = (c: ReturnType<typeof constellationOf>) => c.stars.filter((s) => s.seen).map((s) => s.body);

describe('constellationOf', () => {
  it('places every name clear of the other stars and of the lines, on the full constellation of a long reading', () => {
    // #given the seeded reading (64 tags) on the Tokyo test chart's birth sky, complete on its cover and its last page
    const text = readFileSync(new URL('../../../lighthouse/seed-reading.md', import.meta.url), 'utf8');
    const ids = new Set([...text.matchAll(/⟦([^⟧]*)⟧/g)].map((m) => m[1] ?? ''));
    const book = bookOf(parseReading(text, ids));
    const request = skyRequest('true');
    const sky = eclipticPositions(request, positionsAt(skyMoment(EXACT.input).toISOString(), request));
    // #then no name sits on another star's point, and no line not drawn to its own star runs through it
    const clashes = [true, false].flatMap((ink) => {
      const c = constellationOf(book.pages, book.pages.length, sky, { ink });
      return c.stars.flatMap((star) => {
        if (!star.name) return [];
        const box = nameBox(star.name);
        const within = (x: number, y: number) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
        const points = c.stars.filter((o) => o !== star && within(o.x, o.y)).map((o) => `${star.body} on ${o.body}`);
        const lines = c.lines
          .filter((l) => !(l.x1 === star.x && l.y1 === star.y) && !(l.x2 === star.x && l.y2 === star.y))
          .filter((l) =>
            Array.from({ length: 101 }, (_, i) => i / 100).some((t) =>
              within(l.x1 + (l.x2 - l.x1) * t, l.y1 + (l.y2 - l.y1) * t),
            ),
          )
          .map(() => `${star.body} crossed`);
        return [...points, ...lines].map((clash) => `${ink ? 'cover' : 'page'}: ${clash}`);
      });
    });
    expect(clashes).toEqual([]);
  });

  it('keeps every name above the figure’s foot, clear of the caption under it, on each page of a master’s reading', () => {
    // #given Yogananda's kept reading on the sky he was born under (frozen as fixtures), whose Jupiter sits low beside Mars
    const text = readFileSync(new URL('./fixtures/low-jupiter-reading.md', import.meta.url), 'utf8');
    const sky = JSON.parse(readFileSync(new URL('./fixtures/low-jupiter-sky.json', import.meta.url), 'utf8'));
    const positions = sky.positions as EclipticPositions;
    const book = bookOf(parseReading(text, new Set([...text.matchAll(/⟦([^⟧]*)⟧/g)].map((m) => m[1] ?? ''))));
    // #then no page's names run below the figure's 180, where its caption sits
    const outside = book.pages.flatMap((_, upTo) =>
      constellationOf(book.pages, upTo, positions).stars.flatMap((star) =>
        star.name && nameBox(star.name).bottom > 180 ? [`page ${upTo}: ${star.body}`] : [],
      ),
    );
    expect(outside).toEqual([]);
  });

  // Yogananda's Mars, Jupiter and north node crowd the foot of his sky; Sri Yukteswar's north node sits on his Sun and
  // Mars (the last added as a deferred minor, when the aside set his north node's name over his Sun's).
  for (const [who, fixture] of [
    ['Yogananda', 'low-jupiter'],
    ['Sri Yukteswar', 'crowded-node'],
  ] as const) {
    it(`never sets a name on another name, or under another star or its ring, on each page of ${who}’s reading`, () => {
      // #given his kept reading on his sky, frozen as fixtures
      const text = readFileSync(new URL(`./fixtures/${fixture}-reading.md`, import.meta.url), 'utf8');
      const sky = JSON.parse(readFileSync(new URL(`./fixtures/${fixture}-sky.json`, import.meta.url), 'utf8'));
      const positions = sky.positions as EclipticPositions;
      const book = bookOf(parseReading(text, new Set([...text.matchAll(/⟦([^⟧]*)⟧/g)].map((m) => m[1] ?? ''))));
      // #then each page's names keep clear of each other and of every other star as it is drawn
      const clashes = book.pages.flatMap((_, upTo) => {
        const { stars } = constellationOf(book.pages, upTo, positions);
        return stars.flatMap((star) => {
          if (!star.name) return [];
          const box = nameBox(star.name);
          const names = stars
            .filter((o) => o !== star && o.name)
            .filter((o) => {
              const other = nameBox(o.name as NonNullable<typeof o.name>);
              return (
                box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom
              );
            })
            .map((o) => `page ${upTo}: ${star.body} on ${o.body}'s name`);
          const under = stars
            .filter((o) => o !== star)
            .filter((o) => {
              const reach = o.r + (o.here ? 6 : 0);
              const dx = Math.max(box.left - o.x, 0, o.x - box.right);
              const dy = Math.max(box.top - o.y, 0, o.y - box.bottom);
              return Math.hypot(dx, dy) < reach;
            })
            .map((o) => `page ${upTo}: ${star.body} under ${o.body}`);
          return [...names, ...under];
        });
      });
      expect(clashes).toEqual([]);
    });
  }

  it('names Sri Yukteswar’s Mars and north node, 0.7° apart, once together, as his ring does (a deferred minor)', () => {
    const text = readFileSync(new URL('./fixtures/crowded-node-reading.md', import.meta.url), 'utf8');
    const sky = JSON.parse(readFileSync(new URL('./fixtures/crowded-node-sky.json', import.meta.url), 'utf8'));
    const book = bookOf(parseReading(text, new Set([...text.matchAll(/⟦([^⟧]*)⟧/g)].map((m) => m[1] ?? ''))));
    const { stars } = constellationOf(book.pages, book.pages.length, sky.positions as EclipticPositions);
    expect(stars.filter((s) => s.body === 'mars' || s.body === 'north-node').map((s) => s.name?.text ?? null)).toEqual([
      'Mars, North Node',
      null,
    ]);
  });

  it('joins the bodies the reading has cited so far, in the order it first cites them', () => {
    // #given the first page read
    const first = constellationOf(pages, 0, SKY);
    // #then Saturn and the Moon are its stars, joined by one line, with Jupiter still to come
    expect([named(first), first.lines.length, first.seen, first.all]).toEqual([['moon', 'saturn'], 1, 2, 3]);
  });

  it('adds each page’s stars, and completes on "Then and now"', () => {
    const last = constellationOf(pages, pages.length, SKY);
    expect([named(last), last.lines.length, last.seen, last.all]).toEqual([['moon', 'jupiter', 'saturn'], 2, 3, 3]);
  });

  it('sets each star where its body stood at birth, larger the more it is cited', () => {
    const c = constellationOf(pages, pages.length, SKY);
    const star = (body: string) => c.stars.find((s) => s.body === body);
    expect((star('moon')?.r ?? 0) > (star('jupiter')?.r ?? 0)).toBe(true);
    expect(c.stars.every((s) => Math.abs(((s.x - 110) / 92) ** 2 + ((s.y - 90) / 72) ** 2 - 1) < 0.01)).toBe(true);
  });

  it("rings the stars of the page being read, but not on the keepsake's cover, where the stars yet to come are left out", () => {
    const reading = constellationOf(pages, 1, SKY);
    const cover = constellationOf(pages.slice(0, 1), 1, SKY, { ink: true });
    expect([reading.stars.filter((s) => s.here).map((s) => s.body), cover.stars.filter((s) => s.here)]).toEqual([
      ['jupiter'],
      [],
    ]);
    expect(cover.stars.every((s) => s.seen)).toBe(true);
  });

  it('names the stars it has, for a screen reader, in the order they were cited', () => {
    expect(constellationOf(pages, pages.length, SKY).label).toBe(
      "This reading's constellation: Saturn, Moon and Jupiter",
    );
  });

  it('has no stars until the birth sky is placed', () => {
    expect(constellationOf(pages, 0, null).stars).toEqual([]);
  });
});
