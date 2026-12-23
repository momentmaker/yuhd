import type { EclipticPositions } from '../chart/birth-sky.ts';
import { bodyOfId, SKY_BODIES, type SkyBody } from '../chart/links.ts';
import { HD_BODY_NAMES } from '../chart/names.ts';
import { type BookPage, citationsOf } from './book.ts';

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

/** The figure's own box is 220 by 180: the sky at birth drawn as an ellipse around its middle. */
const CENTER = { x: 110, y: 90 };
const RADIUS = { x: 92, y: 72 };
const NAME_STEP = 13;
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
const NAME_OFFSETS = [14, -6, 14 + NAME_STEP, -6 - NAME_STEP, 14 + 2 * NAME_STEP, -6 - 2 * NAME_STEP];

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
  const points = firsts.flatMap((body) => at(body) ?? []);
  const lines = points.slice(1).map((p, i) => ({ x1: points[i]?.x ?? p.x, y1: points[i]?.y ?? p.y, x2: p.x, y2: p.y }));
  const drawn = SKY_BODIES.filter(
    (body) => everything.includes(body) && (!options.ink || firsts.includes(body)),
  ).flatMap((body) => at(body) ?? []);
  const taken: NameBox[] = [];
  /**
   * A name at the first place near its point that sits clear of the names before it, of every other star, and of
   * every line not drawn to its own star; with none clear, under its point.
   */
  const nameFor = (body: SkyBody, point: { x: number; y: number }): Star['name'] => {
    const right = point.x > CENTER.x;
    const placed = NAME_OFFSETS.map((dy) => ({
      x: right ? point.x + 8 : point.x - 8,
      y: round(point.y + dy),
      anchor: right ? ('start' as const) : ('end' as const),
      text: HD_BODY_NAMES[body],
    }));
    const clear = placed.find((name) => {
      const box = nameBox(name);
      const own = (x: number, y: number): boolean => x === point.x && y === point.y;
      return (
        !taken.some((other) => meets(box, other)) &&
        !drawn.some(
          (o) =>
            !own(o.x, o.y) &&
            o.x >= box.left - 2 &&
            o.x <= box.right + 2 &&
            o.y >= box.top - 2 &&
            o.y <= box.bottom + 2,
        ) &&
        !lines.some((line) => !own(line.x1, line.y1) && !own(line.x2, line.y2) && crosses(line, box))
      );
    });
    const name = clear ?? placed[0];
    if (name) taken.push(nameBox(name));
    return name ?? null;
  };
  const stars = SKY_BODIES.filter(
    (body) => everything.includes(body) && (!options.ink || firsts.includes(body)),
  ).flatMap((body): Star[] => {
    const point = at(body);
    if (!point) return [];
    const seen = firsts.includes(body);
    const count = cited.filter((b) => b === body).length;
    return [
      {
        body,
        ...point,
        r: round(seen ? 1.8 + Math.min(4, count * 0.6) : 1.2),
        seen,
        here: here.has(body),
        name: seen ? nameFor(body, point) : null,
      },
    ];
  });
  return { stars, lines, ...summary };
}
