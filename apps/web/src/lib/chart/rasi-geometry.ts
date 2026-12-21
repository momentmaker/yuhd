import type { ChartEnvelope } from '@yuhd/engine';
import type { Graha, Sign } from './names.ts';
import type { Point } from './sky-view.ts';

type GrahaPlacement = ChartEnvelope['jyotish']['grahas'][number];
type Edge = readonly [number, number, number, number];
export type Varga = 'd1' | 'd9' | 'd10';
export type ChartStyle = 'south' | 'north';
export type PlacedGraha = {
  graha: Graha;
  sign: Sign;
  retrograde: boolean;
  x: number;
  y: number;
  short: boolean;
  compact: boolean;
};

export const VARGAS: readonly Varga[] = ['d1', 'd9', 'd10'];
export const SIGNS: readonly Sign[] = [
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces',
];
export const VARGA_TITLES: Readonly<Record<Varga, string>> = {
  d1: 'rasi · d1',
  d9: 'navamsa · d9',
  d10: 'dasamsa · d10',
};
/** Each graha's star: its color, and a radius for its relative brightness. */
export const GRAHA_LOOK: Readonly<Record<Graha, { color: string; size: number }>> = {
  sun: { color: '#fff1cf', size: 4.2 },
  moon: { color: '#fbf6e8', size: 4 },
  mars: { color: '#ffb08a', size: 2.8 },
  mercury: { color: '#e8e2d6', size: 2.2 },
  jupiter: { color: '#fff4dc', size: 3.2 },
  venus: { color: '#fffaf0', size: 3.4 },
  saturn: { color: '#f3e2b0', size: 2.4 },
  rahu: { color: '#b9b2c8', size: 2 },
  ketu: { color: '#b9b2c8', size: 2 },
};

/** South Indian: fixed sign cells (column, row) around a 4 × 4 square, Pisces at the top left. */
const SOUTH: Readonly<Record<Sign, readonly [number, number]>> = {
  pisces: [0, 0],
  aries: [1, 0],
  taurus: [2, 0],
  gemini: [3, 0],
  cancer: [3, 1],
  leo: [3, 2],
  virgo: [3, 3],
  libra: [2, 3],
  scorpio: [1, 3],
  sagittarius: [0, 3],
  capricorn: [0, 2],
  aquarius: [0, 1],
};
/** North Indian: house 1 at the top diamond, counting counterclockwise; where each house number sits. */
const NORTH_NUMBERS: readonly Point[] = [
  { x: 240, y: 196 },
  { x: 120, y: 92 },
  { x: 92, y: 120 },
  { x: 196, y: 240 },
  { x: 92, y: 360 },
  { x: 120, y: 388 },
  { x: 240, y: 284 },
  { x: 360, y: 388 },
  { x: 388, y: 360 },
  { x: 284, y: 240 },
  { x: 388, y: 120 },
  { x: 360, y: 92 },
];
/** The twelve North Indian houses as polygons, in house order, matching the grid lines. */
export const NORTH_HOUSES: readonly (readonly (readonly [number, number])[])[] = [
  [
    [240, 0],
    [360, 120],
    [240, 240],
    [120, 120],
  ],
  [
    [0, 0],
    [240, 0],
    [120, 120],
  ],
  [
    [0, 0],
    [120, 120],
    [0, 240],
  ],
  [
    [0, 240],
    [120, 120],
    [240, 240],
    [120, 360],
  ],
  [
    [0, 240],
    [120, 360],
    [0, 480],
  ],
  [
    [0, 480],
    [120, 360],
    [240, 480],
  ],
  [
    [240, 480],
    [120, 360],
    [240, 240],
    [360, 360],
  ],
  [
    [240, 480],
    [360, 360],
    [480, 480],
  ],
  [
    [480, 480],
    [360, 360],
    [480, 240],
  ],
  [
    [480, 240],
    [360, 360],
    [240, 240],
    [360, 120],
  ],
  [
    [480, 240],
    [360, 120],
    [480, 0],
  ],
  [
    [480, 0],
    [360, 120],
    [240, 0],
  ],
];
/** The outer border each sign's 30° runs along, for the nakshatra ring. */
const EDGES: Readonly<Record<Sign, readonly Edge[]>> = {
  pisces: [
    [0, 120, 0, 0],
    [0, 0, 120, 0],
  ],
  aries: [[120, 0, 240, 0]],
  taurus: [[240, 0, 360, 0]],
  gemini: [
    [360, 0, 480, 0],
    [480, 0, 480, 120],
  ],
  cancer: [[480, 120, 480, 240]],
  leo: [[480, 240, 480, 360]],
  virgo: [
    [480, 360, 480, 480],
    [480, 480, 360, 480],
  ],
  libra: [[360, 480, 240, 480]],
  scorpio: [[240, 480, 120, 480]],
  sagittarius: [
    [120, 480, 0, 480],
    [0, 480, 0, 360],
  ],
  capricorn: [[0, 360, 0, 240]],
  aquarius: [[0, 240, 0, 120]],
};
const NAKSHATRA = 360 / 27;

export function vargaSign(g: GrahaPlacement, varga: Varga): Sign | null {
  return varga === 'd1' ? g.sign : g[varga];
}

export function lagnaSign(envelope: ChartEnvelope, varga: Varga): Sign | null {
  const lagna = envelope.jyotish.lagna;
  if (!lagna) return null;
  return varga === 'd1' ? lagna.sign : lagna[varga];
}

export function southCell(sign: Sign): Point {
  const [column, row] = SOUTH[sign];
  return { x: column * 120, y: row * 120 };
}

function houseFrom(lagna: Sign, sign: Sign): number {
  return (SIGNS.indexOf(sign) - SIGNS.indexOf(lagna) + 12) % 12;
}

export function northHouses(lagna: Sign | null): { sign: Sign; number: number; label: Point }[] {
  if (!lagna) return [];
  const first = SIGNS.indexOf(lagna);
  return NORTH_NUMBERS.map((label, house) => {
    const sign = SIGNS[(first + house) % 12];
    if (!sign) throw new Error(`No sign for house ${house + 1}`);
    return { sign, number: ((first + house) % 12) + 1, label };
  });
}

type NorthLayout = {
  kind: 'diamond' | 'top' | 'bottom' | 'side';
  /** Where a single column starts; for the top and bottom triangles, the center the rows gather on. */
  x: number;
  y: number;
  /** Where a crowded single column starts, when that differs. */
  compactX?: number;
  /** The two columns a crowded diamond uses. */
  columns?: readonly [number, number];
};
/** Where each house stacks its grahas, in house order; every stack stays inside its polygon and clear of the number. */
const NORTH_LAYOUT: readonly NorthLayout[] = [
  { kind: 'diamond', x: 210, y: 125, columns: [178, 226] },
  { kind: 'top', x: 120, y: 0 },
  { kind: 'side', x: 11, y: 120 },
  { kind: 'diamond', x: 90, y: 240, columns: [50, 100] },
  { kind: 'side', x: 11, y: 360 },
  { kind: 'bottom', x: 120, y: 0 },
  { kind: 'diamond', x: 210, y: 365, columns: [178, 226] },
  { kind: 'bottom', x: 360, y: 0 },
  { kind: 'side', x: 428, compactX: 437, y: 360 },
  { kind: 'diamond', x: 304, y: 240, columns: [306, 354] },
  { kind: 'side', x: 428, compactX: 437, y: 120 },
  { kind: 'top', x: 360, y: 0 },
];

function stepOf(phone: boolean, compact: boolean): number {
  if (compact) return phone ? 17 : 16;
  return phone ? 22 : 18;
}

/** The triangles at the top and bottom are wide at their base and narrow toward the tip, so rows run from the base. */
function placeInTriangle(layout: NorthLayout, count: number, phone: boolean, compact: boolean): Point[] {
  const capacity = compact ? (phone ? [3, 3, 2] : [4, 3, 2]) : [3, 2];
  const pitch = phone ? (compact ? 48 : 58) : compact ? 42 : 50;
  const step = stepOf(phone, compact);
  const points: Point[] = [];
  for (let row = 0, left = count; left > 0; row += 1) {
    const inRow = Math.min(left, capacity[Math.min(row, capacity.length - 1)] ?? 1);
    const y = layout.kind === 'top' ? 24 + row * step : 468 - row * step;
    for (let k = 0; k < inRow; k += 1) points.push({ x: layout.x - 18 - ((inRow - 1) * pitch) / 2 + k * pitch, y });
    left -= inRow;
  }
  return points;
}

function placeInHouse(layout: NorthLayout, count: number, phone: boolean, compact: boolean): Point[] {
  if (layout.kind === 'top' || layout.kind === 'bottom') return placeInTriangle(layout, count, phone, compact);
  const step = stepOf(phone, compact);
  const columns = compact && layout.columns ? layout.columns : [compact ? (layout.compactX ?? layout.x) : layout.x];
  const rows = Math.ceil(count / columns.length);
  const top = layout.y + 4 - ((rows - 1) * step) / 2;
  return Array.from({ length: count }, (_, i) => ({
    x: columns[Math.floor(i / rows)] ?? layout.x,
    y: top + (i % rows) * step,
  }));
}

function placeInCell(sign: Sign, count: number, phone: boolean, compact: boolean): Point[] {
  const cell = southCell(sign);
  const step = stepOf(phone, compact);
  const rows = compact ? Math.ceil(count / 2) : count;
  return Array.from({ length: count }, (_, i) => ({
    x: cell.x + (Math.floor(i / rows) === 0 ? 14 : 64),
    y: cell.y + 38 + (i % rows) * step,
  }));
}

export function placeGrahas(
  grahas: readonly GrahaPlacement[],
  varga: Varga,
  style: ChartStyle,
  lagna: Sign | null,
  phone: boolean,
): PlacedGraha[] {
  const bySign = new Map<Sign, GrahaPlacement[]>();
  for (const g of grahas) {
    const sign = vargaSign(g, varga);
    if (sign) bySign.set(sign, [...(bySign.get(sign) ?? []), g]);
  }
  const north = style === 'north' && lagna !== null;
  const fits = north ? (phone ? 4 : 5) : phone ? 3 : 4;
  const placed: PlacedGraha[] = [];
  for (const [sign, list] of bySign) {
    const compact = list.length > fits;
    let spots: Point[];
    if (north && lagna) {
      const layout = NORTH_LAYOUT[houseFrom(lagna, sign)];
      if (!layout) throw new Error(`No North Indian house for ${sign}`);
      spots = placeInHouse(layout, list.length, phone, compact);
    } else {
      spots = placeInCell(sign, list.length, phone, compact);
    }
    list.forEach((g, i) => {
      const spot = spots[i];
      if (!spot) throw new Error(`No spot for ${g.graha}`);
      placed.push({
        graha: g.graha,
        sign,
        retrograde: g.retrograde === true,
        x: spot.x,
        y: spot.y,
        short: north || compact,
        compact,
      });
    });
  }
  return placed;
}

/** A point on the South Indian border at a sidereal longitude, with the outward direction there. */
export function ringPoint(lon: number): Point & { nx: number; ny: number } {
  const l = ((lon % 360) + 360) % 360;
  const sign = SIGNS[Math.floor(l / 30) % 12];
  if (!sign) throw new Error(`No sign at ${lon}`);
  const edges = EDGES[sign];
  const f = (l % 30) / 30;
  const k = Math.min(edges.length - 1, Math.floor(f * edges.length));
  const edge = edges[k];
  if (!edge) throw new Error(`No border edge for ${sign}`);
  const local = f * edges.length - k;
  const [x1, y1, x2, y2] = edge;
  return {
    x: x1 + (x2 - x1) * local,
    y: y1 + (y2 - y1) * local,
    nx: y1 === y2 ? 0 : x1 === 0 ? -1 : 1,
    ny: y1 === y2 ? (y1 === 0 ? -1 : 1) : 0,
  };
}

export function nakshatraTicks(): { x1: number; y1: number; x2: number; y2: number }[] {
  return Array.from({ length: 27 }, (_, i) => {
    const p = ringPoint(i * NAKSHATRA);
    return { x1: p.x, y1: p.y, x2: p.x - p.nx * 6, y2: p.y - p.ny * 6 };
  });
}

/** The stretch of the border inside the nakshatra that holds this sidereal longitude. */
export function nakshatraTrace(lon: number): string {
  const start = Math.floor((((lon % 360) + 360) % 360) / NAKSHATRA) * NAKSHATRA;
  let d = '';
  for (let s = 0; s <= 24; s += 1) {
    const p = ringPoint(Math.min(359.99, start + (s / 24) * NAKSHATRA));
    d += `${s === 0 ? 'M' : 'L'}${(p.x - p.nx * 3).toFixed(1)} ${(p.y - p.ny * 3).toFixed(1)}`;
  }
  return d;
}
