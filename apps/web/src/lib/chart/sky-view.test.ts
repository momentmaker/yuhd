import { describe, expect, it } from 'vitest';
import { GATE_START, GATE_WHEEL } from '../../scripts/sky/traditions.ts';
import { birthSky, type Horizontal } from './birth-sky.ts';
import { SKY_BODIES } from './links.ts';
import {
  ARC_CLEARANCE,
  amongWords,
  arcInside,
  arcRuns,
  arcSpans,
  arcTicks,
  BODY_BAND,
  bodyInView,
  clearOfArc,
  discClipped,
  fitTag,
  guardRise,
  labelFloor,
  MOON_RADIUS,
  markerFor,
  markerTagWidth,
  moonPhasePath,
  PHONE_MAX_WIDTH,
  PHONE_QUERY,
  pathNormal,
  project,
  ridgeFor,
  ridgePath,
  SKY_LABEL_FLOOR,
  SKY_TOP,
  SPAN_LEVEL_REACH,
  skyLayout,
  skyName,
  skySubline,
  TAG_NAME_HEIGHT,
  TAG_SUB_HEIGHT,
  theBody,
  towardSun,
  WORDS_ARC_RUN,
  wordLines,
  wrapDegrees,
} from './sky-view.ts';
import { EXACT, WINDOW } from './testing.ts';
import { PART_CLEARANCE } from './text-holes.ts';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const base = { lat: 35.68, selected: null, failed: false, window: false, pan: 0 };
/** The Tokyo test sky's path, and its highest altitude. */
const PATH = birthSky(EXACT.input, null).ecliptic;
const PEAK = PATH.reduce((high, h) => Math.max(high, h.alt), 0);
/** Words in the top-left corner, left of where the path comes up over the hills at every desktop size. */
const CLEAR = { left: 40, top: 80, right: 150, bottom: 160 };
/** The hero's words, each line's boxes as the page measures them, from the sky's top left (Ysabeau, Chromium). */
const HERO_1440 = [
  { left: 63.4, top: 75, right: 359.5, bottom: 172 },
  { left: 63.4, top: 174, right: 613.7, bottom: 201 },
  { left: 63.4, top: 202.2, right: 257, bottom: 229.2 },
  { left: 63.4, top: 241.4, right: 634.1, bottom: 259.4 },
  { left: 63.4, top: 263, right: 483.1, bottom: 281 },
  { left: 483.1, top: 263, right: 498, bottom: 281 },
  { left: 498, top: 262, right: 542.2, bottom: 283.6 },
];
const HERO_1280 = [
  { left: 56.3, top: 77, right: 319.6, bottom: 162 },
  { left: 56.3, top: 166, right: 600, bottom: 190 },
  { left: 56.3, top: 191.2, right: 177, bottom: 215.2 },
  { left: 56.3, top: 227.4, right: 627.1, bottom: 245.4 },
  { left: 56.3, top: 249, right: 476, bottom: 267 },
  { left: 476, top: 249, right: 491, bottom: 267 },
  { left: 491, top: 248, right: 535.2, bottom: 269.6 },
];
const HERO_1100 = [
  { left: 48.4, top: 78, right: 274.6, bottom: 152 },
  { left: 48.4, top: 157, right: 592.1, bottom: 181 },
  { left: 48.4, top: 182.2, right: 169.1, bottom: 206.2 },
  { left: 48.4, top: 218.4, right: 619.1, bottom: 236.4 },
  { left: 48.4, top: 240, right: 468.1, bottom: 258 },
  { left: 468.1, top: 240, right: 483.1, bottom: 258 },
  { left: 483.1, top: 239, right: 527.2, bottom: 260.6 },
];

describe('skyLayout', () => {
  it('gives a desktop a wide view facing just west of south', () => {
    expect(skyLayout(DESKTOP, base)).toMatchObject({ height: 702, horizonY: 620, az0: 190, facing: 180, phone: false });
    expect(skyLayout(DESKTOP, base).scale).toBeCloseTo(1440 / 268, 6);
  });

  it('draws a phone’s sky at exactly 860px, where the stylesheet’s max-width: 860px lays the page out as a phone', () => {
    expect([
      skyLayout({ width: 860, height: 900 }, base).phone,
      skyLayout({ width: 861, height: 900 }, base).phone,
    ]).toEqual([true, false]);
  });

  it('takes the stylesheet’s word for a phone over the width the sky is measured at', () => {
    // #given views measured without a classic scrollbar, so their width is up to 15px under the media query's
    // #when the stylesheet's own query has said which layout the page has
    const laidOut = [
      skyLayout({ width: 850, height: 900, phone: false }, base).phone,
      skyLayout({ width: 870, height: 900, phone: true }, base).phone,
    ];
    // #then the sky is drawn for that layout
    expect(laidOut).toEqual([false, true]);
  });

  it('names the stylesheet’s phone query by the widest phone width', () => {
    expect(PHONE_QUERY).toBe(`(max-width: ${PHONE_MAX_WIDTH}px)`);
  });

  it('gives a phone about three quarters of its height, centered on the selected body when it is up', () => {
    expect(skyLayout(PHONE, base)).toMatchObject({ height: 641, horizonY: 575, scale: 4.1, az0: 215, phone: true });
    expect(skyLayout(PHONE, { ...base, selected: { az: 206.52, alt: 79.64 } }).az0).toBeCloseTo(206.52, 6);
    expect(skyLayout(PHONE, { ...base, selected: { az: 300, alt: 30 } }).az0).toBe(250);
    expect(skyLayout(PHONE, { ...base, selected: { az: 313, alt: -72 } }).az0).toBe(215);
  });

  it('shortens the sky when the engine failed, and faces due south for a window', () => {
    expect(skyLayout(DESKTOP, { ...base, failed: true }).height).toBe(505);
    expect(skyLayout(DESKTOP, { ...base, window: true }).az0).toBe(180);
  });

  it('faces north south of the equator, so the Sun’s path is in view', () => {
    const layout = skyLayout(DESKTOP, { ...base, lat: -33.87 });
    expect(layout.facing).toBe(0);
    expect(layout.az0).toBe(10);
    expect(project(layout, { az: 10, alt: 0 }).x).toBeCloseTo(720, 6);
  });

  it('lets the visitor look around by at most 150° either way', () => {
    expect(skyLayout(DESKTOP, { ...base, pan: 200 }).az0).toBe(340);
    expect(skyLayout(DESKTOP, { ...base, pan: -40 }).az0).toBe(150);
  });
});

describe('the tall desktop sky', () => {
  it('keeps the height the approved comp draws at 1440x900, 1280x800 and 1100x820', () => {
    // #given the three desktop sizes the finish review captures
    const sizes = [DESKTOP, { width: 1280, height: 800 }, { width: 1100, height: 820 }];
    // #when each sky is laid out with the guard's scale, under words clear of the path
    const heights = sizes.map((view) => {
      const rise = guardRise(skyLayout(view, base), PATH, [CLEAR]);
      return skyLayout(view, { ...base, peak: PEAK, rise }).height;
    });
    // #then each is 78% of the view's height, between 600 and 720px, as before the sky made room for the body row
    expect(heights).toEqual(sizes.map((view) => Math.round(Math.min(720, Math.max(600, view.height * 0.78)))));
  });

  it('draws altitudes at the azimuth scale, from the horizon to the zenith, unless the guard lowers it', () => {
    const layout = skyLayout(DESKTOP, { ...base, peak: PEAK });
    expect(project(layout, { az: 190, alt: 90 }).y).toBeCloseTo(layout.horizonY - 90 * layout.scale, 6);
  });
});

describe('the guard over the hero’s words', () => {
  const tall = skyLayout(DESKTOP, base);
  /** A line of words lying along the top of the Sun's path, where the tall sky draws it at 1440x900. */
  const overPeak = { left: 560, top: 192, right: 760, bottom: 214 };

  it('leaves the altitude scale as it is when the words are clear of the path', () => {
    expect(guardRise(tall, PATH, [CLEAR])).toBe(tall.scale);
  });

  it('lowers the altitude scale when a line of words lies over the top of the path', () => {
    expect(guardRise(tall, PATH, [overPeak])).toBeLessThan(tall.scale);
  });

  it('lowers it until the path hides no more than 48px under the line, and the bodies’ band clears it', () => {
    // #given a line of words over the top of the path
    // #when the guard lowers the scale
    const rise = guardRise(tall, PATH, [overPeak]);
    const runs = arcRuns({ ...tall, rise, yBandTop: tall.horizonY - 90 * rise }, PATH);
    // #then the path runs under it for no more than 48px, and a Moon at the band's top stays well under it
    const band = { ...overPeak, bottom: overPeak.bottom + BODY_BAND * rise + MOON_RADIUS + ARC_CLEARANCE };
    expect({ hidden: arcInside(runs, overPeak) <= WORDS_ARC_RUN, band: arcInside(runs, band) }).toEqual({
      hidden: true,
      band: 0,
    });
  });

  it('lowers it just enough: a scale 1% higher would let the bodies’ band reach the line', () => {
    const rise = guardRise(tall, PATH, [overPeak]) + tall.scale / 100;
    const runs = arcRuns({ ...tall, rise, yBandTop: tall.horizonY - 90 * rise }, PATH);
    const band = { ...overPeak, bottom: overPeak.bottom + BODY_BAND * rise + MOON_RADIUS + ARC_CLEARANCE };
    expect(arcInside(runs, band)).toBeGreaterThan(0);
  });

  it('never changes the sky’s height', () => {
    const rise = guardRise(tall, PATH, [overPeak]);
    const lowered = skyLayout(DESKTOP, { ...base, peak: PEAK, rise });
    expect({ height: lowered.height, horizonY: lowered.horizonY }).toEqual({
      height: tall.height,
      horizonY: tall.horizonY,
    });
  });

  it('lets the path cross a line of words steeply, so the comp’s tall sky stays at 1440x900', () => {
    // #given the hero's words as the page measures them at 1440x900: the conventions' first line meets the path
    // where it climbs, for about 40px
    // #when the guard looks at them
    // #then it keeps the tall sky's scale
    expect(guardRise(tall, PATH, HERO_1440)).toBe(tall.scale);
  });

  it('keeps the comp’s sky at 1440x900 with the words up to 4px higher or lower, as other fonts may set them', () => {
    // #given the hero's words at 1440x900, each line moved a few pixels up or down
    const shifted = [-4, -3, -2, -1, 1, 2, 3, 4].map((dy) =>
      HERO_1440.map((word) => ({ ...word, top: word.top + dy, bottom: word.bottom + dy })),
    );
    // #when the guard looks at each
    // #then the path's diagonal crossings, 39 to 45px under one line, leave the tall sky's scale
    expect(shifted.map((words) => guardRise(tall, PATH, words))).toEqual(shifted.map(() => tall.scale));
  });

  it('lowers the scale at 1280x800, where the tall path would run along the birth line', () => {
    const layout = skyLayout({ width: 1280, height: 800 }, base);
    expect(guardRise(layout, PATH, HERO_1280)).toBeLessThan(layout.scale);
  });

  it('lowers the scale at 1100x820, where the tall path would run along the conventions’ second line', () => {
    const layout = skyLayout({ width: 1100, height: 820 }, base);
    expect(guardRise(layout, PATH, HERO_1100)).toBeLessThan(layout.scale);
  });

  it('keeps a Moon at the top of the bodies’ band a clear margin under the words, once the scale is lowered', () => {
    // #given the 1280x800 sky lowered under the hero's words
    const view = { width: 1280, height: 800 };
    const layout = skyLayout(view, { ...base, peak: PEAK, rise: guardRise(skyLayout(view, base), PATH, HERO_1280) });
    // #when a Moon is drawn at the top of its band over the path's top, among the words' x-range
    const top = PATH.reduce((high, h) => (h.alt > high.alt ? h : high));
    const moon = project(layout, { az: top.az, alt: top.alt + BODY_BAND });
    // #then its disc ends at least ARC_CLEARANCE under every line of the words
    const lowest = Math.max(...HERO_1280.map((word) => word.bottom));
    expect(moon.y - MOON_RADIUS).toBeGreaterThanOrEqual(lowest + ARC_CLEARANCE);
  });

  it('leaves a phone’s scale as it is', () => {
    const phone = skyLayout(PHONE, base);
    expect(guardRise(phone, PATH, [{ left: 0, top: 0, right: 390, bottom: 600 }])).toBe(phone.scale);
  });

  it('merges the words’ boxes line by line: boxes whose heights mostly overlap are one line', () => {
    expect(
      wordLines([
        { left: 63, top: 263, right: 483, bottom: 281 },
        { left: 498, top: 262, right: 542, bottom: 283.6 },
        { left: 63, top: 241, right: 634, bottom: 259 },
      ]),
    ).toEqual([
      { left: 63, top: 262, right: 542, bottom: 283.6 },
      { left: 63, top: 241, right: 634, bottom: 259 },
    ]);
  });
});

describe('a star’s name among the hero’s words', () => {
  // The hero's words at 1440x900 reach 284px down and span x 63 to 634.
  const layout = skyLayout(DESKTOP, { ...base, over: 284, words: HERO_1440 });

  it('is among them over their foot plus ARC_CLEARANCE, across their x-range', () => {
    expect(amongWords(layout, 291, 600, 680)).toBe(true);
  });

  it('is not among them right of them, however high it is', () => {
    expect(amongWords(layout, 291, 680, 760)).toBe(false);
  });

  it('is not among them under their foot plus ARC_CLEARANCE', () => {
    expect(amongWords(layout, 284 + ARC_CLEARANCE, 300, 380)).toBe(false);
  });

  it('is never among them before they are measured', () => {
    expect(amongWords(skyLayout(DESKTOP, { ...base, over: 284 }), 100, 300, 380)).toBe(false);
  });
});

describe('a star a word’s halo would clip', () => {
  const hole = { left: 100, top: 200, right: 300, bottom: 230 };

  it('is clipped where its disc reaches into the hole around the word', () => {
    expect(discClipped({ x: 200, y: 231.5 }, 2, [hole])).toBe(true);
  });

  it('is not clipped where its whole disc lies outside every hole', () => {
    expect(discClipped({ x: 200, y: 232.5 }, 2, [hole])).toBe(false);
  });
});

describe('a sky the guard draws closer together', () => {
  // A 1440x900 sky under words reaching 284px down, its path peaking 77.7° up, drawn at 60% of its scale.
  const scale = DESKTOP.width / 268;
  const lowered = skyLayout(DESKTOP, { ...base, over: 284, peak: 77.7, rise: scale * 0.6 });

  it('keeps the Moon 5.3° over the top of the path on the lower scale', () => {
    const moon = project(lowered, { az: 190, alt: 77.7 + BODY_BAND });
    expect(moon.y).toBeCloseTo(lowered.horizonY - (77.7 + BODY_BAND) * lowered.rise, 6);
  });

  it('draws the sky over the bodies’ band on a scale of its own, so the zenith reaches the top of the view', () => {
    expect(project(lowered, { az: 190, alt: 90 }).y).toBe(SKY_TOP);
  });

  it('draws the sky over the bodies’ band higher the higher it is, from the band’s top up to the zenith', () => {
    const ys = [83, 85, 88, 90].map((alt) => project(lowered, { az: 190, alt }).y);
    expect(ys).toEqual([...ys].sort((a, b) => b - a));
    expect(new Set(ys).size).toBe(4);
  });

  it('keeps one scale from the horizon to the zenith on a phone, which the guard never lowers', () => {
    const phone = skyLayout(PHONE, { ...base, over: 260, peak: 77.7 });
    expect(project(phone, { az: 190, alt: 90 }).y).toBeCloseTo(phone.horizonY - 90 * phone.rise, 6);
  });

  it('keeps the sky’s sweep of azimuth, so each body stays where it was across the view', () => {
    const moon = { az: 206.52, alt: 79.64 };
    expect(project(lowered, moon).x).toBeCloseTo(project(skyLayout(DESKTOP, base), moon).x, 6);
  });
});

describe('projection and markers', () => {
  const layout = skyLayout(DESKTOP, base);

  it('wraps azimuths around north', () => {
    expect(wrapDegrees(190)).toBe(-170);
    expect(wrapDegrees(-190)).toBe(170);
    expect(project(layout, { az: 190, alt: 0 })).toEqual({ x: 720, y: 620 });
  });

  it('rings a body that is up, and threads end at the foot of the ring', () => {
    const moon = markerFor(layout, 'moon', { az: 206.52, alt: 79.64, lon: 81.64 }, 'mrigashira · gate 45.5');
    expect(moon?.below).toBe(false);
    expect(moon?.ring).toBe(22);
    expect(moon?.at.x).toBeCloseTo(720 + 16.52 * (1440 / 268), 3);
    expect(moon?.thread.y).toBeCloseTo((moon?.at.y ?? 0) + 22, 6);
    expect(moon?.tag).toBeNull();
  });

  it('marks a body below the hills on the horizon under its azimuth, with a tag that says so', () => {
    const sun = markerFor(layout, 'sun', { az: 313.14, alt: -72.83, lon: 278.6 }, 'purva ashadha · gate 58.6');
    expect(sun?.below).toBe(true);
    expect(sun?.at.y).toBe(614);
    expect(sun?.tag).toEqual({
      text: 'the Sun, below the hills',
      sub: 'purva ashadha · gate 58.6',
      right: true,
      top: 562,
      offset: expect.closeTo(1440 - (sun?.at.x ?? 0) + 16, 6),
    });
  });

  it('on a phone keeps the tag’s subline, as the approved comp shows it', () => {
    const phone = skyLayout(PHONE, base);
    const sun = markerFor(phone, 'sun', { az: 313.14, alt: -72.83, lon: 278.6 }, 'purva ashadha · gate 58.6');
    expect(sun?.tag?.sub).toBe('purva ashadha · gate 58.6');
  });

  it('on a phone sets the whole two-line tag on the far ridge, just above the Sun, as the approved comp does', () => {
    // #given the Sun below the hills on a 390x844 phone
    const phone = skyLayout(PHONE, base);
    // #when it is marked on the horizon with its subline
    const sun = markerFor(phone, 'sun', { az: 313.14, alt: -72.83, lon: 278.6 }, 'purva ashadha · gate 58.6');
    // #then the tag ends 8px above the mark, low on the ridge rather than over it
    expect(sun?.at.y).toBe(569);
    expect(sun?.tag?.top).toBe(569 - TAG_NAME_HEIGHT - TAG_SUB_HEIGHT - 8);
  });

  it('on a phone lifts a tag with no subline only by its name', () => {
    const phone = skyLayout(PHONE, base);
    const sun = markerFor(phone, 'sun', { az: 313.14, alt: -72.83, lon: 278.6 }, '');
    expect((sun?.tag?.top ?? 0) + TAG_NAME_HEIGHT).toBe((sun?.at.y ?? 0) - 8);
  });

  it('on a phone sets Earth’s tag on the ridge just above its mark too', () => {
    const phone = skyLayout(PHONE, base);
    const earth = markerFor(phone, 'earth', undefined, 'gate 52.6');
    expect((earth?.tag?.top ?? 0) + TAG_NAME_HEIGHT + TAG_SUB_HEIGHT).toBe((earth?.at.y ?? 0) - 8);
  });

  it('says when a body is up but out of view, and puts Earth under your feet', () => {
    expect(markerFor(layout, 'venus', { az: 20, alt: 30, lon: 0 }, '')?.tag?.text).toBe('Venus, out of view');
    const earth = markerFor(layout, 'earth', undefined, 'gate 52.6');
    expect(earth?.tag?.text).toBe('Earth, under your feet');
    expect(earth?.at.x).toBeCloseTo(project(layout, { az: 180, alt: 0 }).x, 6);
  });

  it('marks nothing before the engine has placed the body', () => {
    expect(markerFor(layout, 'mars', undefined, '')).toBeNull();
  });
});

describe('a horizon tag on a phone', () => {
  const SUB = 'uttara bhadrapada · gate 10.6';

  it.each([320, 412])('stays wholly inside a %dpx view wherever its mark falls', (width) => {
    // #given every body marked below the hills or out of view, its mark swept across the whole phone
    const layout = skyLayout({ width, height: 844 }, base);
    const cut: string[] = [];
    for (let x = -120; x <= width + 120; x += 2) {
      const az = layout.az0 + (x - width / 2) / layout.scale;
      for (const body of SKY_BODIES) {
        for (const alt of [-20, 30]) {
          const tag = markerFor(layout, body, { az, alt, lon: 0 }, SUB)?.tag;
          if (!tag) continue;
          // #then the tag's box, as the sky estimates it, never reaches past an edge
          const w = markerTagWidth(tag.text, tag.sub);
          const left = tag.right ? width - tag.offset - w : tag.offset;
          if (!(left >= 0 && left + w <= width)) cut.push(`${tag.text} at ${x}: ${left}..${left + w}`);
        }
      }
    }
    expect(cut).toEqual([]);
  });
});

describe('a body at the edge of the view', () => {
  const layout = skyLayout(DESKTOP, base);
  const at = (x: number, alt = 30): Horizontal & { lon: number } => ({
    az: layout.az0 + (x - layout.width / 2) / layout.scale,
    alt,
    lon: 0,
  });

  it('is in view just inside the edge, where its whole ring shows, and is ringed where it is', () => {
    // #given Mars 9.5px in from the left edge, its 9px ring whole
    // #when the view tests it and marks it
    const marker = markerFor(layout, 'mars', at(9.5), '');
    // #then it counts as in view, and is ringed there with no horizon mark
    expect(bodyInView(layout, 'mars', at(9.5))).toBe(true);
    expect(marker?.below).toBe(false);
    expect(marker?.at.x).toBeCloseTo(9.5, 6);
    expect(marker?.tag).toBeNull();
  });

  it('is out of view on the edge itself, where half its ring would be cut off', () => {
    expect(bodyInView(layout, 'mars', at(0))).toBe(false);
    expect(markerFor(layout, 'mars', at(0), '')?.tag?.text).toBe('Mars, out of view');
  });

  it('is out of view just outside the edge, and is marked on the horizon instead', () => {
    const marker = markerFor(layout, 'mars', at(-0.5), '');
    expect(bodyInView(layout, 'mars', at(-0.5))).toBe(false);
    expect(marker?.below).toBe(true);
    expect(marker?.tag?.text).toBe('Mars, out of view');
  });

  it('keeps the whole ring in view at the right edge too', () => {
    expect(bodyInView(layout, 'mars', at(layout.width - 9.5))).toBe(true);
    expect(bodyInView(layout, 'mars', at(layout.width - 8.5))).toBe(false);
  });

  it('needs room for the Moon’s wider ring', () => {
    expect(bodyInView(layout, 'moon', at(22.5))).toBe(true);
    expect(bodyInView(layout, 'moon', at(21.5))).toBe(false);
    expect(markerFor(layout, 'moon', at(21.5), '')?.tag?.text).toBe('the Moon, out of view');
  });

  it('is out of view when it is not up over the hills, wherever it is across the view', () => {
    expect(bodyInView(layout, 'mars', at(720, 0.4))).toBe(false);
    expect(bodyInView(layout, 'mars', at(720, 0.5))).toBe(true);
    expect(markerFor(layout, 'mars', at(720, 0.5), '')?.below).toBe(false);
  });
});

describe('the label floor', () => {
  it('sits at the far ridge’s highest reach: no ridge rises above it, on a desktop or a phone', () => {
    expect(SKY_LABEL_FLOOR).toBe(60);
    for (const layout of [skyLayout(DESKTOP, base), skyLayout(PHONE, base)]) {
      for (const depth of [0, 1, 2, 3]) {
        const ys = [...ridgeFor(layout, depth).matchAll(/L\S+ (\S+)/g)].map((m) => Number(m[1]));
        expect(Math.min(...ys), `depth ${depth}`).toBeGreaterThanOrEqual(labelFloor(layout));
      }
    }
  });

  it('keeps a whole tag above it, or its name alone, or nothing', () => {
    const layout = skyLayout(DESKTOP, base);
    const floor = labelFloor(layout);
    expect(floor).toBe(560);
    expect(fitTag(layout, floor - TAG_NAME_HEIGHT - TAG_SUB_HEIGHT, true)).toBe('all');
    expect(fitTag(layout, floor - TAG_NAME_HEIGHT - 4, true)).toBe('name');
    expect(fitTag(layout, floor - TAG_NAME_HEIGHT, false)).toBe('name');
    expect(fitTag(layout, floor - 10, false)).toBe('none');
  });
});

describe('words and shapes on the sky', () => {
  it('says when a low body is rising or setting', () => {
    expect(skyName('Jupiter', { az: 99.18, alt: 43.33 })).toBe('Jupiter');
    expect(skyName('Jupiter', { az: 100, alt: 20 })).toBe('Jupiter, rising');
    expect(skyName('Mars', { az: 260, alt: 10 })).toBe('Mars, setting');
  });

  it('names a body the way a sentence does', () => {
    expect(theBody('sun')).toBe('the Sun');
    expect(theBody('north-node')).toBe('the North Node');
    expect(theBody('venus')).toBe('Venus');
    expect(theBody('earth')).toBe('Earth');
  });

  it("names each body's nakshatra and gate, and leaves out what the window did not keep", () => {
    expect(skySubline(EXACT, 'moon')).toBe('mrigashira · gate 45.5');
    expect(skySubline(EXACT, 'uranus')).toBe('gate 38.1');
    expect(skySubline(EXACT, 'north-node')).toBe('uttara ashadha · gate 60.2');
    expect(skySubline(WINDOW, 'moon')).toBe('');
  });

  it('closes a ridge to the bottom of the view, and darkens the unlit part of the Moon', () => {
    const ridge = ridgePath(0.4, 538, 26, 40, 702);
    expect(ridge.startsWith('M0 538 L0 ')).toBe(true);
    expect(ridge.endsWith(' V702 H0Z')).toBe(true);
    expect(moonPhasePath({ x: 0, y: 0 }, 10, 1, 0)).toBe('M0 -10 A10 10 0 0 0 0 10 A10 10 0 0 1 0 -10Z');
  });

  it('turns the shading with the Sun: half a turn, and the terminator is tilted with it', () => {
    expect(moonPhasePath({ x: 0, y: 0 }, 10, 0.25, Math.PI)).toBe('M0 10 A10 10 0 0 0 0 -10 A5 10 180 0 0 0 10Z');
  });
});

describe('the way from the Moon to the Sun', () => {
  it('is the direction between the two as the view draws them', () => {
    const layout = skyLayout(DESKTOP, base);
    const moon = { az: 206.52, alt: 79.64 };
    const sun = { az: 313.14, alt: -72.83 };
    const [m, s] = [project(layout, moon), project(layout, sun)];
    expect(towardSun(layout, moon, sun)).toBeCloseTo(Math.atan2(s.y - m.y, s.x - m.x), 6);
  });

  it('is the direction as drawn in a sky the guard draws closer together', () => {
    const layout = skyLayout(DESKTOP, { ...base, over: 284, peak: 77.7, rise: (DESKTOP.width / 268) * 0.6 });
    const moon = { az: 206.52, alt: 79.64 };
    const sun = { az: 313.14, alt: -72.83 };
    const [m, s] = [project(layout, moon), project(layout, sun)];
    expect(towardSun(layout, moon, sun)).toBeCloseTo(Math.atan2(s.y - m.y, s.x - m.x), 6);
  });

  it('is the direction as drawn from a point over the bodies’ band, on the sky’s upper scale', () => {
    // #given a point 86° up, over the band, in a 1440x900 sky drawn closer together, and the Sun up beside it
    const layout = skyLayout(DESKTOP, { ...base, over: 284, peak: 77.7, rise: (DESKTOP.width / 268) * 0.6 });
    const moon = { az: 206.52, alt: 86 };
    const sun = { az: 240, alt: 40 };
    // #when the way from the Moon to the Sun is worked out
    const [m, s] = [project(layout, moon), project(layout, sun)];
    // #then it points from the Moon's drawn place to the Sun's
    expect(towardSun(layout, moon, sun)).toBeCloseTo(Math.atan2(s.y - m.y, s.x - m.x), 6);
  });

  it('goes the short way round when the view’s edge falls between them', () => {
    const layout = skyLayout(DESKTOP, base);
    expect(towardSun(layout, { az: 300, alt: 20 }, { az: 30, alt: -10 })).toBeCloseTo(Math.atan2(30, 90), 6);
  });
});

describe('a sky tag the arc would run along', () => {
  // A 1440x900 desktop sky: the horizon at 620, so the label floor at 560; no words over it yet.
  const layout = skyLayout(DESKTOP, base);
  const moonTag = (top: number) => ({
    top,
    lines: [
      { left: 800, width: 48, height: TAG_NAME_HEIGHT },
      { left: 800, width: 170, height: TAG_SUB_HEIGHT },
    ],
  });
  const flatAt = (y: number) => [
    [
      { x: 0, y },
      { x: 1440, y },
    ],
  ];

  it('stays where it is when the arc crosses it steeply', () => {
    const steep = [
      [
        { x: 820, y: 200 },
        { x: 880, y: 500 },
      ],
    ];
    expect(clearOfArc(layout, steep, moonTag(280), [])).toBe(280);
  });

  it('moves over the arc, its foot 6px clear of it, when the arc would run along a line of it', () => {
    // #given the arc running flat through the tag's subline at 310
    const arc = flatAt(310);
    // #when the tag is placed
    const top = clearOfArc(layout, arc, moonTag(280), []);
    // #then it sits over the arc, 6px clear
    expect(top + TAG_NAME_HEIGHT + TAG_SUB_HEIGHT).toBe(310 - 6);
  });

  it('keeps clear of where the arc rises highest across it', () => {
    const rising = [
      [
        { x: 700, y: 330 },
        { x: 1000, y: 300 },
      ],
    ];
    const top = clearOfArc(layout, rising, moonTag(285), []);
    expect(top + TAG_NAME_HEIGHT + TAG_SUB_HEIGHT).toBeCloseTo(300 + (30 * 30) / 300 - 6, 6);
  });

  it('moves under the arc when over it would reach the hero’s words', () => {
    // #given words across the tag reaching 250px down, kept ARC_CLEARANCE clear: nothing over the arc above 274
    const worded = skyLayout(DESKTOP, { ...base, over: 250 });
    const words = { left: 0, top: 0, right: 1440, bottom: 250 + ARC_CLEARANCE };
    // #when the tag is placed against an arc running flat through it at 310
    const top = clearOfArc(worded, flatAt(310), moonTag(280), [words]);
    // #then it sits under the arc, 6px clear
    expect(top).toBe(316);
  });

  it('moves over the arc beside the words, where they end short of the tag', () => {
    // #given the hero's words reaching 250px down, but only as far right as 640, and the tag from 800
    const worded = skyLayout(DESKTOP, { ...base, over: 250 });
    const words = { left: 40, top: 120, right: 640, bottom: 250 + ARC_CLEARANCE };
    // #when the tag is placed against an arc running flat through it at 310
    const top = clearOfArc(worded, flatAt(310), moonTag(280), [words]);
    // #then it sits over the arc, 6px clear, beside the words
    expect(top + TAG_NAME_HEIGHT + TAG_SUB_HEIGHT).toBe(310 - 6);
  });

  it('moves under the arc when over it would leave the top of the view', () => {
    expect(clearOfArc(layout, flatAt(40), moonTag(12), [])).toBe(46);
  });

  it('stays where it is when over the arc meets the words and under it meets another tag', () => {
    const worded = skyLayout(DESKTOP, { ...base, over: 250 });
    const words = { left: 0, top: 0, right: 1440, bottom: 250 + ARC_CLEARANCE };
    const mars = { left: 900, top: 330, right: 1030, bottom: 372 };
    expect(clearOfArc(worded, flatAt(310), moonTag(280), [words, mars])).toBe(280);
  });

  it('stays where it is when over the arc meets the words and under it reaches the hills', () => {
    const worded = skyLayout(DESKTOP, { ...base, over: 450 });
    const words = { left: 0, top: 0, right: 1440, bottom: 450 + ARC_CLEARANCE };
    expect(clearOfArc(worded, flatAt(520), moonTag(490), [words])).toBe(490);
  });

  it('stays beside the body it names: it never moves farther than its own height', () => {
    // #given words over the arc, and an arc that runs flat through the tag, then falls steeply under its right end
    const worded = skyLayout(DESKTOP, { ...base, over: 250 });
    const words = { left: 0, top: 0, right: 1440, bottom: 250 + ARC_CLEARANCE };
    const falling = [
      [
        { x: 700, y: 310 },
        { x: 950, y: 310 },
        { x: 980, y: 420 },
      ],
    ];
    // #when the tag is placed, under the arc being 100px down
    // #then it stays where it was
    expect(clearOfArc(worded, falling, moonTag(280), [words])).toBe(280);
  });

  it('never moves onto another tag over the arc', () => {
    const star = { left: 830, top: 255, right: 900, bottom: 273 };
    expect(clearOfArc(layout, flatAt(310), moonTag(280), [star])).toBe(316);
  });
});

describe('the scales along the Sun’s path', () => {
  const layout = skyLayout(DESKTOP, base);
  const sky = birthSky(EXACT.input, null);
  const AYANAMSA = EXACT.jyotish.ayanamsaDeg;
  const DEG = Math.PI / 180;
  /** A path drawn whole across the view, every point of it up: as no real sky has it, so every tick shows. */
  const wholeUp = (lon: number): Horizontal => ({
    az: layout.az0 + 100 * Math.cos(lon * DEG),
    alt: 40 + 30 * Math.sin(lon * DEG),
  });

  it('marks the 27 nakshatras, the 64 gates and the 24 solar terms where the path is all up and in view', () => {
    const ticks = arcTicks(layout, wholeUp, AYANAMSA);
    const count = (scale: string): number => ticks.filter((tick) => tick.scale === scale).length;
    expect([count('nakshatra'), count('gate'), count('term')]).toEqual([27, 64, 24]);
  });

  it('marks the nakshatras from the chart’s own ayanamsa, the gates from gate 17’s edge, the terms from 0°', () => {
    const ticks = arcTicks(layout, wholeUp, AYANAMSA);
    const first = (scale: string): number | undefined => ticks.find((tick) => tick.scale === scale)?.lon;
    expect([first('nakshatra'), first('gate'), first('term')]).toEqual([AYANAMSA, GATE_START, 0]);
  });

  it('leaves out every tick where the path is under 1°', () => {
    const ticks = arcTicks(layout, sky.pathAt, AYANAMSA);
    expect(ticks.every((tick) => sky.pathAt(tick.lon).alt >= 1)).toBe(true);
  });

  it('draws a gate tick across the path at its longitude, along the path’s normal, 5px long', () => {
    // #given the gate tick nearest the top of the Tokyo sky's path
    const tick = arcTicks(layout, sky.pathAt, AYANAMSA)
      .filter((t) => t.scale === 'gate')
      .reduce((high, t) => (sky.pathAt(t.lon).alt > sky.pathAt(high.lon).alt ? t : high));
    // #when it is compared with the path where it is drawn
    const on = project(layout, sky.pathAt(tick.lon));
    const before = project(layout, sky.pathAt(tick.lon - 0.3));
    const after = project(layout, sky.pathAt(tick.lon + 0.3));
    const along = { x: after.x - before.x, y: after.y - before.y };
    const across = { x: tick.x2 - tick.x1, y: tick.y2 - tick.y1 };
    // #then it is centered on the path, square to it, and 5px long
    expect({
      x: (tick.x1 + tick.x2) / 2 - on.x,
      y: (tick.y1 + tick.y2) / 2 - on.y,
      square: (along.x * across.x + along.y * across.y) / Math.hypot(along.x, along.y),
      length: Math.hypot(across.x, across.y),
    }).toEqual({
      x: expect.closeTo(0, 6),
      y: expect.closeTo(0, 6),
      square: expect.closeTo(0, 6),
      length: expect.closeTo(5, 6),
    });
  });

  it('draws the nakshatra ticks up the sky from the path and the solar-term ticks down it', () => {
    const ticks = arcTicks(layout, sky.pathAt, AYANAMSA);
    const side = (scale: string): boolean[] =>
      ticks
        .filter((tick) => tick.scale === scale)
        .map((tick) => {
          const on = project(layout, sky.pathAt(tick.lon));
          const normal = pathNormal(layout, sky.pathAt, tick.lon);
          return (tick.x2 - on.x) * normal.x + (tick.y2 - on.y) * normal.y > 0;
        });
    expect({ nakshatra: new Set(side('nakshatra')), term: new Set(side('term')) }).toEqual({
      nakshatra: new Set([true]),
      term: new Set([false]),
    });
  });

  it('lights the Sun’s mansion, gate and solar term from where each begins', () => {
    // #given the Sun at 278.6° in Purva Ashadha, gate 58, in the term that begins at the winter solstice
    // #when its spans are laid along the path
    const spans = arcSpans(layout, sky.pathAt, 'sun', 278.6, AYANAMSA, []);
    // #then they begin at the 20th nakshatra's edge, gate 58's edge and 270°
    expect(spans.map((span) => [span.scale, span.start])).toEqual([
      ['mansion', expect.closeTo(AYANAMSA + 19 * (360 / 27), 9)],
      ['gate', expect.closeTo(GATE_START + GATE_WHEEL.indexOf(58) * (360 / 64), 9)],
      ['term', 270],
    ]);
  });

  it('lights the Moon’s mansion and gate, and no solar term, which only the Sun keeps', () => {
    const spans = arcSpans(layout, sky.pathAt, 'moon', 81.64, AYANAMSA, []);
    expect(spans.map((span) => [span.scale, span.start])).toEqual([
      ['mansion', expect.closeTo(AYANAMSA + 4 * (360 / 27), 9)],
      ['gate', expect.closeTo(GATE_START + GATE_WHEEL.indexOf(45) * (360 / 64), 9)],
    ]);
  });

  it('lights nothing for Earth, which is under the visitor’s feet rather than on the path', () => {
    expect(arcSpans(layout, sky.pathAt, 'earth', 98.6, AYANAMSA, [])).toEqual([]);
  });

  it('leaves out a tick where the path is parted around a word, so no tick stands in the gap', () => {
    // #given a word's hole over the path, around the tick nearest the top of the Tokyo sky's path
    const all = arcTicks(layout, sky.pathAt, AYANAMSA);
    const top = all.reduce((high, t) => (sky.pathAt(t.lon).alt > sky.pathAt(high.lon).alt ? t : high));
    const at = project(layout, sky.pathAt(top.lon));
    const hole = { left: at.x - 30, top: at.y - 12, right: at.x + 30, bottom: at.y + 12 };
    const parted = (tick: { lon: number }): boolean => {
      const p = project(layout, sky.pathAt(tick.lon));
      return p.x >= hole.left && p.x <= hole.right && p.y >= hole.top && p.y <= hole.bottom;
    };
    // #when the ticks are marked with the hole
    const ticks = arcTicks(layout, sky.pathAt, AYANAMSA, [hole]);
    // #then every tick but those whose stretch of path is parted is there
    expect({ some: all.some(parted), ticks }).toEqual({ some: true, ticks: all.filter((tick) => !parted(tick)) });
  });

  it('breaks the spans where the path is parted around a word, the mansion’s too, though off the path', () => {
    // #given the Moon's spans on the whole-up path, and a word's hole over the path in the middle of its gate
    const [mansion, gate] = arcSpans(layout, wholeUp, 'moon', 81.64, AYANAMSA, []);
    const middle = project(layout, wholeUp((gate?.start ?? 0) + 360 / 128));
    const hole = { left: middle.x - 6, top: middle.y - 6, right: middle.x + 6, bottom: middle.y + 6 };
    // #when the spans are laid with the hole
    const [mansionParted, gateParted] = arcSpans(layout, wholeUp, 'moon', 81.64, AYANAMSA, [], [hole]);
    // #then both break there, though the mansion's span runs 13px up the sky from the hole
    const pieces = (d: string | undefined): number | undefined => d?.match(/M/g)?.length;
    expect([pieces(mansion?.d), pieces(gate?.d), pieces(mansionParted?.d), pieces(gateParted?.d)]).toEqual([
      1, 1, 2, 2,
    ]);
  });

  it('breaks a span level with a line of the hero’s words until it is 240px past the line’s end', () => {
    // #given the Moon's mansion span on the whole-up path, 13px up the sky from it, and a line of words level with
    // its middle that ends 240px left of it
    const [mansion] = arcSpans(layout, wholeUp, 'moon', 81.64, AYANAMSA, []);
    const lon = (mansion?.start ?? 0) + 360 / 54;
    const on = project(layout, wholeUp(lon));
    const normal = pathNormal(layout, wholeUp, lon);
    const at = { x: on.x + normal.x * 13, y: on.y + normal.y * 13 };
    const line = { left: at.x - 600, top: at.y - 9, right: at.x - SPAN_LEVEL_REACH, bottom: at.y + 9 };
    const worded = skyLayout(DESKTOP, { ...base, words: [line] });
    // #when the spans are laid beside it
    const [parted] = arcSpans(worded, wholeUp, 'moon', 81.64, AYANAMSA, []);
    // #then the span keeps its stretch past that reach, and no point of it lies level with the line short of it
    const vertices = [...(parted?.d ?? '').matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
    }));
    const level = vertices.filter(
      (v) =>
        v.y > line.top - PART_CLEARANCE && v.y < line.bottom + PART_CLEARANCE && v.x < line.right + SPAN_LEVEL_REACH,
    );
    expect({ kept: vertices.length > 0, level }).toEqual({ kept: true, level: [] });
  });

  it('keeps the gate’s span, which lies on the path, inside a band beside the words, and drops the mansion’s there', () => {
    // #given the Moon's spans on the whole-up path, and a line of words level with the middle of its gate, so the
    // band beside the line takes in both the path and the mansion's scale 13px up the sky
    const [, gate] = arcSpans(layout, wholeUp, 'moon', 81.64, AYANAMSA, []);
    const on = project(layout, wholeUp((gate?.start ?? 0) + 360 / 128));
    const line = { left: on.x - 600, top: on.y - 20, right: on.x, bottom: on.y + 5 };
    const band = {
      top: line.top - PART_CLEARANCE,
      right: line.right + SPAN_LEVEL_REACH,
      bottom: line.bottom + PART_CLEARANCE,
    };
    const worded = skyLayout(DESKTOP, { ...base, words: [line] });
    // #when the spans are laid beside it
    const spans = arcSpans(worded, wholeUp, 'moon', 81.64, AYANAMSA, []);
    // #then the gate's span keeps its points in the band, and the mansion's has none there
    const inBand = (scale: string): number =>
      [...(spans.find((span) => span.scale === scale)?.d ?? '').matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)]
        .map((m) => ({ x: Number(m[1]), y: Number(m[2]) }))
        .filter((v) => v.y > band.top && v.y < band.bottom && v.x < band.right).length;
    expect({ gate: inBand('gate') > 0, mansion: inBand('mansion') }).toEqual({ gate: true, mansion: 0 });
  });

  it('parts a span around a body on it', () => {
    // #given the Moon's gate span on the whole-up path, and a body sitting in its middle
    const [, gate] = arcSpans(layout, wholeUp, 'moon', 81.64, AYANAMSA, []);
    const middle = project(layout, wholeUp((gate?.start ?? 0) + 360 / 128));
    // #when the span is laid with the body kept clear by 10px
    const [, parted] = arcSpans(layout, wholeUp, 'moon', 81.64, AYANAMSA, [{ ...middle, r: 10 }]);
    // #then it is drawn in two pieces
    expect([gate?.d.match(/M/g)?.length, parted?.d.match(/M/g)?.length]).toEqual([1, 2]);
  });
});
