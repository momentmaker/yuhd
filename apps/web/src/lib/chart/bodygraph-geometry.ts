import type { SkyBody } from './links.ts';
import type { Center } from './names.ts';
import type { Point } from './sky-view.ts';

export type CenterShape = 'up' | 'down' | 'square' | 'diamond' | 'heart' | 'right' | 'left';

/** The nine centers in a 520 × 560 box, placed as the approved mockup places them. */
export const CENTERS: Readonly<Record<Center, { x: number; y: number; r: number; shape: CenterShape }>> = {
  head: { x: 260, y: 48, r: 30, shape: 'up' },
  ajna: { x: 260, y: 124, r: 30, shape: 'down' },
  throat: { x: 260, y: 210, r: 28, shape: 'square' },
  g: { x: 260, y: 302, r: 36, shape: 'diamond' },
  heart: { x: 334, y: 334, r: 18, shape: 'heart' },
  spleen: { x: 140, y: 404, r: 32, shape: 'right' },
  sacral: { x: 260, y: 414, r: 28, shape: 'square' },
  'solar-plexus': { x: 380, y: 404, r: 32, shape: 'left' },
  root: { x: 260, y: 508, r: 28, shape: 'square' },
};
export const CENTER_ORDER: readonly Center[] = [
  'head',
  'ajna',
  'throat',
  'g',
  'heart',
  'spleen',
  'sacral',
  'solar-plexus',
  'root',
];
export const CENTER_GATES: Readonly<Record<Center, readonly number[]>> = {
  head: [64, 61, 63],
  ajna: [47, 24, 4, 17, 43, 11],
  throat: [62, 23, 56, 16, 20, 35, 12, 45, 31, 8, 33],
  g: [1, 7, 13, 10, 25, 15, 2, 46],
  heart: [21, 51, 26, 40],
  spleen: [48, 57, 44, 50, 32, 28, 18],
  sacral: [5, 14, 29, 34, 27, 59, 42, 3, 9],
  'solar-plexus': [36, 22, 37, 6, 49, 55, 30],
  root: [53, 60, 52, 54, 38, 58, 19, 39, 41],
};

/**
 * Each gate where conventional bodygraphs draw it on its center's edge: the head's 64, 61, 63 along its base; the
 * Ajna's 47, 24, 4 on top and 17, 43, 11 below; the throat's 62, 23, 56 on top, 16 and 20 on the left, 35, 12, 45 on
 * the right and 31, 8, 33 below; the G's 1 at the top with 7 and 13, 10 and 25 at the sides, 15, 2 and 46 below; the
 * sacral's 5, 14, 29 on top, 34 and 27 on the left, 59 on the right, 42, 3, 9 below; the root's 53, 60, 52 on top,
 * 54, 38, 58 on the left and 19, 39, 41 on the right; the spleen and the solar plexus facing each other.
 */
const ANCHORS: Readonly<Record<number, Point>> = {
  64: { x: 244, y: 66 },
  61: { x: 260, y: 66 },
  63: { x: 276, y: 66 },
  47: { x: 244, y: 106 },
  24: { x: 260, y: 106 },
  4: { x: 276, y: 106 },
  17: { x: 247, y: 128 },
  43: { x: 260, y: 148 },
  11: { x: 273, y: 128 },
  62: { x: 246, y: 186 },
  23: { x: 260, y: 186 },
  56: { x: 274, y: 186 },
  16: { x: 236, y: 200 },
  20: { x: 236, y: 224 },
  35: { x: 284, y: 194 },
  12: { x: 284, y: 210 },
  45: { x: 284, y: 226 },
  31: { x: 246, y: 234 },
  8: { x: 260, y: 234 },
  33: { x: 274, y: 234 },
  1: { x: 260, y: 271 },
  7: { x: 245, y: 286 },
  13: { x: 275, y: 286 },
  10: { x: 229, y: 302 },
  25: { x: 291, y: 302 },
  15: { x: 245, y: 318 },
  2: { x: 260, y: 333 },
  46: { x: 275, y: 318 },
  21: { x: 336, y: 322 },
  51: { x: 329, y: 328 },
  26: { x: 322, y: 341 },
  40: { x: 346, y: 343 },
  48: { x: 125, y: 380 },
  57: { x: 138, y: 388 },
  44: { x: 149, y: 394 },
  50: { x: 162, y: 401 },
  32: { x: 149, y: 414 },
  28: { x: 138, y: 420 },
  18: { x: 125, y: 428 },
  5: { x: 246, y: 390 },
  14: { x: 260, y: 390 },
  29: { x: 274, y: 390 },
  34: { x: 236, y: 398 },
  27: { x: 236, y: 428 },
  59: { x: 284, y: 422 },
  42: { x: 246, y: 438 },
  3: { x: 260, y: 438 },
  9: { x: 274, y: 438 },
  36: { x: 395, y: 380 },
  22: { x: 382, y: 388 },
  37: { x: 371, y: 394 },
  6: { x: 357, y: 402 },
  49: { x: 371, y: 414 },
  55: { x: 382, y: 420 },
  30: { x: 395, y: 428 },
  53: { x: 246, y: 484 },
  60: { x: 260, y: 484 },
  52: { x: 274, y: 484 },
  54: { x: 236, y: 494 },
  38: { x: 236, y: 508 },
  58: { x: 236, y: 522 },
  19: { x: 284, y: 494 },
  39: { x: 284, y: 508 },
  41: { x: 284, y: 522 },
};

export const CHANNELS: readonly (readonly [number, number])[] = [
  [1, 8],
  [2, 14],
  [3, 60],
  [4, 63],
  [5, 15],
  [6, 59],
  [7, 31],
  [9, 52],
  [10, 20],
  [10, 34],
  [10, 57],
  [11, 56],
  [12, 22],
  [13, 33],
  [16, 48],
  [17, 62],
  [18, 58],
  [19, 49],
  [20, 34],
  [20, 57],
  [21, 45],
  [23, 43],
  [24, 61],
  [25, 51],
  [26, 44],
  [27, 50],
  [28, 38],
  [29, 46],
  [30, 41],
  [32, 54],
  [34, 57],
  [35, 36],
  [37, 40],
  [39, 55],
  [42, 53],
  [47, 64],
];

/** 20–34 runs past the G center's left point, as bodygraphs draw it, instead of under it. */
const BENDS: Readonly<Record<string, Point>> = { '20-34': { x: 196, y: 311 } };

export const COLUMN_ORDER: readonly SkyBody[] = [
  'sun',
  'earth',
  'north-node',
  'south-node',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
];

const key = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
const middle = (p: Point, q: Point): Point => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

export function gateAnchor(gate: number): Point {
  const anchor = ANCHORS[gate];
  if (!anchor) throw new Error(`No gate ${gate} in the bodygraph`);
  return anchor;
}

export function centerOf(gate: number): Center {
  const center = CENTER_ORDER.find((c) => CENTER_GATES[c].includes(gate));
  if (!center) throw new Error(`No center holds gate ${gate}`);
  return center;
}

/** A center's outline, corner by corner: every center is a convex triangle, square or diamond. */
export function centerPoints(center: Center): Point[] {
  const { x, y, r, shape } = CENTERS[center];
  switch (shape) {
    case 'up':
      return [
        { x, y: y - r },
        { x: x + r, y: y + r * 0.75 },
        { x: x - r, y: y + r * 0.75 },
      ];
    case 'down':
      return [
        { x: x - r, y: y - r * 0.75 },
        { x: x + r, y: y - r * 0.75 },
        { x, y: y + r },
      ];
    case 'square':
      return [
        { x: x - r, y: y - r },
        { x: x + r, y: y - r },
        { x: x + r, y: y + r },
        { x: x - r, y: y + r },
      ];
    case 'diamond':
      return [
        { x, y: y - r },
        { x: x + r, y },
        { x, y: y + r },
        { x: x - r, y },
      ];
    case 'heart':
      return [
        { x: x - r, y: y + r * 0.7 },
        { x: x + r, y: y + r * 0.7 },
        { x: x + r * 0.2, y: y - r },
      ];
    case 'right':
      return [
        { x: x - r * 0.75, y: y - r },
        { x: x + r, y },
        { x: x - r * 0.75, y: y + r },
      ];
    case 'left':
      return [
        { x: x + r * 0.75, y: y - r },
        { x: x - r, y },
        { x: x + r * 0.75, y: y + r },
      ];
  }
}

export function centerPath(center: Center): string {
  return `${centerPoints(center)
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`)
    .join(' ')}Z`;
}

export function channelPath(a: number, b: number): string {
  const p = gateAnchor(a);
  const q = gateAnchor(b);
  const bend = BENDS[key(a, b)];
  return bend ? `M${p.x} ${p.y} Q${bend.x} ${bend.y} ${q.x} ${q.y}` : `M${p.x} ${p.y} L${q.x} ${q.y}`;
}

/** The two halves of a channel, each from its gate to the channel's middle: an activated gate lights its own half. */
export function channelHalves(a: number, b: number): [string, string] {
  const p = gateAnchor(a);
  const q = gateAnchor(b);
  const bend = BENDS[key(a, b)];
  if (!bend) {
    const m = middle(p, q);
    return [`M${p.x} ${p.y} L${m.x} ${m.y}`, `M${q.x} ${q.y} L${m.x} ${m.y}`];
  }
  const near = middle(p, bend);
  const far = middle(bend, q);
  const m = middle(near, far);
  return [`M${p.x} ${p.y} Q${near.x} ${near.y} ${m.x} ${m.y}`, `M${q.x} ${q.y} Q${far.x} ${far.y} ${m.x} ${m.y}`];
}

type Box = { left: number; top: number; right: number; bottom: number };
type TextAnchor = 'start' | 'middle' | 'end';
export type LitPlace = { x: number; y: number; anchor: 'start' | 'end' };

/** The gate numerals' and the phone's lit numbers' sizes, as Bodygraph.svelte sets them. */
const NUMERAL_SIZE = 10.5;
const LIT_SIZE = 17;
/** Ysabeau's tabular figures and its point, and how far a line of its text reaches above and below the baseline. */
const FIGURE_EM = 0.52;
const POINT_EM = 0.26;
const ASCENT_EM = 1.06;
const DESCENT_EM = 0.3;
/** Half the numerals' 4px Darkness Halo. */
const HALO = 2;
/** The lit dot's radius, rounded up. */
const DOT = 5;
/** The air kept either side of a lit number, so two side by side read as two. */
const LIT_AIR = 4;
/** The part of the 520 × 560 drawing a phone shows: its viewBox. */
const PHONE_VIEW: Box = { left: 96, top: 8, right: 424, bottom: 556 };
const LIT_GAP = 10;
const ROW = 24;
const MAX_SLIDE = 60;
/** What writing a lit number on the side toward its own center costs, against sliding it out the same distance. */
const TOWARD_CENTER = 30;

/** The box a browser gives a line of figures: its advance across, its line's reach above and below the baseline. */
function textBox(text: string, at: Point, size: number, anchor: TextAnchor): Box {
  const width = [...text].reduce((sum, c) => sum + (c === '.' ? POINT_EM : FIGURE_EM), 0) * size;
  const left = anchor === 'start' ? at.x : anchor === 'end' ? at.x - width : at.x - width / 2;
  return { left, top: at.y - ASCENT_EM * size, right: left + width, bottom: at.y + DESCENT_EM * size };
}

/** Where a gate's numeral stands: out from its center past the gate, on its baseline. */
export function numeralAt(gate: number): Point {
  const anchor = gateAnchor(gate);
  const center = CENTERS[centerOf(gate)];
  return { x: center.x + (anchor.x - center.x) * 1.32, y: center.y + (anchor.y - center.y) * 1.32 + 3.5 };
}

const grow = (box: Box, by: number): Box => ({
  left: box.left - by,
  top: box.top - by,
  right: box.right + by,
  bottom: box.bottom + by,
});
const widen = (box: Box, by: number): Box => ({ ...box, left: box.left - by, right: box.right + by });
const apart = (a: Box, b: Box): boolean =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const within = (box: Box, outer: Box): boolean =>
  box.left >= outer.left && box.right <= outer.right && box.top >= outer.top && box.bottom <= outer.bottom;
const cross = (p: Point, q: Point, c: Point): number => (q.x - p.x) * (c.y - p.y) - (q.y - p.y) * (c.x - p.x);

const square = (at: Point, half: number): Box => ({
  left: at.x - half,
  top: at.y - half,
  right: at.x + half,
  bottom: at.y + half,
});

/** Whether a box overlaps a convex outline: neither a side of the box nor an edge of the outline keeps them apart. */
function meets(box: Box, outline: readonly Point[]): boolean {
  const xs = outline.map((p) => p.x);
  const ys = outline.map((p) => p.y);
  const bounds = { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
  if (apart(box, bounds)) return false;
  const corners = [
    { x: box.left, y: box.top },
    { x: box.right, y: box.top },
    { x: box.right, y: box.bottom },
    { x: box.left, y: box.bottom },
  ];
  const edges = outline.map((p, i) => [p, outline[(i + 1) % outline.length] ?? p] as const);
  const turn = Math.sign(edges.reduce((area, [p, q]) => area + p.x * q.y - q.x * p.y, 0));
  return edges.every(([p, q]) => corners.some((c) => cross(p, q, c) * turn > 0));
}

/** Every place a lit number may go, cheapest first: out beside its dot, slid further out, a row down or up, then the side toward its center. */
const OFFSETS = [false, true]
  .flatMap((toward) =>
    [0, ROW, -ROW].flatMap((dy) =>
      Array.from({ length: MAX_SLIDE + 1 }, (_, slide) => ({
        toward,
        dy,
        slide,
        cost: slide + Math.abs(dy) + (toward ? TOWARD_CENTER : 0),
      })),
    ),
  )
  .sort((a, b) => a.cost - b.cost);

/**
 * Where a phone writes each lit gate's number, in order: beside its dot on the side away from its center, as the
 * approved comp does, or the nearest place that touches no center, no gate numeral, no lit dot and no number placed
 * before it, inside the phone's view. A number with nowhere clear to go keeps the comp's place.
 */
export function litPlaces(marks: readonly { gate: number; text: string }[], numerals: readonly number[]): LitPlace[] {
  const outlines = CENTER_ORDER.map(centerPoints);
  const taken: Box[] = [
    ...numerals.map((gate) => grow(textBox(String(gate), numeralAt(gate), NUMERAL_SIZE, 'middle'), HALO)),
    ...marks.map(({ gate }) => square(gateAnchor(gate), DOT)),
  ];
  const clear = (box: Box): boolean =>
    within(box, PHONE_VIEW) && taken.every((t) => apart(box, t)) && outlines.every((o) => !meets(box, o));
  return marks.map(({ gate, text }) => {
    const at = gateAnchor(gate);
    const out = at.x < CENTERS[centerOf(gate)].x ? -1 : 1;
    const placeAt = ({ toward, dy, slide }: { toward: boolean; dy: number; slide: number }): LitPlace => {
      const side = toward ? -out : out;
      return { x: at.x + side * (LIT_GAP + slide), y: at.y + 5 + dy, anchor: side > 0 ? 'start' : 'end' };
    };
    const boxOf = (place: LitPlace): Box => widen(textBox(text, place, LIT_SIZE, place.anchor), LIT_AIR);
    const place = OFFSETS.map(placeAt).find((p) => clear(boxOf(p))) ?? placeAt({ toward: false, dy: 0, slide: 0 });
    taken.push(boxOf(place));
    return place;
  });
}
