import { describe, expect, it } from 'vitest';
import { HD_BODY_NAMES } from '../chart/names.ts';
import { indexEntries } from './index-entries.ts';
import { masterPages } from './load.ts';
import { indexSky, labelBox, livesRuler, signLabels, skyX } from './sky.ts';

const SKY = {
  sun: { lon: 187, lat: 0 },
  moon: { lon: 89, lat: 0 },
  mercury: { lon: 204, lat: 0 },
  venus: { lon: 141, lat: 0 },
  mars: { lon: 291, lat: 0 },
  jupiter: { lon: 225, lat: 0 },
  saturn: { lon: 122, lat: 0 },
  uranus: { lon: 298, lat: 0 },
  'north-node': { lon: 197, lat: 0 },
  'south-node': { lon: 17, lat: 0 },
  earth: { lon: 7, lat: 0 },
};
const WIDE = { width: 1200, phone: false };

describe('one zodiac for every sky (the comps’ decision 2)', () => {
  it('puts 0° Aries at the left edge and runs the longitudes across the width', () => {
    expect([skyX(0, 1200), skyX(90, 1200), skyX(359.9, 1200), skyX(-10, 1200)].map(Math.round)).toEqual([
      0, 300, 1200, 1167,
    ]);
  });

  it('ticks each sign’s start, twelve of them', () => {
    expect(indexSky(SKY, null, [], WIDE).ticks).toHaveLength(12);
  });

  it('names the signs once, at the middle of each, in three letters on a phone', () => {
    expect(
      signLabels(1200, false)
        .map((s) => s.text)
        .slice(0, 2),
    ).toEqual(['aries', 'taurus']);
    expect(
      signLabels(360, true)
        .map((s) => s.text)
        .slice(0, 2),
    ).toEqual(['ari', 'tau']);
    expect(Math.round(signLabels(1200, false)[0]?.x ?? 0)).toBe(50);
  });
});

describe('a birth sky on the index (the comps’ decisions 1, 3 and 4)', () => {
  it('draws the nine bodies of the comps, the Sun lit and named apart from the rest', () => {
    const sky = indexSky(SKY, null, [], WIDE);
    expect(sky.bodies.map((b) => b.body).sort()).toEqual(
      ['jupiter', 'mars', 'mercury', 'moon', 'north-node', 'saturn', 'south-node', 'venus'].sort(),
    );
    expect(sky.sun.label.text).toBe('the Sun');
  });

  it('draws an exact time’s Moon as a point, and an unknown time’s as the arc of the day, labeled', () => {
    expect(indexSky(SKY, null, [], WIDE).moon).toBeNull();
    const arc = indexSky(SKY, [327, 341], [], WIDE).moon;
    expect(arc?.word?.text).toBe('the Moon, somewhere that day');
    expect(indexSky(SKY, [327, 341], [], { width: 360, phone: true }).moon?.word?.text).toBe('the Moon, that day');
  });

  it('leaves a tiny arc, two hours of the Moon, unlabeled', () => {
    expect(indexSky(SKY, [88.05, 89.08], [], WIDE).moon?.word).toBeNull();
  });

  it('keeps the Moon’s word on the page at the right edge', () => {
    const word = indexSky(SKY, [348, 359], [], WIDE).moon?.word;
    expect(word).toMatchObject({ x: 1200, anchor: 'end' });
  });

  it('draws the Sun’s path once across, left to right, with no line back to where it began', () => {
    const xs = indexSky(SKY, null, [], WIDE)
      .path.split(' ')
      .map((p) => Number(p.split(',')[0]));
    expect({ forward: xs.every((x, i) => i === 0 || x >= (xs[i - 1] ?? 0)), ends: xs.at(-1) }).toEqual({
      forward: true,
      ends: 1200,
    });
  });

  it('runs a Moon arc that crosses Aries on past the right edge, rather than jumping back to the left', () => {
    const arc = indexSky(SKY, [355, 5], [], WIDE).moon?.points ?? '';
    const xs = arc.split(' ').map((p) => Number(p.split(',')[0]));
    expect(xs.every((x, i) => i === 0 || x >= (xs[i - 1] ?? 0))).toBe(true);
  });

  it('joins the bodies the reading leans on, in the order it cites them, woven over and under the path', () => {
    // #given a reading that cites Mercury, then Jupiter, then Mars
    const cited = [
      { body: 'mercury' as const, n: 3 },
      { body: 'jupiter' as const, n: 1 },
      { body: 'mars' as const, n: 2 },
    ];
    const sky = indexSky(SKY, null, cited, WIDE);
    // #then two arcs, the first over the path and the second under it, and the three named
    expect(sky.arcs).toHaveLength(2);
    const lifts = sky.arcs.map((d) => Number(d.split(' Q ')[1]?.split(' ')[1]));
    expect(lifts[0]).toBeLessThan(lifts[1] ?? 0);
    expect(sky.names.map((n) => n.text)).toEqual(['Mercury', 'Jupiter', 'Mars']);
    expect(sky.bodies.find((b) => b.body === 'mercury')).toMatchObject({ cited: true });
  });
});

describe('the constellation’s names, on every master’s sky (the finish review)', () => {
  const entries = indexEntries(masterPages());
  const meets = (a: ReturnType<typeof labelBox>, b: ReturnType<typeof labelBox>) =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

  it('names first the bodies the reading leans on most: each master’s most-cited body is named at every width', () => {
    // #given each master's sky at a phone's, a tablet's and a wide screen's width
    const unnamed = entries.flatMap((entry) =>
      [350, 760, 1312].flatMap((width) => {
        const sky = indexSky(entry.positions, entry.moon, entry.cited, { width, phone: width < 860 });
        const drawn = new Set(sky.bodies.map((b) => b.body));
        const top = [...entry.cited].filter((c) => drawn.has(c.body)).sort((a, b) => b.n - a.n)[0];
        const name = top ? HD_BODY_NAMES[top.body as keyof typeof HD_BODY_NAMES] : '';
        return sky.names.some((n) => n.text === name) ? [] : [`${entry.slug} at ${width}: ${name}`];
      }),
    );
    // #then the body his reading cites most always has its name
    expect(unnamed).toEqual([]);
  });

  it('joins and names only bodies the sky draws, never Earth, which a reading may cite but the index leaves out', () => {
    // #given each master's sky, Lahiri's reading citing Earth twice
    const astray = entries.flatMap((entry) => {
      const sky = indexSky(entry.positions, entry.moon, entry.cited, { width: 1312, phone: false });
      // An unknown time's Moon is drawn as its arc of the day, so an arc may end anywhere along it.
      const moonArc = (sky.moon?.points ?? '')
        .split(' ')
        .filter(Boolean)
        .map((p) => p.split(',').map(Number));
      const dots = [...sky.bodies, sky.sun].map((d) => [d.x, d.y]).concat(moonArc as number[][]);
      const drawn = new Set(sky.bodies.map((b) => HD_BODY_NAMES[b.body as keyof typeof HD_BODY_NAMES]));
      if (sky.moon) drawn.add('Moon');
      const ends = sky.arcs.flatMap((d) => {
        const n = d.match(/-?[\d.]+/g)?.map(Number) ?? [];
        return [
          [n[0] ?? 0, n[1] ?? 0],
          [n[4] ?? 0, n[5] ?? 0],
        ];
      });
      const onDot = ([x, y]: number[]) => dots.some(([dx = 0, dy = 0]) => Math.hypot((x ?? 0) - dx, (y ?? 0) - dy) < 1);
      return [
        ...ends.filter((end) => !onDot(end)).map((end) => `${entry.slug}: an arc ends at ${end.join(' ')}`),
        ...sky.names.filter((n) => !drawn.has(n.text)).map((n) => `${entry.slug}: ${n.text} is named`),
      ];
    });
    // #then every arc ends on a dot and every name names one
    expect(astray).toEqual([]);
  });

  for (const box of [
    { width: 350, phone: true },
    { width: 1312, phone: false },
  ]) {
    it(`keeps each name in its own sky, clear of the others and of the Sun’s and the Moon’s words, ${box.phone ? 'on a phone' : 'on a wide screen'}`, () => {
      // #given each master's sky with his constellation lit
      const clashes = entries.flatMap((entry) => {
        const sky = indexSky(entry.positions, entry.moon, entry.cited, box);
        const words = [sky.sun.label, ...(sky.moon?.word ? [sky.moon.word] : [])].map(labelBox);
        return sky.names.flatMap((name, i) => {
          const at = labelBox(name);
          const out = at.left < 0 || at.right > sky.width || at.top < 0 || at.bottom > sky.height + 4;
          const others = [...sky.names.filter((_, j) => j !== i).map(labelBox), ...words];
          return out || others.some((other) => meets(at, other)) ? [`${entry.slug}: ${name.text}`] : [];
        });
      });
      // #then none leaves his sky for the lines under it, or meets another
      expect(clashes).toEqual([]);
    });
  }
});

describe('their lives on a ruler of years (the comps’ decision 5)', () => {
  const lives = [
    { slug: 'a', name: 'Lahiri Mahasaya', born: 1828, died: 1895 },
    { slug: 'b', name: 'Paramahansa Yogananda', born: 1893, died: 1952 },
  ];

  it('runs from 1820 to 1960, marked every twenty years', () => {
    expect(livesRuler(lives, 700, false).ticks.map((t) => t.label)).toEqual([
      '1820',
      '1840',
      '1860',
      '1880',
      '1900',
      '1920',
      '1940',
      '1960',
    ]);
  });

  it('stretches to hold a life before 1820 or after 1960, still marked every twenty years (a deferred minor)', () => {
    const longer = [...lives, { slug: 'c', name: 'A fourth master', born: 1791, died: 1974 }];
    const ruler = livesRuler(longer, 700, false);
    expect([ruler.ticks[0]?.label, ruler.ticks.at(-1)?.label, ruler.ticks.length]).toEqual(['1780', '1980', 11]);
  });

  it('gives every life its own row above the years, however many there are (a deferred minor)', () => {
    const four = [
      ...lives,
      { slug: 'c', name: 'Sri Yukteswar', born: 1855, died: 1936 },
      { slug: 'd', name: 'A fourth master', born: 1863, died: 1950 },
    ];
    for (const phone of [false, true]) {
      const ruler = livesRuler(four, phone ? 360 : 700, phone);
      const rows = ruler.spans.map((s) => s.y);
      expect([new Set(rows).size, Math.max(...rows) < ruler.base, ruler.height >= ruler.base + 14]).toEqual([
        4,
        true,
        true,
      ]);
    }
  });

  it('draws each life as a span from birth to death, its name before it, or over it on a phone', () => {
    const wide = livesRuler(lives, 700, false).spans[0];
    expect(wide?.x2).toBeGreaterThan(wide?.x1 ?? 0);
    expect(wide?.label.anchor).toBe('end');
    expect(livesRuler(lives, 360, true).spans[0]?.label.anchor).toBe('start');
  });
});
