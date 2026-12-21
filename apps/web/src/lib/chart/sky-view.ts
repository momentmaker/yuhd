import type { ChartEnvelope } from '@yuhd/engine';
import { rev } from '../../scripts/sky/astro.ts';
import { GATE_SPAN, GATE_START, NAKSHATRA_SPAN } from '../../scripts/sky/traditions.ts';
import type { Horizontal, Placement } from './birth-sky.ts';
import { GRAHA_OF, type SkyBody } from './links.ts';
import { HD_BODY_NAMES, nakshatraName } from './names.ts';
import { type Area, PART_CLEARANCE } from './text-holes.ts';

export type Point = { x: number; y: number };
export type SkyLayout = {
  width: number;
  height: number;
  horizonY: number;
  /** Pixels per degree of azimuth. */
  scale: number;
  /** Pixels per degree of altitude: the scale, or less where the guard lowers it under the hero's words. */
  rise: number;
  /**
   * The altitude up to which `rise` holds: in a sky that draws its altitudes closer together, the top of the band
   * the bodies can reach, BODY_BAND over the top of the Sun's path; otherwise 90. Above it the sky is drawn on a
   * scale of its own, from `yBandTop` up to the zenith at SKY_TOP.
   */
  bandTop: number;
  /** Where `bandTop` is drawn. */
  yBandTop: number;
  /** How far down the sky the hero's words reach, from its top; 0 until measured. */
  over: number;
  /** Each of the hero's words' own boxes, from the sky's top left, as the guard measures them; none until measured. */
  words: readonly Area[];
  /** The azimuth in the middle of the view. */
  az0: number;
  /** The azimuth the page faces: the equator's side of the sky, as on the home page. */
  facing: number;
  phone: boolean;
};
/** One line of a sky tag, as the sky estimates it before it is drawn: its left edge, width and line height. */
export type TagLine = { left: number; width: number; height: number };
/** A sky tag's lines from `top` down: its name, then its subline. */
export type TagShape = { top: number; lines: readonly TagLine[] };
export type ArcTick = {
  scale: 'nakshatra' | 'gate' | 'term';
  lon: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};
/** A lit span: where on its scale it begins, in tropical longitude, and its stroke along the path. */
export type ArcSpan = { scale: 'mansion' | 'gate' | 'term'; start: number; d: string };
/** A body the spans part around, and how far they keep from it. */
export type KeepClear = Point & { r: number };
export type SkyMarker = {
  at: Point;
  ring: number;
  below: boolean;
  /** Where threads end: the foot of the ring, or the mark on the horizon. */
  thread: Point;
  /** `offset` is the tag's distance from the view's left side, or from its right side when `right`, in CSS pixels. */
  tag: { text: string; sub: string; right: boolean; top: number; offset: number } | null;
};

/** The widest view drawn as a phone, inclusive, as the stylesheet's max-width: 860px is. */
export const PHONE_MAX_WIDTH = 860;
/**
 * The stylesheet's own test for a phone. A page asks it rather than comparing a measured width: media queries count a
 * classic scrollbar, which clientWidth leaves out, so near 860px the two disagree by up to the scrollbar's width.
 */
export const PHONE_QUERY = `(max-width: ${PHONE_MAX_WIDTH}px)`;
/**
 * How far under the hero's words a sky the guard draws closer together keeps the top of the Moon's disc at the top of
 * its band.
 */
export const ARC_CLEARANCE = 24;
/** Where a sky that draws its altitudes closer together draws the zenith, so its upper sky still has stars. */
export const SKY_TOP = 16;
/**
 * How far off the Sun's path the Moon and the planets reach, in degrees of ecliptic latitude: no body but Pluto
 * stands higher than the path's top by more than this.
 */
export const BODY_BAND = 5.3;
/** The Moon's disc on a desktop, and on a phone. */
export const MOON_RADIUS = 14;
export const PHONE_MOON_RADIUS = 11;
export const PAN_LIMIT = 150;
/** The far ridge rises at most this far over the horizon (amplitude 26 over a base 34px up), so labels end above it. */
export const SKY_LABEL_FLOOR = 60;
/** A sky tag's italic name line (20px at 1.2) and its meta-caps subline (13px on an 18px line), as Task 13 sets them. */
export const TAG_NAME_HEIGHT = 24;
export const TAG_SUB_HEIGHT = 18;
/** The farthest the arc may run under one line of a sky tag before the tag moves off it. */
export const TAG_ARC_RUN = 40;
/**
 * The farthest the arc may run hidden under one line of the hero's words before the guard lowers the sky's altitude
 * scale. Looser than a tag's: where the arc climbs diagonally through an 18px line of meta caps it hides about 40px
 * of itself, as the tall arc does through the conventions line at 1440x900 (40.5px, or 41.6px with the line 1px
 * higher), and at 40 one font pixel that moved the line would tip the whole sky lower. A path that runs along a
 * line hides far more: 140 to 215px at 1280x800 and 1100x820.
 */
export const WORDS_ARC_RUN = 48;
/**
 * How far right of a line of the hero's words a lit span off the path, level with it within PART_CLEARANCE of its
 * height, stays away: closer, a span running along the line toward a body reads as a leader line from the words.
 */
export const SPAN_LEVEL_REACH = 240;
/** How far clear of the arc a tag moved off it sits. */
export const TAG_ARC_GAP = 6;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
export const wrapDegrees = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;
export const facingFor = (lat: number): number => (lat >= 0 ? 180 : 0);
export const clampPan = (pan: number): number => clamp(pan, -PAN_LIMIT, PAN_LIMIT);

/**
 * The approved crop: a tall, wide sweep on a desktop; on a phone about three quarters of the height, centered on the
 * selected body when it is up. `over` is how far down the sky the hero's words reach, and `peak` the highest altitude
 * of the Sun's path. Altitudes are drawn at the azimuth scale unless the guard (guardRise) passes a lower `rise`; the
 * sky's height never changes with it. A sky drawn closer together keeps the band the bodies can reach, up to
 * BODY_BAND over the path's top, at `rise`, and draws what lies over the band on a scale of its own, up to the zenith
 * at SKY_TOP, so its upper sky is not left starless.
 */
export function skyLayout(
  /** `phone`: what the stylesheet's PHONE_QUERY says; without it, the width decides. */
  view: { width: number; height: number; phone?: boolean },
  options: {
    lat: number;
    selected: Horizontal | null;
    failed: boolean;
    window: boolean;
    pan: number;
    over?: number;
    words?: readonly Area[];
    peak?: number;
    rise?: number;
  },
): SkyLayout {
  const phone = view.phone ?? view.width <= PHONE_MAX_WIDTH;
  const tall = phone ? clamp(view.height * 0.76, 560, 660) : clamp(view.height * 0.78, 600, 720);
  const height = Math.round((options.failed ? 0.72 : 1) * tall);
  const horizonY = height - (phone ? 66 : 82);
  const scale = phone ? 4.1 : view.width / 268;
  const rise = Math.min(scale, options.rise ?? scale);
  const bandTop = Math.min(90, (options.peak ?? 90) + BODY_BAND);
  const facing = facingFor(options.lat);
  const target = options.selected;
  let az0 = facing + (phone ? 35 : 10);
  if (phone && !options.failed && target && target.alt > 4) {
    az0 = facing + clamp(wrapDegrees(target.az - facing), -30, 70);
  }
  if (options.window) az0 = facing;
  const yBandTop = horizonY - bandTop * rise;
  const split = rise < scale && bandTop < 90 && yBandTop > SKY_TOP;
  return {
    width: view.width,
    height,
    horizonY,
    scale,
    rise,
    bandTop: split ? bandTop : 90,
    yBandTop: split ? yBandTop : horizonY - 90 * rise,
    over: options.over ?? 0,
    words: options.words ?? [],
    az0: az0 + clampPan(options.pan),
    facing,
    phone,
  };
}

/** The guard tries the altitude scale at every half percent below the tall sky's, down to a quarter of it. */
const GUARD_STEPS = 200;
const GUARD_FLOOR = 0.25;

const sharesLine = (a: Area, b: Area): boolean =>
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.bottom - a.top, b.bottom - b.top) / 2;

/** The words' boxes merged line by line: boxes whose heights mostly overlap are one line. */
export function wordLines(words: readonly Area[]): Area[] {
  const lines: Area[] = [];
  for (const word of words) {
    const i = lines.findIndex((line) => sharesLine(line, word));
    const line = lines[i];
    if (!line) {
      lines.push({ ...word });
      continue;
    }
    lines[i] = {
      left: Math.min(line.left, word.left),
      top: Math.min(line.top, word.top),
      right: Math.max(line.right, word.right),
      bottom: Math.max(line.bottom, word.bottom),
    };
  }
  return lines;
}

/** No line hides more than WORDS_ARC_RUN of the arc. */
function hidesNoRun(runs: readonly Point[][], lines: readonly Area[]): boolean {
  return lines.every((line) => arcInside(runs, line) <= WORDS_ARC_RUN);
}

/**
 * The band the bodies can reach over the arc, BODY_BAND up and a Moon's disc more, ends ARC_CLEARANCE under every
 * line it passes under: the arc keeps out of each line and of the stretch that far beneath it.
 */
function bandClear(runs: readonly Point[][], lines: readonly Area[], rise: number): boolean {
  const reach = BODY_BAND * rise + MOON_RADIUS + ARC_CLEARANCE;
  return lines.every((line) => arcInside(runs, { ...line, bottom: line.bottom + reach }) === 0);
}

/** A layout drawing every altitude at `rise`: the arc and the bodies' band are all drawn on that one scale. */
const atRise = (layout: SkyLayout, rise: number): SkyLayout => ({
  ...layout,
  rise,
  bandTop: 90,
  yBandTop: layout.horizonY - 90 * rise,
});

/**
 * The guard: the altitude scale a desktop sky draws at, from the tall sky `layout`, the Sun's `path` and the hero's
 * `words` (each word's own box, from the sky's top left). It keeps the tall sky's scale unless the path would run
 * hidden along a line of the words. Then it lowers the scale just enough that, where the words are, no line hides
 * more than WORDS_ARC_RUN of the arc and the band the bodies can reach over the arc clears every line by
 * ARC_CLEARANCE, so no body can touch a word. It needs no body's place, so the sky does not move when the bodies
 * arrive. Phones keep their scale.
 */
export function guardRise(layout: SkyLayout, path: readonly Horizontal[], words: readonly Area[]): number {
  if (layout.phone) return layout.scale;
  const lines = wordLines(words);
  if (hidesNoRun(arcRuns(atRise(layout, layout.scale), path), lines)) return layout.scale;
  for (let step = 1; 1 - step / GUARD_STEPS >= GUARD_FLOOR; step += 1) {
    const rise = layout.scale * (1 - step / GUARD_STEPS);
    const runs = arcRuns(atRise(layout, rise), path);
    if (hidesNoRun(runs, lines) && bandClear(runs, lines, rise)) return rise;
  }
  return layout.scale * GUARD_FLOOR;
}

/** The height an altitude is drawn at: `rise` up to `bandTop`, and over it the sky's upper scale up to the zenith. */
export function altitudeY(layout: SkyLayout, alt: number): number {
  if (alt <= layout.bandTop) return layout.horizonY - alt * layout.rise;
  return layout.yBandTop - ((alt - layout.bandTop) * (layout.yBandTop - SKY_TOP)) / (90 - layout.bandTop);
}

export function project(layout: SkyLayout, p: Horizontal): Point {
  return {
    x: layout.width / 2 + wrapDegrees(p.az - layout.az0) * layout.scale,
    y: altitudeY(layout, p.alt),
  };
}

export function inView(layout: SkyLayout, p: Point, margin = 8): boolean {
  return p.x > -margin && p.x < layout.width + margin;
}

/** The ring the selected body takes: the Moon's is wider, as its disc is. */
export function ringFor(layout: SkyLayout, body: SkyBody): number {
  return body === 'moon' ? (layout.phone ? 18 : 22) : 9;
}

/**
 * The one test of whether a body is in view: up over the hills, with its whole ring inside the view's edges. The sky
 * draws a body's dot and tag only then, and markerFor rings the selected body where it is only then; otherwise it is
 * marked on the horizon.
 */
export function bodyInView(layout: SkyLayout, body: SkyBody, placement: Horizontal): boolean {
  if (placement.alt < 0.5) return false;
  const { x } = project(layout, placement);
  const ring = ringFor(layout, body);
  return x >= ring && x <= layout.width - ring;
}

/**
 * The Sun's path as the view draws it: runs of points, walked as a ring from its lowest point back to it, so a run
 * does not break where longitude turns 357° to 0°. A run ends where the path goes under the hills, and where a step
 * jumps across the view (behind the viewer, or a fast sweep in azimuth near the zenith); the point after a jump
 * starts the next run, so no step on either side of it is lost.
 */
export function arcRuns(layout: SkyLayout, path: readonly Horizontal[]): Point[][] {
  const lowest = path.reduce((low, h, i) => (h.alt < (path[low]?.alt ?? h.alt) ? i : low), 0);
  const runs: Point[][] = [];
  let run: Point[] | null = null;
  let previous: Point | null = null;
  for (const h of [...path.slice(lowest), ...path.slice(0, lowest + 1)]) {
    const p = project(layout, h);
    const jump = previous !== null && Math.abs(p.x - previous.x) >= layout.width / 2;
    if (h.alt > -4) {
      if (!run || jump) {
        run = [];
        runs.push(run);
      }
      run.push(p);
    } else {
      run = null;
    }
    previous = p;
  }
  return runs;
}

/** How long a stretch of the segment from `a` to `b` lies inside `area` (Liang-Barsky clipping). */
function lengthInside(a: Point, b: Point, area: Area): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  let from = 0;
  let to = 1;
  for (const [p, q] of [
    [-dx, a.x - area.left],
    [dx, area.right - a.x],
    [-dy, a.y - area.top],
    [dy, area.bottom - a.y],
  ] as const) {
    if (p === 0) {
      if (q < 0) return 0;
      continue;
    }
    const t = q / p;
    if (p < 0) from = Math.max(from, t);
    else to = Math.min(to, t);
    if (from > to) return 0;
  }
  return (to - from) * Math.hypot(dx, dy);
}

/** How far the drawn arc runs inside `area`. */
export function arcInside(runs: readonly Point[][], area: Area): number {
  let length = 0;
  for (const run of runs) {
    for (let i = 1; i < run.length; i += 1) {
      const [a, b] = [run[i - 1], run[i]];
      if (a && b) length += lengthInside(a, b, area);
    }
  }
  return length;
}

/** The highest and lowest the drawn arc reaches between `left` and `right`, or null where it does not pass. */
export function arcBetween(
  runs: readonly Point[][],
  left: number,
  right: number,
): { top: number; bottom: number } | null {
  let top = Number.POSITIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const run of runs) {
    for (let i = 1; i < run.length; i += 1) {
      const [a, b] = [run[i - 1], run[i]];
      if (!a || !b) continue;
      const lo = Math.max(left, Math.min(a.x, b.x));
      const hi = Math.min(right, Math.max(a.x, b.x));
      if (lo > hi) continue;
      const yAt = (x: number): number => a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
      const ys = a.x === b.x ? [a.y, b.y] : [yAt(lo), yAt(hi)];
      top = Math.min(top, ...ys);
      bottom = Math.max(bottom, ...ys);
    }
  }
  return top <= bottom ? { top, bottom } : null;
}

const overlaps = (a: Area, b: Area): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Where a sky tag goes so the arc crosses it rather than running along it. A tag the arc would run under for more
 * than TAG_ARC_RUN along one line moves over the arc, its foot TAG_ARC_GAP clear of the arc's highest point across
 * the tag; where that would meet something in `others` (the other tags, and the hero's words and the nav, each
 * reaching ARC_CLEARANCE below its text) or leave the view's top, it moves under the arc instead, still above the
 * label floor. It moves at most its own height, so it stays beside the body it names; where neither side is free,
 * it stays where it was.
 */
export function clearOfArc(
  layout: SkyLayout,
  runs: readonly Point[][],
  tag: TagShape,
  others: readonly Area[],
): number {
  const lineAreas = (top: number): Area[] => {
    let y = top;
    return tag.lines.map((line) => {
      const area = { left: line.left, top: y, right: line.left + line.width, bottom: y + line.height };
      y += line.height;
      return area;
    });
  };
  if (lineAreas(tag.top).every((area) => arcInside(runs, area) <= TAG_ARC_RUN)) return tag.top;
  const left = Math.min(...tag.lines.map((line) => line.left));
  const right = Math.max(...tag.lines.map((line) => line.left + line.width));
  const height = tag.lines.reduce((sum, line) => sum + line.height, 0);
  const arc = arcBetween(runs, left, right);
  if (!arc) return tag.top;
  const over = arc.top - TAG_ARC_GAP - height;
  const under = arc.bottom + TAG_ARC_GAP;
  const free = (top: number): boolean =>
    top >= 0 &&
    Math.abs(top - tag.top) <= height &&
    !others.some((other) => overlaps(other, { left, top, right, bottom: top + height }));
  if (free(over)) return over;
  if (under + height <= labelFloor(layout) && free(under)) return under;
  return tag.top;
}

/**
 * Whether a label at height `y`, running from `left` to `right`, would stand among the hero's words: over their foot
 * plus ARC_CLEARANCE, and across their x-range. Right of the words a label stands as high as the sky puts it.
 */
export function amongWords(layout: SkyLayout, y: number, left: number, right: number): boolean {
  if (layout.words.length === 0 || y >= layout.over + ARC_CLEARANCE) return false;
  const wordsLeft = Math.min(...layout.words.map((word) => word.left));
  const wordsRight = Math.max(...layout.words.map((word) => word.right));
  return left < wordsRight && wordsLeft < right;
}

/** The lowest y a sky label may reach: no label sits on the hills. */
export function labelFloor(layout: SkyLayout): number {
  return layout.horizonY - SKY_LABEL_FLOOR;
}

/** How much of a tag whose top is at `top` stays above the floor: all of it, its name alone, or none of it. */
export function fitTag(layout: SkyLayout, top: number, hasSub: boolean): 'all' | 'name' | 'none' {
  const floor = labelFloor(layout);
  if (hasSub && top + TAG_NAME_HEIGHT + TAG_SUB_HEIGHT <= floor) return 'all';
  return top + TAG_NAME_HEIGHT <= floor ? 'name' : 'none';
}

const NO_ARTICLE: ReadonlySet<SkyBody> = new Set([
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'earth',
]);

/** A body as a sentence names it: "the Sun", "the North Node", "Venus", "Earth". */
export function theBody(body: SkyBody): string {
  return NO_ARTICLE.has(body) ? HD_BODY_NAMES[body] : `the ${HD_BODY_NAMES[body]}`;
}

export function skyName(label: string, p: Horizontal): string {
  if (p.alt < 25 && p.az < 180) return `${label}, rising`;
  if (p.alt < 25 && p.az > 180) return `${label}, setting`;
  return label;
}

/** A sky tag's second line: the body's nakshatra and its Human Design gate at birth, where the chart has them. */
export function skySubline(envelope: ChartEnvelope, body: SkyBody): string {
  const graha = GRAHA_OF[body];
  const placement = graha ? envelope.jyotish.grahas.find((g) => g.graha === graha) : undefined;
  const activation = envelope.humanDesign.activations.find((a) => a.side === 'personality' && a.body === body);
  const parts: string[] = [];
  if (placement?.nakshatra) parts.push(nakshatraName(placement.nakshatra).toLowerCase());
  if (activation && activation.gate !== null) {
    parts.push(`gate ${activation.gate}${activation.line === null ? '' : `.${activation.line}`}`);
  }
  return parts.join(' · ');
}

/** About how wide one character of a horizon tag runs: its 17px italic name, and its 13px tracked small caps subline. */
export const MARKER_NAME_CHAR = 8.1;
export const TAG_SUB_CHAR = 7.6;
/** How close a horizon tag comes to the sides of the view. */
const TAG_MARGIN = 8;

/** A horizon tag's width as the sky estimates it before it is drawn: its longer line, with a margin. */
export function markerTagWidth(text: string, sub: string): number {
  return Math.max(text.length * MARKER_NAME_CHAR, sub.length * TAG_SUB_CHAR) + 10;
}

/** Where the selected body is marked: a ring where it is, or a mark on the horizon with a tag saying why. */
export function markerFor(
  layout: SkyLayout,
  body: SkyBody,
  placement: Placement | undefined,
  sub: string,
): SkyMarker | null {
  const horizon = layout.horizonY - 6;
  const edge = (x: number): number => clamp(x, 36, layout.width - 36);
  const tagHeight = TAG_NAME_HEIGHT + (sub ? TAG_SUB_HEIGHT : 0);
  // The one label allowed on the hills: on a desktop at the horizon; on a phone, whole, on the far ridge just above
  // the mark, so its two lines stay with the body they name.
  // The tag sits beside the mark, on a phone on the side with more room, and is moved along rather than cut by an edge.
  const onHorizon = (x: number, text: string): SkyMarker => {
    const width = markerTagWidth(text, sub);
    const right = layout.phone ? x > layout.width / 2 : x > layout.width - 260;
    const left = clamp(right ? x - 16 - width : x + 16, TAG_MARGIN, layout.width - TAG_MARGIN - width);
    return {
      at: { x, y: horizon },
      ring: 9,
      below: true,
      thread: { x, y: horizon },
      tag: {
        text,
        sub,
        right,
        top: layout.phone ? horizon - tagHeight - 8 : horizon - 52,
        offset: right ? layout.width - left - width : left,
      },
    };
  };
  if (body === 'earth') {
    return onHorizon(edge(project(layout, { az: layout.facing, alt: 0 }).x), 'Earth, under your feet');
  }
  if (!placement) return null;
  if (bodyInView(layout, body, placement)) {
    const at = project(layout, placement);
    const ring = ringFor(layout, body);
    return { at, ring, below: false, thread: { x: at.x, y: at.y + ring }, tag: null };
  }
  const where = placement.alt >= 0.5 ? 'out of view' : 'below the hills';
  return onHorizon(edge(project(layout, { az: placement.az, alt: 0 }).x), `${theBody(body)}, ${where}`);
}

export function starColor(colorIndex: number): string {
  if (colorIndex < 0) return '#cfdcff';
  if (colorIndex < 0.4) return '#f4f1ff';
  if (colorIndex < 0.9) return '#fff4dc';
  if (colorIndex < 1.4) return '#ffe2b4';
  return '#ffc89c';
}

/** The sky's four painted ridges, far (0) to near (3), as the approved mockup draws them. */
export function ridgeFor(layout: SkyLayout, depth: number): string {
  return ridgePath(depth * 1.7 + 0.4, layout.horizonY - 34 + depth * 20, 26 - depth * 4, layout.width, layout.height);
}

/** One painted ridge: three waves summed, closed down to the bottom of the view. */
export function ridgePath(seed: number, base: number, amplitude: number, width: number, height: number): string {
  let d = `M0 ${base}`;
  for (let x = 0; x <= width + 20; x += 20) {
    const wave =
      0.55 * Math.sin(x / 210 + seed) + 0.3 * Math.sin(x / 83 + seed * 2.3) + 0.15 * Math.sin(x / 37 + seed * 5.1);
    d += ` L${x} ${(base - amplitude * wave).toFixed(1)}`;
  }
  return `${d} V${height} H0Z`;
}

/** The path is marked only where it stands at least this high, clear of the haze on the hills. */
const SCALE_MIN_ALT = 1;
const SOLAR_TERM_SPAN = 15;
/**
 * The three scales the home page's drawArc marks along the path: its first longitude, how many marks, and how far
 * each mark runs from the path, in pixels up the sky (negative: down it).
 */
const SCALES: readonly {
  scale: ArcTick['scale'];
  first: (ayanamsa: number) => number;
  step: number;
  count: number;
  from: number;
  to: number;
}[] = [
  { scale: 'nakshatra', first: (ayanamsa) => ayanamsa, step: NAKSHATRA_SPAN, count: 27, from: 4, to: 13 },
  { scale: 'gate', first: () => GATE_START, step: GATE_SPAN, count: 64, from: -2.5, to: 2.5 },
  { scale: 'term', first: () => 0, step: SOLAR_TERM_SPAN, count: 24, from: -4, to: -11 },
];

/** The unit normal to the path as drawn at a longitude, turned up the sky, as the home page's normalAt turns it. */
export function pathNormal(layout: SkyLayout, pathAt: (lon: number) => Horizontal, lon: number): Point {
  const a = project(layout, pathAt(lon - 0.3));
  const b = project(layout, pathAt(lon + 0.3));
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const n = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
  return n.y > 0 ? { x: -n.x, y: -n.y } : n;
}

const insideAny = (p: Point, areas: readonly Area[]): boolean =>
  areas.some((area) => p.x >= area.left && p.x <= area.right && p.y >= area.top && p.y <= area.bottom);

/** A star's disc, from its magnitude, as the sky draws it. */
export function starRadius(mag: number): number {
  return Math.max(0.55, 2.5 - 0.42 * mag);
}

/** Whether a disc at `at` of radius `r` reaches into any of `areas`: a hole the sky parts around would clip it. */
export function discClipped(at: Point, r: number, areas: readonly Area[]): boolean {
  return areas.some(
    (area) => at.x + r > area.left && at.x - r < area.right && at.y + r > area.top && at.y - r < area.bottom,
  );
}

/**
 * The path's three tick scales: the 27 nakshatras from the chart's ayanamsa, outward; the 64 gates across it from
 * gate 17's edge; the 24 solar terms from 0°, inward. Each tick runs along the path's normal where the path is up
 * and in view, and is left out where the path is parted around words (`parted`, the holes the arc parts around), so
 * no tick stands alone in a gap.
 */
export function arcTicks(
  layout: SkyLayout,
  pathAt: (lon: number) => Horizontal,
  ayanamsa: number,
  parted: readonly Area[] = [],
): ArcTick[] {
  return SCALES.flatMap(({ scale, first, step, count, from, to }) =>
    Array.from({ length: count }, (_, k) => first(ayanamsa) + k * step).flatMap((lon): ArcTick[] => {
      const h = pathAt(lon);
      const p = project(layout, h);
      if (h.alt < SCALE_MIN_ALT || !inView(layout, p) || insideAny(p, parted)) return [];
      const n = pathNormal(layout, pathAt, lon);
      return [{ scale, lon, x1: p.x + n.x * from, y1: p.y + n.y * from, x2: p.x + n.x * to, y2: p.y + n.y * to }];
    }),
  );
}

/**
 * One span along the path, `offset` pixels up the sky from it (negative: down), from `start` for `width` degrees:
 * an SVG path, broken where the path is under 1°, where the path is parted around words, where the span itself
 * lies in one of the bands beside the hero's words (`level`), within a body's keep-clear radius, or where it jumps
 * across the view.
 */
function spanPath(
  layout: SkyLayout,
  pathAt: (lon: number) => Horizontal,
  start: number,
  width: number,
  offset: number,
  clear: readonly KeepClear[],
  parted: readonly Area[],
  level: readonly Area[],
): string {
  let d = '';
  let previous: Point | null = null;
  for (let lon = start; lon <= start + width + 0.001; lon += 0.25) {
    const h = pathAt(lon);
    const p = project(layout, h);
    const n = pathNormal(layout, pathAt, lon);
    const at = { x: p.x + n.x * offset, y: p.y + n.y * offset };
    const blocked =
      h.alt < SCALE_MIN_ALT ||
      insideAny(p, parted) ||
      insideAny(at, level) ||
      clear.some((k) => Math.hypot(at.x - k.x, at.y - k.y) < k.r);
    if (blocked) {
      previous = null;
      continue;
    }
    const joined = previous !== null && Math.abs(at.x - previous.x) < layout.width / 2;
    d += `${joined ? 'L' : 'M'}${at.x.toFixed(1)} ${at.y.toFixed(1)}`;
    previous = at;
  }
  return d;
}

/**
 * Where a body sits at tropical longitude `lon`, its mansion lights on the outer scale and its gate on the path;
 * the Sun's solar term lights on the inner scale too. Earth is under the visitor's feet, not on the path, and
 * lights nothing. The spans part around the bodies in `clear` and break where the path is parted around words.
 * The mansion's and the term's spans, which run off the path, also keep out of the band level with each line of the
 * hero's words, within PART_CLEARANCE of its height, from the line itself to SPAN_LEVEL_REACH past its end: there
 * they would run along the line toward a body and read as a leader line drawn from the words. The gate's span lies
 * on the path, a thicker stretch of the arc, so it parts as the arc does.
 */
export function arcSpans(
  layout: SkyLayout,
  pathAt: (lon: number) => Horizontal,
  body: SkyBody,
  lon: number,
  ayanamsa: number,
  clear: readonly KeepClear[],
  parted: readonly Area[] = [],
): ArcSpan[] {
  if (body === 'earth') return [];
  const level = wordLines(layout.words).map((line) => ({
    left: Number.NEGATIVE_INFINITY,
    top: line.top - PART_CLEARANCE,
    right: line.right + SPAN_LEVEL_REACH,
    bottom: line.bottom + PART_CLEARANCE,
  }));
  const span = (scale: ArcSpan['scale'], start: number, width: number, offset: number): ArcSpan => ({
    scale,
    start,
    d: spanPath(layout, pathAt, start, width, offset, clear, parted, scale === 'gate' ? [] : level),
  });
  const mansion = ayanamsa + Math.floor(rev(lon - ayanamsa) / NAKSHATRA_SPAN) * NAKSHATRA_SPAN;
  const gate = GATE_START + Math.floor(rev(lon - GATE_START) / GATE_SPAN) * GATE_SPAN;
  const spans = [span('mansion', mansion, NAKSHATRA_SPAN, 13), span('gate', gate, GATE_SPAN, 0)];
  if (body !== 'sun') return spans;
  const term = Math.floor(rev(lon) / SOLAR_TERM_SPAN) * SOLAR_TERM_SPAN;
  return [...spans, span('term', term, SOLAR_TERM_SPAN, -11)];
}

const DEGREES_PER_RADIAN = 180 / Math.PI;
const hundredths = (v: number): number => Math.round(v * 100) / 100;

/**
 * The screen angle, in radians, from the Moon toward the Sun as the view draws them. It equals
 * Math.atan2(sun.y - moon.y, sun.x - moon.x) for their projected points, except that it goes the short way round
 * in azimuth when the view's edge falls between them. The placements hold the Sun whenever they hold the Moon.
 */
export function towardSun(layout: SkyLayout, moon: Horizontal, sun: Horizontal): number {
  return Math.atan2(
    altitudeY(layout, sun.alt) - altitudeY(layout, moon.alt),
    wrapDegrees(sun.az - moon.az) * layout.scale,
  );
}

/**
 * The unlit part of the Moon's disc, for a lit fraction from 0 (new) to 1 (full), with the lit limb turned toward
 * `sunward` (screen radians, from towardSun), as the home page's drawMoon turns it. The points come already turned
 * and the terminator's ellipse is tilted by the same angle, so the path needs no transform.
 */
export function moonPhasePath(center: Point, r: number, lit: number, sunward: number): string {
  const k = 1 - 2 * lit;
  const dx = r * Math.sin(sunward);
  const dy = r * Math.cos(sunward);
  const cusp = `${hundredths(center.x + dx)} ${hundredths(center.y - dy)}`;
  const otherCusp = `${hundredths(center.x - dx)} ${hundredths(center.y + dy)}`;
  const tilt = hundredths(sunward * DEGREES_PER_RADIAN);
  const terminator = `A${hundredths(Math.abs(k) * r)} ${r} ${tilt} 0 ${k > 0 ? 0 : 1} ${cusp}`;
  return `M${cusp} A${r} ${r} 0 0 0 ${otherCusp} ${terminator}Z`;
}
