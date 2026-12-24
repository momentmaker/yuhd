import type { EclipticPositions } from '../chart/birth-sky.ts';
import type { SkyBody } from '../chart/links.ts';
import { HD_BODY_NAMES } from '../chart/names.ts';

/** The sky's height on the index, as its stylesheet sets it: the drawing's units are the screen's pixels. */
export const SKY_HEIGHT = 72;
export const PHONE_SKY_HEIGHT = 64;
/** The comps' nine bodies: the planets to Saturn and the nodes; the Sun is drawn on its own, lit. */
const BODIES: readonly SkyBody[] = [
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'north-node',
  'south-node',
];
const SIGNS = [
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

type Box = { width: number; phone: boolean };
type Label = { x: number; y: number; anchor: 'start' | 'middle' | 'end'; text: string };

/** Where a label's letters lie, its baseline at y, in the sky's italic: about half an em a letter. */
export type LabelBox = { left: number; right: number; top: number; bottom: number };
export function labelBox(label: Label, size = 13): LabelBox {
  const width = label.text.length * size * 0.5;
  const left = label.anchor === 'start' ? label.x : label.anchor === 'end' ? label.x - width : label.x - width / 2;
  return { left, right: left + width, top: label.y - size * 0.75, bottom: label.y + size * 0.25 };
}
const meets = (a: LabelBox, b: LabelBox): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** Where a constellation's name may sit: under its body, as the comps place it, or over it when that is taken. */
const NAME_SLOTS = [20, -12];
export type IndexSky = {
  width: number;
  height: number;
  /** The Sun's path, rising and falling gently across the width. */
  path: string;
  /** A short tick across the path at each sign's start. */
  ticks: { x: number; y1: number; y2: number }[];
  bodies: { body: SkyBody; x: number; y: number; r: number; cited: boolean }[];
  sun: { x: number; y: number; label: Label };
  /** An unknown time's Moon: the arc it crossed that day, labeled when it is long enough to read. Null for a point. */
  moon: { points: string; word: Label | null } | null;
  /** The reading's constellation: arcs joining the bodies in the order it first cites them, woven over and under. */
  arcs: string[];
  names: Label[];
};

const round = (n: number): number => Math.round(n * 10) / 10;
const norm = (lon: number): number => ((lon % 360) + 360) % 360;

/** 0° Aries at the left edge: one zodiac under every sky (the comps' decision 2). */
export function skyX(lon: number, width: number): number {
  return (norm(lon) / 360) * width;
}

function skyY(lon: number, phone: boolean): number {
  const height = phone ? PHONE_SKY_HEIGHT : SKY_HEIGHT;
  return height / 2 + 4 - (phone ? 9 : 12) * Math.sin(((lon + 40) / 360) * Math.PI * 2);
}

/**
 * A drawn line along the path from one longitude to another, `from` within the circle. Its x runs on without wrapping,
 * so the path ends at the right edge and a Moon arc crossing Aries runs past it, rather than either jumping back left.
 */
const pointsFrom = (from: number, to: number, step: number, box: Box): string => {
  const points: string[] = [];
  for (let lon = from; lon <= to + 1e-9; lon += step)
    points.push(`${round((lon / 360) * box.width)},${round(skyY(lon, box.phone))}`);
  return points.join(' ');
};

/** The middle of a Moon arc running forward from its first longitude to its second. */
const arcMid = ([a, b]: readonly [number, number]): number => norm(a + ((b - a + 360) % 360) / 2);

/**
 * One master's birth sky on the index (the comps' decisions 1 to 4): his bodies on the Sun's path by longitude, the Sun
 * lit and named, an unknown time's Moon as an arc, and his reading's constellation for when the entry lights.
 */
export function indexSky(
  positions: EclipticPositions,
  moon: readonly [number, number] | null,
  cited: readonly { body: SkyBody; n: number }[],
  box: Box,
): IndexSky {
  const height = box.phone ? PHONE_SKY_HEIGHT : SKY_HEIGHT;
  const lonOf = (body: SkyBody): number | null =>
    body === 'moon' && moon ? arcMid(moon) : (positions[body]?.lon ?? null);
  const counts = new Map(cited.map((c) => [c.body, c.n]));
  const at = (body: SkyBody) => {
    const lon = lonOf(body);
    return lon === null ? null : { x: round(skyX(lon, box.width)), y: round(skyY(lon, box.phone)) };
  };

  const bodies = BODIES.flatMap((body) => {
    if (body === 'moon' && moon) return [];
    const p = at(body);
    if (!p) return [];
    const n = counts.get(body) ?? 0;
    return [{ body, ...p, r: n > 0 ? round(1.8 + Math.min(3.2, n * 0.45)) : 2.2, cited: n > 0 }];
  });

  const sunAt = at('sun') ?? { x: 0, y: height / 2 };
  const right = sunAt.x < box.width - 90;
  const sun = {
    ...sunAt,
    label: {
      x: round(sunAt.x + (right ? 15 : -15)),
      y: round(sunAt.y - 11),
      anchor: right ? ('start' as const) : ('end' as const),
      text: 'the Sun',
    },
  };

  let drawnMoon: IndexSky['moon'] = null;
  if (moon) {
    const [a, b] = moon;
    const span = (b - a + 360) % 360;
    const mid = arcMid(moon);
    const mx = skyX(mid, box.width);
    // Only an arc long enough to read gets its word; one at the edge comes back in, so it never runs off the page.
    const [lx, anchor] =
      mx > box.width - 110
        ? [box.width, 'end' as const]
        : mx < 110
          ? [0, 'start' as const]
          : [round(mx), 'middle' as const];
    drawnMoon = {
      points: pointsFrom(a, a + Math.max(span, 0.6), 0.5, box),
      word:
        span > 4
          ? {
              x: lx,
              y: round(skyY(mid, box.phone) + 22),
              anchor,
              text: box.phone ? 'the Moon, that day' : 'the Moon, somewhere that day',
            }
          : null,
    };
  }

  // Only bodies the sky draws are joined and named: a reading may cite Earth or an outer planet, which the index leaves out.
  const order = cited
    .map((c) => c.body)
    .filter((body) => (body === 'sun' || BODIES.includes(body)) && lonOf(body) !== null);
  const arcs: string[] = [];
  for (let i = 1; i < order.length; i++) {
    const p0 = at(order[i - 1] as SkyBody);
    const p1 = at(order[i] as SkyBody);
    if (!p0 || !p1) continue;
    // Woven like the book's braid: one arc over the path, the next under it, low enough to keep the sky calm.
    const lift = Math.min(height * 0.42, 7 + Math.abs(p1.x - p0.x) * 0.07) * (i % 2 ? 1 : -1);
    arcs.push(`M${p0.x} ${p0.y} Q ${round((p0.x + p1.x) / 2)} ${round((p0.y + p1.y) / 2 - lift * 2)} ${p1.x} ${p1.y}`);
  }

  // Each name stays in his own sky, off the lines under it: under its body or over it, clear of the other names, the
  // Sun's and the Moon's words and every body; a name with no room is left out, its body still drawn and joined.
  const words = [labelBox(sun.label, 15), ...(drawnMoon?.word ? [labelBox(drawnMoon.word)] : [])];
  const dots = [...bodies, { ...sunAt, r: 9 }];
  // The bodies the reading leans on most take their places first; the names are then given in the order it cites them.
  const placedNames = new Map<SkyBody, Label>();
  const byWeight = [...order].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
  for (const body of byWeight) {
    if (body === 'sun') continue;
    const p = at(body);
    if (!p) continue;
    const text = HD_BODY_NAMES[body as keyof typeof HD_BODY_NAMES];
    const half = labelBox({ x: 0, y: 0, anchor: 'middle', text }).right;
    const x = round(Math.min(Math.max(p.x, half), box.width - half));
    const name = NAME_SLOTS.map((dy) => ({ x, y: round(p.y + dy), anchor: 'middle' as const, text })).find((slot) => {
      const at = labelBox(slot);
      const onDot = dots.some(
        (d) =>
          d.x !== p.x && d.x + d.r > at.left && d.x - d.r < at.right && d.y + d.r > at.top && d.y - d.r < at.bottom,
      );
      return (
        at.top >= 0 &&
        at.bottom <= height + 4 &&
        !onDot &&
        ![...[...placedNames.values()].map((n) => labelBox(n)), ...words].some((o) => meets(at, o))
      );
    });
    if (name) placedNames.set(body, name);
  }
  const names = order.flatMap((body) => placedNames.get(body) ?? []);

  return {
    width: box.width,
    height,
    path: pointsFrom(0, 360, 2, box),
    ticks: Array.from({ length: 12 }, (_, i) => {
      const lon = i * 30;
      const y = skyY(lon, box.phone);
      return { x: round(skyX(lon, box.width)), y1: round(y - 5), y2: round(y + 5) };
    }),
    bodies,
    sun,
    moon: drawnMoon,
    arcs,
    names,
  };
}

/** The signs named once along the top of the stack, at each one's middle; three letters each on a phone. */
export function signLabels(width: number, phone: boolean): { x: number; text: string }[] {
  return SIGNS.map((sign, i) => ({ x: round(skyX(i * 30 + 15, width)), text: phone ? sign.slice(0, 3) : sign }));
}

type Life = { slug: string; name: string; born: number; died: number };

/** The ruler's years: out to the twenty-year marks around every life (1820 to 1960 for the first three masters). */
const MARK = 20;

/**
 * Their lives as overlapping spans on a ruler of years (the comps' decision 5), its years and rows taken from the lives,
 * so another master needs no code (a deferred minor).
 */
export function livesRuler(lives: readonly Life[], width: number, phone: boolean) {
  const from = lives.length > 0 ? Math.floor(Math.min(...lives.map((l) => l.born)) / MARK) * MARK : 1820;
  const to = lives.length > 0 ? Math.ceil(Math.max(...lives.map((l) => l.died)) / MARK) * MARK : 1960;
  const x = (year: number): number => round(8 + ((year - from) / (to - from)) * (width - 16));
  const gap = phone ? 24 : 18;
  const rowY = (i: number): number => (phone ? 20 : 16) + i * gap;
  const base = rowY(Math.max(0, lives.length - 1)) + 22;
  return {
    // Room for the year labels under the base: 104 and 92 for three lives, as the comps drew it.
    height: Math.max(phone ? 104 : 92, base + (phone ? 14 : 18)),
    base,
    from: x(from),
    to: x(to),
    ticks: Array.from({ length: (to - from) / MARK + 1 }, (_, i) => ({
      x: x(from + i * MARK),
      label: String(from + i * MARK),
    })),
    spans: lives.map((life, i) => {
      const x1 = x(life.born);
      const y = rowY(i);
      // On a phone the names sit over their spans; on a wide screen, before them.
      const label = phone
        ? { x: x1, y: y - 6, anchor: 'start' as const, text: life.name }
        : { x: x1 - 8, y: y + 4, anchor: 'end' as const, text: life.name };
      return { slug: life.slug, x1, x2: x(life.died), y, label };
    }),
  };
}
