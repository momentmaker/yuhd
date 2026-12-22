import type { Tradition } from './notes.ts';

/** The three traditions that braid; the sky's own facts belong to none of them. */
export type Strand = Exclude<Tradition, 'sky'>;
export const STRANDS: readonly Strand[] = ['hd', 'jy', 'bz'];

/** A paragraph of the page: the middle of its box, from the braid's top, and the traditions its found tags draw on. */
export type BraidBlock = { y: number; traditions: readonly Tradition[] };
export type Braid = {
  width: number;
  strands: { tradition: Strand; x: number; d: string }[];
  knots: { y: number; size: number }[];
  middle: number;
};

const LANES: Readonly<Record<'desktop' | 'phone', { width: number; middle: number; x: Record<Strand, number> }>> = {
  desktop: { width: 64, middle: 32, x: { hd: 14, jy: 32, bz: 50 } },
  phone: { width: 22, middle: 11, x: { hd: 4, jy: 11, bz: 18 } },
};
/** How far above and below a knot a strand leaves its lane and comes back to it. */
const REACH = 46;
const round = (n: number): number => Math.round(n * 10) / 10;

function pathOf(points: readonly (readonly [number, number])[]): string {
  const [first, ...rest] = points;
  if (!first) return '';
  let d = `M${first[0]} ${first[1]}`;
  let [x0, y0] = first;
  for (const [x1, y1] of rest) {
    const c = round((y1 - y0) / 2);
    d += ` C${x0} ${round(y0 + c)}, ${x1} ${round(y1 - c)}, ${x1} ${y1}`;
    [x0, y0] = [x1, y1];
  }
  return d;
}

/**
 * The braid in the gutter (the comps' decision 4): Human Design, Jyotish and BaZi each run down a lane beside the page
 * and come together at each paragraph whose found tags draw on more than one of them. It is computed from the tags,
 * never drawn for effect. A strand never runs back up the page, however close two knots are.
 */
export function braidOf(blocks: readonly BraidBlock[], height: number, phone: boolean): Braid {
  const lanes = LANES[phone ? 'phone' : 'desktop'];
  const knotted = blocks
    .map((block) => ({ y: block.y, traditions: STRANDS.filter((t) => block.traditions.includes(t)) }))
    .filter((block) => block.traditions.length > 1);
  const strands = STRANDS.map((tradition) => {
    const x = lanes.x[tradition];
    const points: [number, number][] = [[x, 0]];
    for (const knot of knotted.filter((k) => k.traditions.includes(tradition))) {
      for (const point of [
        [x, knot.y - REACH],
        [lanes.middle, knot.y],
        [x, knot.y + REACH],
      ] as const) {
        const last = points.at(-1);
        if (last && point[1] > last[1]) points.push([point[0], round(point[1])]);
      }
    }
    if ((points.at(-1)?.[1] ?? 0) < height) points.push([x, round(height)]);
    return { tradition, x, d: pathOf(points) };
  });
  return {
    width: lanes.width,
    strands,
    knots: knotted.map((knot) => ({ y: round(knot.y), size: knot.traditions.length })),
    middle: lanes.middle,
  };
}
