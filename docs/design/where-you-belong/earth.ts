/** The sketch's Earth: vectors, the seven lines and the globe's drawing. Positions come from the site's own sky model. */
import { type Body, type BodyName, eclipticToEquatorial, localSiderealDegrees } from '../../../apps/web/src/scripts/sky/astro';
import { STARS } from '../../../apps/web/src/scripts/sky/stars';

declare const EARTH: { land: number[][]; names: string; countries: string[]; zones: string[]; cities: number[] };

export type V = [number, number, number];
export type Angle = 'highest' | 'lowest' | 'rising' | 'setting';
export type City = { name: string; country: string; lat: number; lon: number; zone: string; rank: number; v: V };
export const D = Math.PI / 180;
export const KM = 111.195;
export const wrap = (x: number): number => ((((x + 180) % 360) + 360) % 360) - 180;
export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const vec = (lat: number, lon: number): V => [
  Math.cos(lat * D) * Math.cos(lon * D),
  Math.cos(lat * D) * Math.sin(lon * D),
  Math.sin(lat * D),
];
export const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const names = EARTH.names.split('|');
export const CITIES: City[] = names.map((name, i) => {
  const [lat = 0, lon = 0, c = 0, z = 0] = EARTH.cities.slice(i * 4, i * 4 + 4);
  return {
    name,
    country: EARTH.countries[c] as string,
    lat: lat / 100,
    lon: lon / 100,
    zone: EARTH.zones[z] as string,
    rank: i,
    v: vec(lat / 100, lon / 100),
  };
});
const LAND = EARTH.land.map((flat) => {
  const pts: { lat: number; lon: number; v: V }[] = [];
  for (let i = 0; i < flat.length; i += 2) {
    const [lon, lat] = [(flat[i] as number) / 10, (flat[i + 1] as number) / 10];
    pts.push({ lat, lon, v: vec(lat, lon) });
  }
  return pts;
});

/** Dig bala (Brihat Parashara Hora Shastra 3.35): where in the sky each body is strongest. */
export const STRONG: Record<BodyName, Angle> = {
  Sun: 'highest',
  Mars: 'highest',
  Jupiter: 'rising',
  Mercury: 'rising',
  Moon: 'lowest',
  Venus: 'lowest',
  Saturn: 'setting',
};
export const ANGLES: Angle[] = ['highest', 'lowest', 'rising', 'setting'];

/** A body over the Earth: the point it stands straight above. */
export type Over = { body: Body; name: BodyName; lat: number; lon: number; v: V };
export function overhead(list: Body[], at: Date): Over[] {
  const sidereal = localSiderealDegrees(at, 0);
  return list.map((body) => {
    const lon = wrap(body.ra * 15 - sidereal);
    return { body, name: body.name, lat: body.dec, lon, v: vec(body.dec, lon) };
  });
}

/** Points along one of a body's four lines. Highest and lowest are meridians; rising and setting halves of a great circle. */
export function lineOf(o: Over, angle: Angle, slide = 0): { lat: number; lon: number; v: V }[] {
  const lon = o.lon + slide;
  const out: { lat: number; lon: number; v: V }[] = [];
  for (let t = -90; t <= 90; t += 3) {
    let v: V;
    if (angle === 'highest' || angle === 'lowest') v = vec(t, lon + (angle === 'lowest' ? 180 : 0));
    else {
      const side = angle === 'rising' ? 1 : -1;
      const [c, s] = [Math.cos(t * D), Math.sin(t * D)];
      const west: V = [Math.sin(lon * D) * side, -Math.cos(lon * D) * side, 0];
      const north: V = [
        -Math.sin(o.lat * D) * Math.cos(lon * D),
        -Math.sin(o.lat * D) * Math.sin(lon * D),
        Math.cos(o.lat * D),
      ];
      v = [c * west[0] + s * north[0], c * west[1] + s * north[1], c * west[2] + s * north[2]];
    }
    out.push({ lat: Math.asin(clamp(v[2], -1, 1)) / D, lon: Math.atan2(v[1], v[0]) / D, v });
  }
  return out;
}

/** How far a place is from a body's line, in km. */
export function kmTo(o: Over, angle: Angle, place: { lat: number; lon: number }): number {
  const h = wrap(place.lon - o.lon) * D;
  if (angle === 'rising' || angle === 'setting') {
    const alt = Math.asin(clamp(dot(o.v, vec(place.lat, place.lon)), -1, 1)) / D;
    return (angle === 'rising') === Math.sin(h) < 0 ? Math.abs(alt) * KM : Number.POSITIVE_INFINITY;
  }
  const near = angle === 'highest' ? Math.cos(h) > 0 : Math.cos(h) < 0;
  return near ? (Math.abs(Math.asin(Math.cos(place.lat * D) * Math.sin(h))) / D) * KM : Number.POSITIVE_INFINITY;
}

// ---- the camera

export type View = { lat: number; lon: number; tilt: number; r: number; x: number; y: number };
type Screen = { x: number; y: number; z: number };
export class Camera {
  private readonly e: V;
  private readonly n: V;
  private readonly o: V;
  constructor(readonly view: View) {
    const { lat, lon, tilt } = view;
    this.e = [-Math.sin(lon * D), Math.cos(lon * D), 0];
    const o = vec(lat, lon);
    const n: V = [-Math.sin(lat * D) * Math.cos(lon * D), -Math.sin(lat * D) * Math.sin(lon * D), Math.cos(lat * D)];
    const [c, s] = [Math.cos(tilt * D), Math.sin(tilt * D)];
    this.o = [c * o[0] - s * n[0], c * o[1] - s * n[1], c * o[2] - s * n[2]];
    this.n = [c * n[0] + s * o[0], c * n[1] + s * o[1], c * n[2] + s * o[2]];
  }
  /** Where a direction stands on the screen, `far` Earth radii from the Earth's center. */
  at(v: V, far = 1): Screen {
    const { r, x, y } = this.view;
    return { x: x + r * far * dot(v, this.e), y: y - r * far * dot(v, this.n), z: dot(v, this.o) };
  }
  local(v: V): V {
    return [dot(v, this.e), dot(v, this.n), dot(v, this.o)];
  }
  /** The spot under a screen point, or null off the globe. */
  under(px: number, py: number): { lat: number; lon: number } | null {
    const [a, b] = [(px - this.view.x) / this.view.r, (this.view.y - py) / this.view.r];
    const c2 = 1 - a * a - b * b;
    if (c2 < 0) return null;
    const c = Math.sqrt(c2);
    const v: V = [0, 1, 2].map((i) => a * (this.e[i] as number) + b * (this.n[i] as number) + c * (this.o[i] as number)) as V;
    return { lat: Math.asin(clamp(v[2], -1, 1)) / D, lon: Math.atan2(v[1], v[0]) / D };
  }
}

// ---- drawing

type Rgb = [number, number, number];
const OCEAN: [Rgb, Rgb] = [
  [6, 9, 20],
  [27, 66, 118],
];
/** The painted ridges' own blues: near black at night, haze by day. */
const GROUND: [Rgb, Rgb] = [
  [21, 24, 37],
  [92, 108, 134],
];
const HAZE: Rgb = [122, 156, 198];
const SHADE = 132;

/** The sphere lit from the Sun, small and soft, scaled up under a clip: the light on it changes slowly from place to place. */
class Shade {
  private readonly c = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly img: ImageData;
  constructor(private readonly inks: [Rgb, Rgb]) {
    this.c.width = this.c.height = SHADE;
    this.ctx = this.c.getContext('2d') as CanvasRenderingContext2D;
    this.img = this.ctx.createImageData(SHADE, SHADE);
  }
  paint(ctx: CanvasRenderingContext2D, view: View, sun: V | null): void {
    const { data } = this.img;
    const [night, day] = this.inks;
    for (let j = 0, k = 0; j < SHADE; j++)
      for (let i = 0; i < SHADE; i++, k += 4) {
        const a = ((i + 0.5) / SHADE) * 2.04 - 1.02;
        const b = 1.02 - ((j + 0.5) / SHADE) * 2.04;
        const z = Math.sqrt(Math.max(0, 1 - a * a - b * b));
        const up = sun ? a * sun[0] + b * sun[1] + z * sun[2] : -0.2;
        const lit = sun ? smooth(-0.13, 0.2, up) * (0.72 + 0.28 * clamp(up)) : 0.05;
        const rim = (1 - z) ** 3.2 * smooth(-0.12, 0.35, up) * (sun ? 0.62 : 0);
        for (let q = 0; q < 3; q++)
          data[k + q] = mix(mix(night[q] as number, day[q] as number, lit), HAZE[q] as number, rim);
        data[k + 3] = 255;
      }
    this.ctx.putImageData(this.img, 0, 0);
    const s = view.r * 2.04;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.c, view.x - s / 2, view.y - s / 2, s, s);
  }
}
const water = new Shade(OCEAN);
const ground = new Shade(GROUND);

const inside = (ring: (typeof LAND)[number], lat: number, lon: number): boolean => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i] as (typeof ring)[number], ring[j] as (typeof ring)[number]];
    if (a.lat > lat !== b.lat > lat && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon) hit = !hit;
  }
  return hit;
};

/** The land in view as one path. A shore past the edge follows the edge; land covering the far side is turned inside out. */
function landPath(cam: Camera): { fill: Path2D; shore: Path2D } {
  const { x, y, r } = cam.view;
  const [fill, shore] = [new Path2D(), new Path2D()];
  const back = cam.under(x, y);
  const far = back ? { lat: -back.lat, lon: wrap(back.lon + 180) } : null;
  for (const ring of LAND) {
    const pts = ring.map((p) => cam.at(p.v));
    if (!pts.some((p) => p.z > 0)) continue;
    const edge = (p: Screen): number => Math.atan2(p.y - y, p.x - x);
    pts.forEach((p, i) => {
      const prev = pts[i - 1];
      const a = edge(p);
      const [px, py] = p.z < 0 ? [x + Math.cos(a) * r, y + Math.sin(a) * r] : [p.x, p.y];
      if (!prev) fill.moveTo(px, py);
      else if (p.z < 0 && prev.z < 0) {
        const turn = wrap((a - edge(prev)) / D) * D;
        fill.arc(x, y, r, edge(prev), edge(prev) + turn, turn < 0);
      } else fill.lineTo(px, py);
      const [here, before] = [ring[i], ring[i - 1]];
      const was = pts[i - 1];
      if (!was || !here || !before || p.z < 0 || was.z < 0) return;
      if (Math.abs(here.lon) > 179.8 && Math.abs(before.lon) > 179.8) return;
      if (here.lat < -89 || before.lat < -89) return;
      shore.moveTo(was.x, was.y);
      shore.lineTo(p.x, p.y);
    });
    fill.closePath();
    if (far && inside(ring, far.lat, far.lon)) {
      fill.moveTo(x + r, y);
      fill.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  return { fill, shore };
}

const stars = STARS.map(([, ra, dec, mag]) => ({ ra: ra * 15, dec, mag }));

export type Scene = {
  cam: Camera;
  overs: Over[];
  sidereal: number;
  /** The birth time is known, so the Earth's turn and its day and night are too. */
  timed: boolean;
  /** 0 to 1: how much of the space around the Earth shows (it fades as you come down). */
  space: number;
  /** How far the Sun's path has been drawn, 0 to 1, at the opening. */
  traced: number;
  selected: BodyName | null;
  every: boolean;
  /** Half the birth time's range, as degrees of longitude. */
  slide: number;
  lines: number;
  breath: number;
  moon: (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, toward: number, alpha: number) => void;
};
export const RING = 1.4;
/** The latitude nearest `lat` from which the Sun's path stands open as a ring, not edge-on. */
export function openLat(lat: number, lon: number, sidereal: number): number {
  const pole = vec(66.56, 270 - sidereal);
  const tries = Array.from({ length: 91 }, (_, i) => i - 40).sort((a, b) => Math.abs(a - lat) - Math.abs(b - lat));
  return tries.find((t) => Math.abs(Math.asin(clamp(dot(vec(t, lon), pole), -1, 1)) / D) > 19) ?? lat;
}
const ARC = '255 226 180';
const INK = '241 234 217';

function trace(ctx: CanvasRenderingContext2D, cam: Camera, pts: { v: V }[]): void {
  ctx.beginPath();
  let pen = false;
  for (const p of pts) {
    const s = cam.at(p.v);
    if (s.z < 0) pen = false;
    else if (pen) ctx.lineTo(s.x, s.y);
    else {
      ctx.moveTo(s.x, s.y);
      pen = true;
    }
  }
}

function drawPath(ctx: CanvasRenderingContext2D, s: Scene, front: boolean): void {
  const { cam } = s;
  const { r, x, y } = cam.view;
  const end = 360 * s.traced;
  for (let lam = 0; lam < end; lam += 3) {
    const at = (l: number) => {
      const q = eclipticToEquatorial(l, 0);
      return cam.at(vec(q.dec, q.ra * 15 - s.sidereal), RING);
    };
    const [a, b] = [at(lam), at(Math.min(end, lam + 3))];
    if (a.z > 0 !== front) continue;
    const over = Math.hypot(a.x - x, a.y - y) < r;
    ctx.strokeStyle = `rgb(${ARC} / ${(front ? (over ? 0.26 : 0.62) : 0.26) * s.space})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawBody(ctx: CanvasRenderingContext2D, s: Scene, o: Over): void {
  const p = s.cam.at(o.v, RING);
  const lit = s.selected === null || s.selected === o.name;
  const across = p.z > 0 && Math.hypot(p.x - s.cam.view.x, p.y - s.cam.view.y) < s.cam.view.r;
  const alpha = s.space * (p.z > 0 ? 1 : 0.62) * (lit ? 1 : across ? 0.22 : 0.55) * smooth(0.25, 1, s.traced);
  if (o.name === 'Moon') {
    const sun = s.overs.find((b) => b.name === 'Sun') as Over;
    const q = s.cam.at(sun.v, RING);
    s.moon(ctx, p.x, p.y, 8, Math.atan2(q.y - p.y, q.x - p.x), alpha);
  } else {
    const size = o.name === 'Sun' ? 7 : 3;
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size * (o.name === 'Sun' ? 7 : 4.5));
    glow.addColorStop(0, `rgb(255 236 200 / ${(o.name === 'Sun' ? 0.62 : 0.4) * alpha})`);
    glow.addColorStop(1, 'rgb(255 236 200 / 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - 60, p.y - 60, 120, 120);
    ctx.fillStyle = `rgb(255 244 222 / ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.selected === o.name) {
    ctx.strokeStyle = `rgb(${ARC} / ${0.6 * s.space})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawScene(ctx: CanvasRenderingContext2D, s: Scene, width: number, height: number): void {
  const { cam } = s;
  const { x, y, r } = cam.view;
  ctx.clearRect(0, 0, width, height);

  if (s.space > 0.01) {
    for (const star of stars) {
      const p = cam.at(vec(star.dec, star.ra - s.sidereal), 2.1);
      if (p.z > 0 || p.x < 0 || p.x > width || p.y < 0 || p.y > height) continue;
      const edge = smooth(0, 70, Math.min(p.x, width - p.x, p.y, height - p.y));
      ctx.fillStyle = `rgb(${INK} / ${clamp(0.95 - star.mag * 0.14, 0.24, 0.95) * edge * s.space})`;
      const d = clamp(2.2 - star.mag * 0.26, 1, 2.6);
      ctx.fillRect(p.x - d / 2, p.y - d / 2, d, d);
    }
    drawPath(ctx, s, false);
    for (const o of s.overs) if (cam.at(o.v).z <= 0) drawBody(ctx, s, o);
  }

  // The Earth, lit from where the Sun stands.
  const sunV = (s.overs.find((o) => o.name === 'Sun') as Over).v;
  const sun = s.timed ? cam.local(sunV) : null;
  if (s.space > 0.01 && sun) {
    // Air glows only over the lit edge, so its circle leans toward the Sun until the dark side hides it.
    const lean = Math.hypot(sun[0], sun[1]) || 1;
    const [gx, gy] = [x + (sun[0] / lean) * r * 0.1, y - (sun[1] / lean) * r * 0.1];
    const air = ctx.createRadialGradient(gx, gy, r * 0.93, gx, gy, r * 1.09);
    air.addColorStop(0, `rgb(122 156 198 / ${0.42 * s.space * smooth(0.1, 0.9, lean)})`);
    air.addColorStop(1, 'rgb(122 156 198 / 0)');
    ctx.fillStyle = air;
    ctx.beginPath();
    ctx.arc(gx, gy, r * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  water.paint(ctx, cam.view, sun);
  const { fill, shore } = landPath(cam);
  ctx.save();
  ctx.clip(fill, 'evenodd');
  ground.paint(ctx, cam.view, sun);
  ctx.restore();
  ctx.strokeStyle = `rgb(${INK} / 0.2)`;
  ctx.lineWidth = 0.8;
  ctx.stroke(shore);

  if (s.timed) {
    ctx.globalCompositeOperation = 'lighter';
    const big = clamp(r / 230, 0.62, 3);
    for (const c of CITIES) {
      const up = dot(c.v, sunV);
      if (up > 0.02) continue;
      const p = cam.at(c.v);
      if (p.z < 0.04 || p.x < -5 || p.x > width + 5 || p.y < -5 || p.y > height + 5) continue;
      const weight = 1 - (c.rank / CITIES.length) ** 0.5;
      const a = smooth(0.02, -0.14, up) * (0.16 + 0.78 * weight) * smooth(0.04, 0.4, p.z);
      const d = (0.8 + 1.7 * weight ** 2) * big;
      ctx.fillStyle = `rgb(255 207 143 / ${a})`;
      ctx.fillRect(p.x - d / 2, p.y - d / 2, d, d);
      if (weight > 0.82) {
        ctx.fillStyle = `rgb(255 190 120 / ${a * 0.13})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, d * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  if (s.lines > 0.01) {
    if (s.timed && s.slide < 5) {
      if (s.every) {
        ctx.strokeStyle = `rgb(${INK} / ${0.22 * s.lines})`;
        ctx.lineWidth = 0.8;
        for (const o of s.overs)
          for (const angle of ANGLES) {
            if (angle === STRONG[o.name]) continue;
            trace(ctx, cam, lineOf(o, angle));
            ctx.stroke();
          }
      }
      for (const o of s.overs) {
        const on = s.selected === o.name;
        const quiet = s.selected !== null && !on;
        const strength = s.lines * (on ? 1 : quiet ? 0.36 : 0.72);
        const steps = s.slide > 1 ? 15 : 3;
        ctx.lineWidth = Math.max(2.5, ((s.slide * 2) / steps) * D * r * 1.35);
        ctx.strokeStyle = `rgb(${ARC} / ${(s.slide > 1 ? 0.05 : 0.1) * strength * (on ? 1.5 : 1)})`;
        for (let i = 0; i < steps; i++) {
          trace(ctx, cam, lineOf(o, STRONG[o.name], mix(-s.slide, s.slide, i / (steps - 1))));
          ctx.stroke();
        }
        if (s.slide > 1) continue;
        if (on) {
          ctx.lineWidth = 7;
          ctx.strokeStyle = `rgb(${ARC} / ${0.1 + 0.06 * s.breath})`;
          trace(ctx, cam, lineOf(o, STRONG[o.name]));
          ctx.stroke();
        }
        ctx.lineWidth = on ? 1.6 : 1;
        ctx.strokeStyle = `rgb(${ARC} / ${(on ? 0.95 : 0.7) * strength})`;
        trace(ctx, cam, lineOf(o, STRONG[o.name]));
        ctx.stroke();
      }
    } else {
      // With no birth time the Earth turns under them all day: each body's latitude is all that can be drawn.
      for (const o of s.overs) {
        const on = s.selected === o.name;
        const ring = (lat: number) => Array.from({ length: 121 }, (_, i) => ({ v: vec(lat, i * 3) }));
        ctx.setLineDash([2, 4]);
        ctx.lineWidth = on ? 1.4 : 1;
        ctx.strokeStyle = `rgb(${ARC} / ${(on ? 0.9 : s.selected ? 0.24 : 0.5) * s.lines})`;
        trace(ctx, cam, ring(o.lat));
        ctx.stroke();
        ctx.setLineDash([]);
        if (o.name !== 'Moon') continue;
        ctx.lineWidth = 7.3 * D * r;
        ctx.strokeStyle = `rgb(${ARC} / ${0.05 * s.lines})`;
        trace(ctx, cam, ring(o.lat));
        ctx.stroke();
      }
    }
  }
  ctx.restore();
  ctx.strokeStyle = `rgb(${INK} / ${0.16 * s.space})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  if (s.space > 0.01) {
    for (const o of s.overs) {
      const [foot, top] = [cam.at(o.v), cam.at(o.v, RING)];
      if (foot.z <= 0 || !s.timed) continue;
      const on = s.selected === o.name;
      const a = s.space * s.lines * (on ? 0.7 : s.selected ? 0.16 : 0.32);
      ctx.strokeStyle = `rgb(${ARC} / ${a})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(foot.x, foot.y);
      ctx.stroke();
      ctx.fillStyle = `rgb(${ARC} / ${Math.min(1, a * 1.6)})`;
      ctx.beginPath();
      ctx.arc(foot.x, foot.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    drawPath(ctx, s, true);
    for (const o of s.overs) if (cam.at(o.v).z > 0) drawBody(ctx, s, o);
  }
}
