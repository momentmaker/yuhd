import { clamp, DEG, dot, type GeoPoint, pointOf, type Vec, vecOf } from '../../lib/earth/sphere.ts';

/**
 * Where the globe is seen from: straight over a place, `tilt` degrees of the way down to standing on it, the Earth's
 * center at (`x`, `y`) and its radius `r` in pixels.
 */
export type View = GeoPoint & { tilt: number; r: number; x: number; y: number };
/** A spot on the picture; `z` is above 0 on the side facing the visitor. */
export type Seen = { x: number; y: number; z: number };

/** How far out the seven bodies circle the globe, in Earth radii: near enough to read, not to scale. */
export const RING = 1.4;

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (from: number, to: number, x: number): number => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** The globe seen from very far away, so its edge is a circle and nothing on it is stretched toward the visitor. */
export class Camera {
  readonly view: View;
  private readonly right: Vec;
  private readonly up: Vec;
  private readonly out: Vec;

  constructor(view: View) {
    this.view = view;
    const { lat, lon, tilt } = view;
    const over = vecOf(view);
    const north: Vec = [
      -Math.sin(lat * DEG) * Math.cos(lon * DEG),
      -Math.sin(lat * DEG) * Math.sin(lon * DEG),
      Math.cos(lat * DEG),
    ];
    const [c, s] = [Math.cos(tilt * DEG), Math.sin(tilt * DEG)];
    this.right = [-Math.sin(lon * DEG), Math.cos(lon * DEG), 0];
    this.up = [c * north[0] + s * over[0], c * north[1] + s * over[1], c * north[2] + s * over[2]];
    this.out = [c * over[0] - s * north[0], c * over[1] - s * north[1], c * over[2] - s * north[2]];
  }

  /** Where a direction from the Earth's center stands on the picture, `far` Earth radii out. */
  at(v: Vec, far = 1): Seen {
    const { r, x, y } = this.view;
    return { x: x + r * far * dot(v, this.right), y: y - r * far * dot(v, this.up), z: dot(v, this.out) };
  }

  /** A direction as the picture has it: right, up and toward the visitor. */
  local(v: Vec): Vec {
    return [dot(v, this.right), dot(v, this.up), dot(v, this.out)];
  }

  /** The place under a spot on the picture; null beside the globe. */
  under(px: number, py: number): GeoPoint | null {
    const [a, b] = [(px - this.view.x) / this.view.r, (this.view.y - py) / this.view.r];
    const depth = 1 - a * a - b * b;
    if (depth < 0) return null;
    const c = Math.sqrt(depth);
    const { right, up, out } = this;
    return pointOf([
      a * right[0] + b * up[0] + c * out[0],
      a * right[1] + b * up[1] + c * out[1],
      a * right[2] + b * up[2] + c * out[2],
    ]);
  }
}

const OBLIQUITY = 23.44;
const OPEN_DEG = 19;
const STEEPEST = { south: -40, north: 50 };

/** The latitude nearest `lat` to look from so the Sun's path stands open round the globe as a ring, not edge-on. */
export function facingRing(lat: number, lon: number, siderealDeg: number): number {
  const pole = vecOf({ lat: 90 - OBLIQUITY, lon: 270 - siderealDeg });
  const open = (from: number): boolean =>
    Math.abs(Math.asin(clamp(dot(vecOf({ lat: from, lon }), pole), -1, 1)) / DEG) > OPEN_DEG;
  const wanted = Math.round(clamp(lat, STEEPEST.south, STEEPEST.north));
  for (let away = 0; away <= STEEPEST.north - STEEPEST.south; away++) {
    for (const from of [wanted + away, wanted - away]) {
      if (from >= STEEPEST.south && from <= STEEPEST.north && open(from)) return from;
    }
  }
  return wanted;
}
