import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SkyBody } from '../chart/links.ts';
import { EXACT } from '../chart/testing.ts';
import { chapterOf, skyRing, yearArc, yearEvents } from './time-figures.ts';

const PROMPT = [
  '## The charts',
  '',
  '### The next 12 months',
  '',
  '- January 24, 2027: Jupiter enters Cancer, the 11th house from the ascendant ⟦jy:transit:jupiter:cancer⟧',
  '- January 28, 2027: the pratyantar dasha of Sun begins (Jupiter – Mars – Sun) ⟦jy:dasha:jupiter:mars:sun⟧',
  '- February 4, 2027: the year pillar turns to 丁未 dīng wèi ⟦bz:annual:2027:ding-wei⟧',
  '- March 14, 2027: the antar dasha of Rahu begins (Jupiter – Rahu) ⟦jy:dasha:jupiter:rahu⟧',
  '- September 22, 2027: the luck pillar 乙酉 yǐ yǒu begins ⟦bz:luck:yi-you⟧',
  '- a line with no date',
  '',
  '### Turning points in the sky',
  '',
  '- May 1, 2027: something else ⟦jy:transit:saturn:aries⟧',
].join('\n');

const snapshot = (name: string): string => readFileSync(new URL(`./__prompts__/${name}.md`, import.meta.url), 'utf8');

describe('yearEvents', () => {
  it('reads every dated turn of the year from the prompt as buildPrompt writes it', () => {
    // #given the three prompt snapshots: an exact time, a window, a child
    for (const name of ['exact', 'window', 'child']) {
      const prompt = snapshot(name);
      const section = prompt.split('### The next 12 months')[1]?.split('\n### ')[0] ?? '';
      const lines = section.split('\n').filter((line) => line.startsWith('- '));
      // #then each of the section's lines is a turn with its date and its short name
      const events = yearEvents(prompt);
      expect({ name, turns: events.length, named: events.every((e) => e.label !== '') }).toEqual({
        name,
        turns: lines.length,
        named: true,
      });
    }
  });

  it("reads the year's dated turns from the prompt the reading answered, each named by its tag", () => {
    expect(yearEvents(PROMPT)).toEqual([
      { date: '2027-01-24', id: 'jy:transit:jupiter:cancer', label: 'Jupiter into Cancer' },
      { date: '2027-01-28', id: 'jy:dasha:jupiter:mars:sun', label: 'Sun begins' },
      { date: '2027-02-04', id: 'bz:annual:2027:ding-wei', label: '丁未' },
      { date: '2027-03-14', id: 'jy:dasha:jupiter:rahu', label: 'Rahu begins' },
      { date: '2027-09-22', id: 'bz:luck:yi-you', label: '乙酉' },
    ]);
  });

  it('reads a crafted line in an imported file at once, finding nothing in it', () => {
    // #given a year section whose one line is 40,000 characters of tags that never close
    const crafted = `### The next 12 months\n\n- January 24, 2027: ${'⟦a'.repeat(20_000)}`;
    // #when it is read
    const started = performance.now();
    const events = yearEvents(crafted);
    // #then it takes no time to speak of, and finds no turn
    expect([events, performance.now() - started < 100]).toEqual([[], true]);
  });

  it('finds nothing in a prompt with no year section', () => {
    expect(yearEvents('## The charts\n\nNothing dated.')).toEqual([]);
  });
});

describe('yearArc', () => {
  const events = yearEvents(PROMPT);
  const cited = new Set(['jy:transit:jupiter:cancer', 'jy:dasha:jupiter:rahu']);

  it('places the turns along the arc by date, the cited ones lit, a pratyantar only when cited', () => {
    // #given the year from December 18, 2026, 660 pixels wide
    const arc = yearArc(events, '2026-12-18T00:00:00Z', 660, cited);
    // #then the uncited pratyantar is left out, the rest run west to east, and the cited two are lit
    expect(arc.turns.map((t) => [t.label, t.lit])).toEqual([
      ['Jupiter into Cancer', true],
      ['丁未', false],
      ['Rahu begins', true],
      ['乙酉', false],
    ]);
    expect(arc.turns.map((t) => t.x)).toEqual([...arc.turns.map((t) => t.x)].sort((a, b) => a - b));
  });

  it('names every turn on a wide page, taking turns above and below the arc, and another side when one is taken', () => {
    // #given Rahu's name, whose turn above would run into Jupiter's
    const arc = yearArc(events, '2026-12-18T00:00:00Z', 660, cited);
    // #then it goes below instead, and the next name goes back above
    expect(arc.turns.map((t) => t.name?.above)).toEqual([true, false, false, true]);
  });

  it("keeps a turn's name inside the figure, however near the year's ends its turn falls", () => {
    // #given a turn three days into the year, and one three days before its end, on a phone's page
    const ends = [
      { date: '2026-12-21', id: 'jy:transit:jupiter:cancer', label: 'Jupiter into Cancer' },
      { date: '2027-12-15', id: 'jy:transit:saturn:aries', label: 'Saturn into Aries' },
    ];
    const arc = yearArc(ends, '2026-12-18T00:00:00Z', 336, new Set(ends.map((e) => e.id)));
    // #then each name, centered where it can be, stays within the page
    for (const turn of arc.turns) {
      expect(turn.name?.width).toBeGreaterThan(60);
      expect((turn.name?.x ?? 0) - (turn.name?.width ?? 0) / 2).toBeGreaterThanOrEqual(0);
      expect((turn.name?.x ?? 0) + (turn.name?.width ?? 0) / 2).toBeLessThanOrEqual(336);
    }
  });

  it('never lets two names overlap on one side, and leaves off a name with no room on either', () => {
    // #given five cited turns a few days apart on a narrow page
    const crowded = ['2027-03-01', '2027-03-03', '2027-03-05', '2027-03-07', '2027-03-09'].map((date, i) => ({
      date,
      id: `jy:transit:jupiter:sign-${i}`,
      label: 'Jupiter into Cancer',
    }));
    const arc = yearArc(crowded, '2026-12-18T00:00:00Z', 340, new Set(crowded.map((e) => e.id)));
    // #then one sits above, one below, and the rest are dots only
    expect(arc.turns.map((t) => t.name?.above)).toEqual([true, false, undefined, undefined, undefined]);
  });

  it('names only the cited turns on a narrow page', () => {
    const arc = yearArc(events, '2026-12-18T00:00:00Z', 340, cited);
    expect(arc.turns.filter((t) => t.name).map((t) => t.label)).toEqual(['Jupiter into Cancer', 'Rahu begins']);
  });

  it("marks the year's months under it at their first days: every other month wide, every fourth narrow", () => {
    expect(yearArc(events, '2026-12-18T00:00:00Z', 660, cited).months.map((m) => m.name)).toEqual([
      'jan',
      'mar',
      'may',
      'jul',
      'sep',
      'nov',
    ]);
    expect(yearArc(events, '2026-12-18T00:00:00Z', 340, cited).months.map((m) => m.name)).toEqual([
      'jan',
      'may',
      'sep',
    ]);
  });

  it("puts each month's name at the first of its month, wherever in a month the reading was written", () => {
    // #given a reading written on January 31
    const arc = yearArc([], '2027-01-31T00:00:00Z', 660, new Set());
    // #then April's name stands at April 1, not a sixth of the year along
    const april = arc.months.find((m) => m.name === 'apr');
    const first = 24 + ((Date.UTC(2027, 3, 1) - Date.UTC(2027, 0, 31)) / (365 * 86_400_000)) * 612;
    expect(Math.abs((april?.x ?? 0) - first)).toBeLessThan(0.2);
  });
});

describe('chapterOf', () => {
  const chapter = chapterOf(EXACT, '2026-12-18T00:00:00Z', 660);

  it('lights the maha dasha and the luck pillar the reading was written in', () => {
    expect([
      chapter.mahas.filter((m) => m.lit).map((m) => m.name),
      chapter.lucks.filter((l) => l.lit).map((l) => l.han),
    ]).toEqual([['Jupiter'], ['乙酉']]);
  });

  it('puts "you are here" inside the lit dasha', () => {
    const lit = chapter.mahas.find((m) => m.lit);
    expect(chapter.here).toBeGreaterThan(lit?.from ?? Number.POSITIVE_INFINITY);
    expect(chapter.here).toBeLessThan(lit?.to ?? 0);
  });

  it('draws only the dashas for a chart with no luck pillars, as one whose sex was not given', () => {
    const noLuck = chapterOf({ ...EXACT, bazi: { ...EXACT.bazi, luck: null } }, '2026-12-18T00:00:00Z', 660);
    expect([noLuck.lucks, noLuck.mahas.some((m) => m.lit)]).toEqual([[], true]);
  });

  it('keeps "you are here" inside the page for a reading written soon after the birth', () => {
    // #given a reading of a newborn's chart, on a phone's page
    const newborn = chapterOf(EXACT, '1991-01-15T00:00:00Z', 336);
    // #then its label is centered where it can be, never past the page's left edge
    expect(newborn.hereLabel - newborn.hereWidth / 2).toBeGreaterThanOrEqual(0);
  });

  it('keeps its sixty years inside the page', () => {
    const xs = [...chapter.mahas.flatMap((m) => [m.from, m.to]), ...chapter.lucks.map((l) => l.x), chapter.here];
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(24);
    expect(Math.max(...xs)).toBeLessThanOrEqual(636);
  });
});

describe('skyRing', () => {
  const SKY = {
    sun: { lon: 278, lat: 0 },
    moon: { lon: 50, lat: 0 },
    jupiter: { lon: 112, lat: 0 },
    'north-node': { lon: 300, lat: 0 },
    'south-node': { lon: 120, lat: 0 },
    earth: { lon: 98, lat: 0 },
  };

  it('places the bodies around a ring by longitude, the moving ones lit and named', () => {
    // #given Jupiter and the north node moving since the birth
    const ring = skyRing(SKY, ['jupiter', 'north-node'], { x: 100, y: 76, r: 62 });
    // #then every body but Earth and the south node, the points opposite, sits on the ring
    expect(ring.map((b) => b.body)).toEqual(['sun', 'moon', 'jupiter', 'north-node']);
    expect(ring.every((b) => Math.abs(Math.hypot(b.x - 100, b.y - 76) - 62) < 0.1)).toBe(true);
    expect(ring.filter((b) => b.name).map((b) => b.name?.text)).toEqual(['Jupiter', 'North Node']);
  });

  it('names a lit body outside the ring, on its own side', () => {
    const ring = skyRing(SKY, ['jupiter', 'north-node'], { x: 100, y: 76, r: 62 });
    const name = (body: string) => ring.find((b) => b.body === body)?.name;
    // #then Jupiter, on the right of the ring, is named to its right; the north node, on the left, to its left
    expect([name('jupiter')?.anchor, name('north-node')?.anchor]).toEqual(['start', 'end']);
  });

  it('steps a lit name down when it would sit on another, as two bodies near each other would', () => {
    // #given Venus and the north node three degrees apart, both lit
    const close = { venus: { lon: 300, lat: 0 }, 'north-node': { lon: 303, lat: 0 } };
    const names = skyRing(close, ['venus', 'north-node'], { x: 100, y: 76, r: 62 }).flatMap((b) =>
      b.name ? [b.name] : [],
    );
    // #then the two names stand a line apart
    expect(Math.abs((names[0]?.y ?? 0) - (names[1]?.y ?? 0))).toBeGreaterThanOrEqual(13);
  });

  it("keeps a lit name inside its own half of the figure, as a phone's narrow page needs", () => {
    // #given the north node at the far left of a ring near the figure's left edge
    const ring = skyRing(
      { 'north-node': { lon: 180, lat: 0 } },
      ['north-node'],
      { x: 60, y: 76, r: 50 },
      { left: 0, right: 168 },
    );
    // #then its name ends where it starts inside the figure, not past its edge
    const name = ring[0]?.name;
    expect(name?.width).toBeGreaterThan(40);
    expect([name?.anchor, (name?.x ?? 0) - (name?.width ?? 0) >= 0]).toEqual(['end', true]);
  });

  it('keeps every name above the caption under the ring, where a crowded foot would push one into it (a deferred minor)', () => {
    // #given Yogananda's sky (frozen), whose Mars, Jupiter and north node crowd the ring's foot, lit as his About page
    const sky = JSON.parse(readFileSync(new URL('./fixtures/low-jupiter-sky.json', import.meta.url), 'utf8'));
    const lit = ['saturn', 'mercury', 'jupiter', 'mars', 'north-node'] as const;
    // #when its ring is drawn above a caption whose letters start at 158
    const ring = skyRing(sky.positions, lit, { x: 330, y: 76, r: 62 }, { left: 0, right: 660, bottom: 156 });
    // #then no name's baseline falls below 156
    expect(ring.filter((b) => b.name && b.name.y > 156).map((b) => b.body)).toEqual([]);
  });

  describe('on Sri Yukteswar’s sky (frozen), whose Sun, Mercury, Mars and north node stand within 7°', () => {
    const sky = JSON.parse(readFileSync(new URL('./fixtures/crowded-node-sky.json', import.meta.url), 'utf8'));
    const lit = ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'north-node'] as const;
    // 157: the lowest baseline whose letters keep above the caption's 11px capitals, which start at about 160.
    const ring = skyRing(sky.positions, lit, { x: 330, y: 76, r: 62 }, { left: 0, right: 660, bottom: 157 });

    it('names Mars and the north node, 0.7° apart, once together (a deferred minor)', () => {
      expect(ring.filter((b) => b.body === 'mars' || b.body === 'north-node').map((b) => b.name?.text ?? null)).toEqual(
        ['Mars, North Node', null],
      );
    });

    it('sets every name nearer its own dot than any dot it doesn’t name (a deferred minor)', () => {
      const named = ring.filter((b) => b.name);
      const centre = (b: (typeof ring)[number]) => {
        const n = b.name as NonNullable<typeof b.name>;
        return { x: n.anchor === 'start' ? n.x + n.width / 2 : n.x - n.width / 2, y: n.y - 4 };
      };
      const astray = named.filter((b) => {
        const c = centre(b);
        const own = Math.hypot(c.x - b.x, c.y - b.y);
        // Another dot counts only when clearly nearer, by more than a dot's width: dots a few pixels apart are one point.
        return ring.some((o) => o.lit && o.name && o !== b && Math.hypot(c.x - o.x, c.y - o.y) < own - 4);
      });
      expect(astray.map((b) => b.body)).toEqual([]);
    });
  });

  describe('on a crowded sky: Lahiri Mahasaya’s, whose Sun, Mercury and Jupiter share one arc, lit as About this reading lights it', () => {
    // Frozen as a fixture, so a rewrite of his saved chart doesn't move this test.
    const chart = JSON.parse(readFileSync(new URL('./fixtures/crowded-sky.json', import.meta.url), 'utf8'));
    const lit = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'north-node'] as const;
    const ring = skyRing(chart.positions, lit, { x: 330, y: 76, r: 62 }, { left: 0, right: 660 });
    type Name = NonNullable<(typeof ring)[number]['name']>;
    const box = (n: Name) => {
      const left = n.anchor === 'start' ? n.x : n.x - n.width;
      return { left, right: left + n.width, top: n.y - 10, bottom: n.y + 3 };
    };

    it('keeps each name off every other body and every other name', () => {
      const clashes = ring.flatMap((b) => {
        if (!b.name) return [];
        const at = box(b.name);
        const near = (x: number, y: number) =>
          x >= at.left - 3 && x <= at.right + 3 && y >= at.top - 3 && y <= at.bottom + 3;
        const bodies = ring.filter((o) => o !== b && near(o.x, o.y)).map((o) => `${b.body} on ${o.body}`);
        const names = ring
          .filter((o) => o !== b && o.name)
          .filter((o) => {
            const other = box(o.name as Name);
            return at.left < other.right && other.left < at.right && at.top < other.bottom && other.top < at.bottom;
          })
          .map((o) => `${b.body} on ${o.body}'s name`);
        return [...bodies, ...names];
      });
      expect(clashes).toEqual([]);
    });

    it('keeps each name beside its own body, within two lines of it', () => {
      const far = ring.flatMap((b) => {
        if (!b.name) return [];
        const at = box(b.name);
        const dx = Math.max(at.left - b.x, 0, b.x - at.right);
        const dy = Math.max(at.top - b.y, 0, b.y - at.bottom);
        return Math.hypot(dx, dy) > 28 ? [b.body] : [];
      });
      expect(far).toEqual([]);
    });
  });

  describe('on a phone’s narrow now ring, however the lit bodies bunch', () => {
    const ring = { x: 261.3, y: 76, r: 62 };
    const half = { left: 179, right: 358 };
    const lit: SkyBody[] = ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'];
    type Name = NonNullable<ReturnType<typeof skyRing>[number]['name']>;
    const meets = (a: Name, b: Name) => {
      const left = (n: Name) => (n.anchor === 'start' ? n.x : n.x - n.width);
      return left(a) < left(b) + b.width && left(b) < left(a) + a.width && Math.abs(a.y - b.y) < 13;
    };

    it('never sets one name on another, six bodies a few degrees apart wherever they gather', () => {
      // #given six lit bodies 3 or 6 degrees apart, their bunch set every 10 degrees around the ring
      const clashes = [3, 6].flatMap((apart) =>
        Array.from({ length: 36 }, (_, i) => i * 10).flatMap((start) => {
          const sky = Object.fromEntries(lit.map((body, j) => [body, { lon: (start + j * apart) % 360, lat: 0 }]));
          const names = skyRing(sky, lit, ring, half).flatMap((b) => (b.name ? [b.name] : []));
          return names.flatMap((a, k) =>
            names
              .slice(k + 1)
              .flatMap((b) => (meets(a, b) ? [`${apart}° from ${start}°: ${a.text} on ${b.text}`] : [])),
          );
        }),
      );
      // #then each name stands clear of every other
      expect(clashes).toEqual([]);
    });
  });

  it('is empty while its sky is still being worked out', () => {
    expect(skyRing(null, ['jupiter'], { x: 100, y: 76, r: 62 })).toEqual([]);
  });
});
