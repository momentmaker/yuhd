import { DEG, dot, type Vec, vecOf } from '../../lib/earth/sphere.ts';
import type { EarthBody } from '../../lib/earth/strong-lines.ts';
import { eclipticToEquatorial } from '../sky/astro.ts';
import { drawMoon } from '../sky/moon.ts';
import { STARS } from '../sky/stars.ts';
import { type Camera, mix, RING, smooth, type View } from './camera.ts';
import { landIn } from './land.ts';
import type { DrawnLine, Scenery, Shown } from './scenery.ts';

/** What changes from one frame to the next, over the same scenery. */
export type Frame = {
  camera: Camera;
  /** 0 to 1: how much of the space round the Earth shows; it fades on the way down to the ground. */
  space: number;
  /** 0 to 1: how much of the Sun's path is drawn, as the globe opens. */
  traced: number;
  /** 0 to 1: how much of the lines shows. */
  lines: number;
  selected: EarthBody | null;
  every: boolean;
  /** 0 to 1: the chosen line's breath. */
  breath: number;
};
export type Size = { width: number; height: number };

type Rgb = readonly [number, number, number];
type Inks = { night: Rgb; day: Rgb };
const OCEAN: Inks = { night: [6, 9, 20], day: [27, 66, 118] };
/** The painted ridges' own blues: near black at night, haze by day. */
const GROUND: Inks = { night: [21, 24, 37], day: [92, 108, 134] };
const HAZE: Rgb = [122, 156, 198];
const ARC = '255 226 180';
const INK = '241 234 217';
const LAMP = '255 207 143';
const FULL = Math.PI * 2;
/** The running stitch of a life's thread: sewn, then under. */
const STITCH = [5, 4];

const SHADE_PX = 132;
/** The shaded picture reaches a hair past the globe's edge, so its rim is never jagged. */
const SHADE_REACH = 1.02;

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('yuhd: this browser has no 2D canvas');
  return ctx;
}

/** A sphere lit by the Sun, worked out small and scaled up: light changes too slowly across the Earth to need more. */
class Shade {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private readonly inks: Inks;

  constructor(inks: Inks) {
    this.inks = inks;
    this.canvas.width = SHADE_PX;
    this.canvas.height = SHADE_PX;
    this.ctx = context(this.canvas);
    this.image = this.ctx.createImageData(SHADE_PX, SHADE_PX);
  }

  /** `sun` is its direction in the picture; null when no hour is known, and the globe is evenly dim. */
  paint(ctx: CanvasRenderingContext2D, view: View, sun: Vec | null): void {
    const { data } = this.image;
    const { night, day } = this.inks;
    const step = (2 * SHADE_REACH) / SHADE_PX;
    for (let row = 0, at = 0; row < SHADE_PX; row++) {
      const b = SHADE_REACH - (row + 0.5) * step;
      for (let column = 0; column < SHADE_PX; column++, at += 4) {
        const a = (column + 0.5) * step - SHADE_REACH;
        const z = Math.sqrt(Math.max(0, 1 - a * a - b * b));
        const up = sun ? a * sun[0] + b * sun[1] + z * sun[2] : 0;
        const lit = sun ? smooth(-0.13, 0.2, up) * (0.72 + 0.28 * Math.max(0, up)) : 0.05;
        const rim = sun ? 0.62 * (1 - z) ** 3.2 * smooth(-0.12, 0.35, up) : 0;
        data[at] = mix(mix(night[0], day[0], lit), HAZE[0], rim);
        data[at + 1] = mix(mix(night[1], day[1], lit), HAZE[1], rim);
        data[at + 2] = mix(mix(night[2], day[2], lit), HAZE[2], rim);
        data[at + 3] = 255;
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
    const side = view.r * 2 * SHADE_REACH;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.canvas, view.x - side / 2, view.y - side / 2, side, side);
  }
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, FULL);
}

function trace(ctx: CanvasRenderingContext2D, camera: Camera, points: readonly Vec[]): void {
  ctx.beginPath();
  let drawing = false;
  for (const v of points) {
    const at = camera.at(v);
    if (at.z < 0) drawing = false;
    else if (drawing) ctx.lineTo(at.x, at.y);
    else {
      ctx.moveTo(at.x, at.y);
      drawing = true;
    }
  }
}

const STAR_DISTANCE = 2.1;
const STAR_DIRECTIONS = STARS.map(([, ra, dec, mag]) => ({ ra: ra * 15, dec, mag }));
const PATH_STEP = 3;
const PATH = Array.from({ length: 360 / PATH_STEP + 1 }, (_, i) => eclipticToEquatorial(i * PATH_STEP, 0));

/** Draws the Earth at a birth: lit as it was, its city lights, the seven bodies circling it and their lines on it. */
export class GlobePainter {
  private readonly water = new Shade(OCEAN);
  private readonly ground = new Shade(GROUND);
  private readonly moonFace: HTMLCanvasElement;
  private stars: { v: Vec; alpha: number; side: number }[] = [];
  private path: Vec[] = [];
  private scenery: Scenery | null = null;

  constructor(moonFace: HTMLCanvasElement) {
    this.moonFace = moonFace;
  }

  setScenery(scenery: Scenery): void {
    this.scenery = scenery;
    this.stars = STAR_DIRECTIONS.map(({ ra, dec, mag }) => ({
      v: vecOf({ lat: dec, lon: ra - scenery.siderealDeg }),
      alpha: Math.min(0.95, Math.max(0.24, 0.95 - mag * 0.14)),
      side: Math.min(2.6, Math.max(1, 2.2 - mag * 0.26)),
    }));
    this.path = PATH.map(({ ra, dec }) => vecOf({ lat: dec, lon: ra * 15 - scenery.siderealDeg }));
  }

  draw(ctx: CanvasRenderingContext2D, frame: Frame, size: Size): void {
    const { scenery } = this;
    ctx.clearRect(0, 0, size.width, size.height);
    if (!scenery) return;
    const { camera, space } = frame;
    const { x, y, r } = camera.view;
    const faces = (shown: Shown): boolean => camera.at(shown.v).z > 0;
    if (space > 0.01) {
      this.drawStars(ctx, frame, size);
      this.drawPath(ctx, frame, false);
      for (const shown of scenery.shown) if (!faces(shown)) this.drawBody(ctx, scenery, frame, shown);
    }
    const sun = scenery.timed && scenery.sun ? camera.local(scenery.sun.v) : null;
    if (space > 0.01 && sun) this.drawAir(ctx, frame, sun);

    ctx.save();
    circle(ctx, x, y, r);
    ctx.clip();
    this.water.paint(ctx, camera.view, sun);
    const { fill, shore } = landIn(camera);
    ctx.save();
    ctx.clip(fill, 'evenodd');
    this.ground.paint(ctx, camera.view, sun);
    ctx.restore();
    ctx.strokeStyle = `rgb(${INK} / 0.2)`;
    ctx.lineWidth = 0.8;
    ctx.stroke(shore);
    if (scenery.timed && scenery.sun) this.drawLights(ctx, scenery, camera, scenery.sun.v, size);
    if (frame.lines > 0.01) this.drawLines(ctx, scenery, frame);
    if (scenery.thread.length > 0) {
      // A life's own thread is sewn in ink: Arc Light and unbroken lines mark only what the sky supplies.
      trace(ctx, camera, scenery.thread);
      ctx.setLineDash(STITCH);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = `rgb(${INK} / ${0.8 * frame.lines})`;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    ctx.strokeStyle = `rgb(${INK} / ${0.16 * space})`;
    ctx.lineWidth = 1;
    circle(ctx, x, y, r);
    ctx.stroke();
    if (space > 0.01) {
      if (scenery.timed) for (const shown of scenery.shown) if (faces(shown)) this.drawThread(ctx, frame, shown);
      this.drawPath(ctx, frame, true);
      for (const shown of scenery.shown) if (faces(shown)) this.drawBody(ctx, scenery, frame, shown);
    }
  }

  private drawStars(ctx: CanvasRenderingContext2D, { camera, space }: Frame, { width, height }: Size): void {
    for (const { v, alpha, side } of this.stars) {
      const at = camera.at(v, STAR_DISTANCE);
      if (at.z > 0 || at.x < 0 || at.x > width || at.y < 0 || at.y > height) continue;
      const inward = smooth(0, 70, Math.min(at.x, width - at.x, at.y, height - at.y));
      ctx.fillStyle = `rgb(${INK} / ${alpha * inward * space})`;
      ctx.fillRect(at.x - side / 2, at.y - side / 2, side, side);
    }
  }

  /** The Sun's path round the Earth: its near half in front of the globe, its far half behind it. */
  private drawPath(ctx: CanvasRenderingContext2D, { camera, space, traced }: Frame, front: boolean): void {
    const { x, y, r } = camera.view;
    ctx.lineWidth = 1;
    const drawn = Math.round((this.path.length - 1) * traced);
    for (let i = 0; i < drawn; i++) {
      const [from, to] = [this.path[i], this.path[i + 1]];
      if (!from || !to) continue;
      const [a, b] = [camera.at(from, RING), camera.at(to, RING)];
      if (a.z > 0 !== front) continue;
      const overGlobe = Math.hypot(a.x - x, a.y - y) < r;
      ctx.strokeStyle = `rgb(${ARC} / ${(front && !overGlobe ? 0.62 : 0.26) * space})`;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  private drawBody(ctx: CanvasRenderingContext2D, scenery: Scenery, frame: Frame, shown: Shown): void {
    const { camera, selected, space, traced } = frame;
    const { x, y, r } = camera.view;
    const at = camera.at(shown.v, RING);
    const chosen = selected === shown.body;
    const across = at.z > 0 && Math.hypot(at.x - x, at.y - y) < r;
    const quiet = selected === null || chosen ? 1 : across ? 0.22 : 0.55;
    const alpha = space * (at.z > 0 ? 1 : 0.62) * quiet * smooth(0.25, 1, traced);
    if (shown.body === 'moon') {
      const sun = scenery.sun ? camera.at(scenery.sun.v, RING) : at;
      const toward = Math.atan2(sun.y - at.y, sun.x - at.x);
      drawMoon(ctx, this.moonFace, at.x, at.y, 8, toward, shown.sky.elongation ?? 90, alpha);
    } else {
      const isSun = shown.body === 'sun';
      const size = isSun ? 7 : 3;
      const reach = size * (isSun ? 7 : 4.5);
      const glow = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, reach);
      glow.addColorStop(0, `rgb(255 236 200 / ${(isSun ? 0.62 : 0.4) * alpha})`);
      glow.addColorStop(1, 'rgb(255 236 200 / 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(at.x - reach, at.y - reach, reach * 2, reach * 2);
      ctx.fillStyle = `rgb(255 244 222 / ${alpha})`;
      circle(ctx, at.x, at.y, size);
      ctx.fill();
    }
    if (!chosen) return;
    ctx.strokeStyle = `rgb(${ARC} / ${0.6 * space})`;
    ctx.lineWidth = 1;
    circle(ctx, at.x, at.y, 14);
    ctx.stroke();
  }

  /** The air glows only past the lit edge, so its circle leans toward the Sun until the dark side hides it. */
  private drawAir(ctx: CanvasRenderingContext2D, { camera, space }: Frame, sun: Vec): void {
    const { x, y, r } = camera.view;
    const lean = Math.hypot(sun[0], sun[1]) || 1;
    const [ax, ay] = [x + (sun[0] / lean) * r * 0.1, y - (sun[1] / lean) * r * 0.1];
    const air = ctx.createRadialGradient(ax, ay, r * 0.93, ax, ay, r * 1.09);
    air.addColorStop(0, `rgb(${HAZE.join(' ')} / ${0.42 * space * smooth(0.1, 0.9, lean)})`);
    air.addColorStop(1, `rgb(${HAZE.join(' ')} / 0)`);
    ctx.fillStyle = air;
    circle(ctx, ax, ay, r * 1.1);
    ctx.fill();
  }

  /** Today's cities, lit where it was night. */
  private drawLights(ctx: CanvasRenderingContext2D, scenery: Scenery, camera: Camera, sun: Vec, size: Size): void {
    const zoom = Math.min(3, Math.max(0.62, camera.view.r / 230));
    const { lights } = scenery;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    lights.forEach((v, rank) => {
      const daylight = dot(v, sun);
      if (daylight > 0.02) return;
      const at = camera.at(v);
      if (at.z < 0.04 || at.x < -5 || at.x > size.width + 5 || at.y < -5 || at.y > size.height + 5) return;
      const weight = 1 - Math.sqrt(rank / lights.length);
      const alpha = smooth(0.02, -0.14, daylight) * (0.16 + 0.78 * weight) * smooth(0.04, 0.4, at.z);
      const side = (0.8 + 1.7 * weight ** 2) * zoom;
      ctx.fillStyle = `rgb(${LAMP} / ${alpha})`;
      ctx.fillRect(at.x - side / 2, at.y - side / 2, side, side);
      if (weight < 0.82) return;
      ctx.fillStyle = `rgb(255 190 120 / ${alpha * 0.13})`;
      circle(ctx, at.x, at.y, side * 2.4);
      ctx.fill();
    });
    ctx.restore();
  }

  private drawLines(ctx: CanvasRenderingContext2D, scenery: Scenery, frame: Frame): void {
    const { camera, selected, lines: shown } = frame;
    if (frame.every) {
      ctx.strokeStyle = `rgb(${INK} / ${0.22 * shown})`;
      ctx.lineWidth = 0.8;
      for (const { points } of scenery.others) {
        trace(
          ctx,
          camera,
          points.map(({ v }) => v),
        );
        ctx.stroke();
      }
    }
    for (const line of scenery.lines) this.drawLine(ctx, scenery, frame, line);
    for (const { body, middle, widthDeg } of scenery.rings) {
      const alpha = selected === body ? 0.9 : selected ? 0.24 : 0.5;
      trace(ctx, camera, middle);
      ctx.setLineDash([2, 4]);
      ctx.lineWidth = selected === body ? 1.4 : 1;
      ctx.strokeStyle = `rgb(${ARC} / ${alpha * shown})`;
      ctx.stroke();
      ctx.setLineDash([]);
      if (widthDeg === 0) continue;
      ctx.lineWidth = widthDeg * DEG * camera.view.r;
      ctx.strokeStyle = `rgb(${ARC} / ${0.05 * shown})`;
      ctx.stroke();
    }
  }

  private drawLine(ctx: CanvasRenderingContext2D, scenery: Scenery, frame: Frame, line: DrawnLine): void {
    const { camera, selected, breath } = frame;
    const chosen = selected === line.body;
    const strength = frame.lines * (chosen ? 1 : selected ? 0.36 : 0.72);
    const reachDeg = scenery.band ? scenery.sweepDeg : 0.63;
    ctx.lineWidth = Math.max(2.5, ((reachDeg * 2) / line.strands.length) * DEG * camera.view.r * 1.35);
    ctx.strokeStyle = `rgb(${ARC} / ${(scenery.band ? 0.05 : 0.1) * strength * (chosen ? 1.5 : 1)})`;
    for (const strand of line.strands) {
      trace(ctx, camera, strand);
      ctx.stroke();
    }
    if (scenery.band) return;
    trace(
      ctx,
      camera,
      line.points.map(({ v }) => v),
    );
    if (chosen) {
      ctx.lineWidth = 7;
      ctx.strokeStyle = `rgb(${ARC} / ${0.1 + 0.06 * breath})`;
      ctx.stroke();
    }
    ctx.lineWidth = chosen ? 1.6 : 1;
    ctx.strokeStyle = `rgb(${ARC} / ${(chosen ? 0.95 : 0.7) * strength})`;
    ctx.stroke();
  }

  /** A thread from a body straight down to the place it stood over. */
  private drawThread(ctx: CanvasRenderingContext2D, frame: Frame, { body, v }: Shown): void {
    const { camera, selected, space, lines } = frame;
    const [foot, top] = [camera.at(v), camera.at(v, RING)];
    const alpha = space * lines * (selected === body ? 0.7 : selected ? 0.16 : 0.32);
    ctx.strokeStyle = `rgb(${ARC} / ${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(foot.x, foot.y);
    ctx.stroke();
    ctx.fillStyle = `rgb(${ARC} / ${Math.min(1, alpha * 1.6)})`;
    circle(ctx, foot.x, foot.y, 1.8);
    ctx.fill();
  }
}
