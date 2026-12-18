export interface Point {
  x: number;
  y: number;
}

/** Tilt and proportions of the yuhd mark: an orbit around an upright axis. */
const TILT_DEG = -18;
const RX = 0.46;
const RY = 0.23;

export interface Sigil {
  orbit: Point[];
  axis: [Point, Point];
  /** The bodies of a moment on the orbit, by ecliptic longitude, joined in zodiac order. */
  figure: Point[];
}

function onOrbit(lonDeg: number, size: number): Point {
  const t = ((180 + lonDeg) * Math.PI) / 180;
  const x = RX * size * Math.cos(t);
  const y = -RY * size * Math.sin(t);
  const r = (TILT_DEG * Math.PI) / 180;
  return { x: x * Math.cos(r) - y * Math.sin(r), y: x * Math.sin(r) + y * Math.cos(r) };
}

export function sigilFor(longitudes: readonly number[], size: number): Sigil {
  const orbit: Point[] = [];
  for (let a = 0; a <= 360; a += 6) orbit.push(onOrbit(a, size));
  const figure = [...longitudes].sort((a, b) => a - b).map((lon) => onOrbit(lon, size));
  return {
    orbit,
    axis: [
      { x: 0, y: -size / 2 },
      { x: 0, y: size / 2 },
    ],
    figure,
  };
}

/** Evenly spaced points along the sigil's lines, for stardust to settle on. */
export function sigilTargets(sigil: Sigil, count: number): Point[] {
  const closedFigure = sigil.figure.length > 1 ? [...sigil.figure, sigil.figure[0] as Point] : sigil.figure;
  const paths = [sigil.orbit, [...sigil.axis], closedFigure];
  const segments: Array<[Point, Point, number]> = [];
  for (const path of paths) {
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1] as Point;
      const b = path[i] as Point;
      segments.push([a, b, Math.hypot(b.x - a.x, b.y - a.y)]);
    }
  }
  const total = segments.reduce((s, [, , len]) => s + len, 0);
  const out: Point[] = [];
  for (let k = 0; k < count; k++) {
    let d = (k / count) * total;
    for (const [a, b, len] of segments) {
      if (d <= len) {
        const f = len ? d / len : 0;
        out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
        break;
      }
      d -= len;
    }
  }
  return out;
}
