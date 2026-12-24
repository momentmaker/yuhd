import type { SkyBody } from '../chart/links.ts';
import { HD_BODY_NAMES } from '../chart/names.ts';

/** Bodies this close in longitude stand on one point at a figure's scale, so they share one name (a deferred minor). */
export const SHARED_WITHIN = 2;

/**
 * The name each body carries in a figure: bodies within `SHARED_WITHIN` degrees of a group's first, round the circle,
 * share one name, carried by the first of them in `bodies`' order ("Mars, North Node"); the rest carry none. A body
 * with no position is left out.
 */
export function sharedNames(
  bodies: readonly SkyBody[],
  lonOf: (body: SkyBody) => number | null,
): Map<SkyBody, string | null> {
  const placed = bodies.flatMap((body) => {
    const lon = lonOf(body);
    return lon === null ? [] : [{ body, lon }];
  });
  const apart = (a: number, b: number): number => {
    const d = Math.abs(a - b) % 360;
    return Math.min(d, 360 - d);
  };
  const names = new Map<SkyBody, string | null>();
  for (const lead of placed) {
    if (names.has(lead.body)) continue;
    const group = placed.filter((o) => !names.has(o.body) && apart(o.lon, lead.lon) <= SHARED_WITHIN);
    for (const member of group) names.set(member.body, null);
    names.set(lead.body, group.map((member) => HD_BODY_NAMES[member.body]).join(', '));
  }
  return new Map(placed.map(({ body }) => [body, names.get(body) ?? null]));
}
