import land from '../../data/land.json';
import { DEG, type GeoPoint, type Vec, vecOf, wrapLon } from '../../lib/earth/sphere.ts';
import type { Camera, Seen } from './camera.ts';

type Shore = (GeoPoint & { v: Vec })[];

const TENTHS = 10;
/** Natural Earth closes Siberia along the date line and Antarctica along the pole: edges of the map, not of the land. */
const MAP_EDGE = { lon: 179.8, lat: -89 };

const RINGS: readonly Shore[] = land.map((flat) => {
  const ring: Shore = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const at = { lon: (flat[i] ?? 0) / TENTHS, lat: (flat[i + 1] ?? 0) / TENTHS };
    ring.push({ ...at, v: vecOf(at) });
  }
  return ring;
});

/**
 * Whether a ring goes round a place: its shore crosses the meridian from there to the North Pole, which is open water,
 * an odd number of times. A ring may run over the date line or round the South Pole, so a flat map's test won't do.
 */
function within(ring: Shore, { lat, lon }: GeoPoint): boolean {
  let hit = false;
  let before = ring.at(-1);
  for (const here of ring) {
    if (before) {
      const [from, to] = [wrapLon(before.lon - lon), wrapLon(here.lon - lon)];
      if (from > 0 !== to > 0 && Math.abs(from - to) < 180) {
        if (before.lat + ((here.lat - before.lat) * from) / (from - to) > lat) hit = !hit;
      }
    }
    before = here;
  }
  return hit;
}

/** Whether a place is on land; a ring inside another, the Caspian's shore, is water again. */
export const isLand = (at: GeoPoint): boolean => RINGS.filter((ring) => within(ring, at)).length % 2 === 1;

const onMapEdge = (a: GeoPoint, b: GeoPoint): boolean =>
  (Math.abs(a.lon) > MAP_EDGE.lon && Math.abs(b.lon) > MAP_EDGE.lon) || a.lat < MAP_EDGE.lat || b.lat < MAP_EDGE.lat;

/**
 * The land in view: `fill` under the even-odd rule, and the shores alone to stroke. A shore that goes past the globe's
 * edge follows the edge until it comes back; land that covers the far side of the Earth is turned inside out, so what
 * faces the visitor is still filled.
 */
export function landIn(camera: Camera): { fill: Path2D; shore: Path2D } {
  const { x, y, r } = camera.view;
  const [fill, shore] = [new Path2D(), new Path2D()];
  const middle = camera.under(x, y);
  const farSide = middle && { lat: -middle.lat, lon: wrapLon(middle.lon + 180) };
  const around = (p: Seen): number => Math.atan2(p.y - y, p.x - x);
  for (const ring of RINGS) {
    const seen = ring.map(({ v }) => camera.at(v));
    if (!seen.some((p) => p.z > 0)) continue;
    seen.forEach((p, i) => {
      const angle = around(p);
      const [px, py] = p.z < 0 ? [x + Math.cos(angle) * r, y + Math.sin(angle) * r] : [p.x, p.y];
      const last = seen[i - 1];
      if (!last) fill.moveTo(px, py);
      else if (p.z < 0 && last.z < 0) {
        const turn = wrapLon((angle - around(last)) / DEG) * DEG;
        fill.arc(x, y, r, around(last), around(last) + turn, turn < 0);
      } else fill.lineTo(px, py);
      const [here, before] = [ring[i], ring[i - 1]];
      if (!last || !here || !before || p.z < 0 || last.z < 0 || onMapEdge(here, before)) return;
      shore.moveTo(last.x, last.y);
      shore.lineTo(p.x, p.y);
    });
    fill.closePath();
    if (farSide && within(ring, farSide)) {
      fill.moveTo(x + r, y);
      fill.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  return { fill, shore };
}
