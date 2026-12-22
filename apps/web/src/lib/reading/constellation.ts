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
  const taken: { x: number; y: number }[] = [];
  const stars = SKY_BODIES.filter(
    (body) => everything.includes(body) && (!options.ink || firsts.includes(body)),
  ).flatMap((body): Star[] => {
    const point = at(body);
    if (!point) return [];
    const seen = firsts.includes(body);
    const count = cited.filter((b) => b === body).length;
    let y = point.y + 14;
    while (taken.some((t) => Math.abs(t.x - point.x) < 40 && Math.abs(t.y - y) < NAME_STEP)) y += NAME_STEP;
    if (seen) taken.push({ x: point.x, y });
    const right = point.x > CENTER.x;
    return [
      {
        body,
        ...point,
        r: round(seen ? 1.8 + Math.min(4, count * 0.6) : 1.2),
        seen,
        here: here.has(body),
        name: seen
          ? { x: right ? point.x + 8 : point.x - 8, y, anchor: right ? 'start' : 'end', text: HD_BODY_NAMES[body] }
          : null,
      },
    ];
  });
  const points = firsts.flatMap((body) => at(body) ?? []);
  const lines = points.slice(1).map((p, i) => ({ x1: points[i]?.x ?? p.x, y1: points[i]?.y ?? p.y, x2: p.x, y2: p.y }));
  return { stars, lines, ...summary };
}
