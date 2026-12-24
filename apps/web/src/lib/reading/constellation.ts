import type { EclipticPositions } from '../chart/birth-sky.ts';
import { bodyOfId, SKY_BODIES, type SkyBody } from '../chart/links.ts';
import { HD_BODY_NAMES } from '../chart/names.ts';
import { type BookPage, citationsOf } from './book.ts';
import { sharedNames } from './shared-names.ts';

export type Star = {
  body: SkyBody;
  x: number;
  y: number;
  r: number;
  /** Cited on a page read so far. */
  seen: boolean;
  /** Cited on the page being read. */
  here: boolean;
  name: { x: number; y: number; anchor: 'start' | 'end'; text: string } | null;
};
export type Constellation = {
  stars: Star[];
  lines: { x1: number; y1: number; x2: number; y2: number }[];
  seen: number;
  all: number;
  /** What a screen reader hears for the figure. */
  label: string;
};

/**
 * The figure's own box is 220 by 180, the sky at birth drawn as an ellipse around its middle; a name stays above its
 * foot, off the caption under it.
 */
const FIGURE_HEIGHT = 180;
const CENTER = { x: 110, y: 90 };
const RADIUS = { x: 92, y: 72 };
const NAME_STEP = 13;
/** How far past its radius the ring around a star of the page being read is drawn. */
export const HERE_RING = 6;
/** A name's width in the figure, at its 12px italic: about half an em a letter. */
const LETTER = 6.2;

/** Where a name's letters lie, its baseline at y. */
export type NameBox = { left: number; right: number; top: number; bottom: number };
export function nameBox(name: { x: number; y: number; anchor: 'start' | 'end'; text: string }): NameBox {
  const width = name.text.length * LETTER;
  const left = name.anchor === 'start' ? name.x : name.x - width;
  return { left: round(left), right: round(left + width), top: name.y - 9, bottom: name.y + 3 };
}

/** Where a name may sit, from its point's baseline, nearest first: under the point, over it, then further out. */
/**
 * A name's places, nearest first: just under its star, just over it, then a line further each way; past those, further
 * up and down, for a crowd of stars in one place (Sri Yukteswar's Sun, Mercury, Mars and north node: a deferred minor).
 */
const NAME_OFFSETS = [
  14,
  -6,
  14 + NAME_STEP,
  -6 - NAME_STEP,
  14 + 2 * NAME_STEP,
  -6 - 2 * NAME_STEP,
  -6 - 3 * NAME_STEP,
  14 + 3 * NAME_STEP,
  -6 - 4 * NAME_STEP,
];

/** How far beside its star a name starts: 8, or further out when the stars crowd round it. */
const NAME_SHIFTS = [8, 18, 28];

type Segment = { x1: number; y1: number; x2: number; y2: number };

/** Whether a line passes through a box (Liang and Barsky's clipping). */
function crosses(line: Segment, box: NameBox): boolean {
  const dx = line.x2 - line.x1;
  const dy = line.y2 - line.y1;
  let from = 0;
  let to = 1;
  for (const [p, q] of [
    [-dx, line.x1 - box.left],
    [dx, box.right - line.x1],
    [-dy, line.y1 - box.top],
    [dy, box.bottom - line.y1],
  ] as const) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) from = Math.max(from, r);
    else to = Math.min(to, r);
    if (from > to) return false;
  }
  return true;
}

const meets = (a: NameBox, b: NameBox): boolean =>
  a.left < b.right + 2 && b.left < a.right + 2 && a.top < b.bottom + 2 && b.top < a.bottom + 2;
const round = (n: number): number => Math.round(n * 10) / 10;

/** The bodies a page's found tags are about, a body once for each tag. */
function bodiesOn(page: BookPage | undefined): SkyBody[] {
  return citationsOf(page?.blocks ?? []).flatMap((c) => {
    const body = c.status === 'found' ? bodyOfId(c.id) : null;
    return body ? [body] : [];
  });
}

const once = <T>(list: readonly T[]): T[] => [...new Set(list)];

/** "A", "A and B", "A, B and C". */
function listed(items: readonly string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

/**
 * A reading's constellation (the comps' decision 5): the bodies it cites, where they stood at birth, joined in the
 * order it first cites them, larger the more it cites them. It grows with each page read up to `upTo`, the page being
 * read, whose stars are ringed; "Then and now" (`upTo` past the last page) completes it. In ink, for the keepsake's
 * cover, it has only the stars the reading cites, unringed.
 */
export function constellationOf(
  pages: readonly BookPage[],
  upTo: number,
  positions: EclipticPositions | null,
  options: { ink?: boolean } = {},
): Constellation {
  const cited = pages.slice(0, upTo + 1).flatMap(bodiesOn);
  const firsts = once(cited);
  const everything = once(pages.flatMap(bodiesOn));
  const here = new Set(options.ink || upTo >= pages.length ? [] : bodiesOn(pages[upTo]));
  const label = firsts.length
    ? `This reading's constellation: ${listed(firsts.map((body) => HD_BODY_NAMES[body]))}`
    : "This reading's constellation, with no stars yet";
  const summary = { seen: firsts.length, all: everything.length, label };
  if (!positions) return { stars: [], lines: [], ...summary };
  const at = (body: SkyBody): { x: number; y: number } | null => {
    const placed = positions[body];
    if (!placed) return null;
    const t = ((placed.lon - 90) * Math.PI) / 180;
    return { x: round(CENTER.x + RADIUS.x * Math.cos(t)), y: round(CENTER.y - RADIUS.y * Math.sin(t)) };
  };
  /** A star's radius: larger the more the reading cites it; a speck for one still to come. */
  const radiusOf = (body: SkyBody): number =>
    round(firsts.includes(body) ? 1.8 + Math.min(4, cited.filter((b) => b === body).length * 0.6) : 1.2);
  const points = firsts.flatMap((body) => at(body) ?? []);
  const lines = points.slice(1).map((p, i) => ({ x1: points[i]?.x ?? p.x, y1: points[i]?.y ?? p.y, x2: p.x, y2: p.y }));
  /** Each star as it is drawn: its point and how far it reaches, its ring included when its page is being read. */
  const drawn = SKY_BODIES.filter(
    (body) => everything.includes(body) && (!options.ink || firsts.includes(body)),
  ).flatMap((body) => {
    const point = at(body);
    return point ? [{ ...point, reach: radiusOf(body) + (here.has(body) ? HERE_RING : 0) }] : [];
  });
  const taken: NameBox[] = [];
  /**
   * A name at the first place near its point, inside the figure, that sits clear of the names before it, of every
   * other star and its ring, and of every line not drawn to its own star; with none clear, the first that keeps off the
   * names and stars, crossing a line. Only when no near place will do does it go further out, then to the inner side;
   * past all of those, the first off the names. Names may run out past the figure's sides, into the margin beside it.
   */
  const nameFor = (point: { x: number; y: number }, text: string): Star['name'] => {
    const right = point.x > CENTER.x;
    // On its own side, outward, beside its star first, then a step and two further out, clear of a crowd around it;
    // past every place there, on the inner side, where a crowd's other names have filled the outer one.
    const side = (outward: boolean, dx: number) =>
      NAME_OFFSETS.map((dy) => {
        const toRight = outward === right;
        return {
          x: toRight ? point.x + dx : point.x - dx,
          y: round(point.y + dy),
          anchor: toRight ? ('start' as const) : ('end' as const),
          text,
        };
      });
    const [near, ...further] = NAME_SHIFTS;
    const tiers = [side(true, near ?? 8), further.flatMap((dx) => side(true, dx)), side(false, near ?? 8)];
    const own = (x: number, y: number): boolean => x === point.x && y === point.y;
    const offNames = (box: NameBox) => !taken.some((other) => meets(box, other));
    const offStars = (box: NameBox) =>
      !drawn.some((o) => {
        const dx = Math.max(box.left - o.x, 0, o.x - box.right);
        const dy = Math.max(box.top - o.y, 0, o.y - box.bottom);
        return !own(o.x, o.y) && Math.hypot(dx, dy) < o.reach + 2;
      });
    const offLines = (box: NameBox) =>
      !lines.some((line) => !own(line.x1, line.y1) && !own(line.x2, line.y2) && crosses(line, box));
    const inside = (list: (typeof tiers)[number]) =>
      list.filter((name) => nameBox(name).bottom <= FIGURE_HEIGHT && nameBox(name).top >= 0);
    // Each tier in turn, nearest first: a place clear of everything, else one that only crosses a line; a name moves
    // further out, or to the inner side, only when the nearer places sit on a star or a name.
    let name: (typeof tiers)[number][number] | undefined;
    for (const tier of tiers.map(inside)) {
      name =
        tier.find((n) => offNames(nameBox(n)) && offStars(nameBox(n)) && offLines(nameBox(n))) ??
        tier.find((n) => offNames(nameBox(n)) && offStars(nameBox(n)));
      if (name) break;
    }
    const all = tiers.flatMap(inside);
    name ??= all.find((n) => offNames(nameBox(n))) ?? all[0] ?? tiers[0]?.[0];
    if (name) taken.push(nameBox(name));
    return name ?? null;
  };
  // Stars on one point share one name, carried by the first of them, as the ring's do (a deferred minor).
  const shared = sharedNames(
    SKY_BODIES.filter((body) => firsts.includes(body)),
    (body) => positions[body]?.lon ?? null,
  );
  const stars = SKY_BODIES.filter(
    (body) => everything.includes(body) && (!options.ink || firsts.includes(body)),
  ).flatMap((body): Star[] => {
    const point = at(body);
    if (!point) return [];
    const seen = firsts.includes(body);
    const text = shared.get(body);
    return [
      {
        body,
        ...point,
        r: radiusOf(body),
        seen,
        here: here.has(body),
        name: seen && text ? nameFor(point, text) : null,
      },
    ];
  });
  return { stars, lines, ...summary };
}
