import {
  type Body,
  type BodyName,
  bodies,
  DEG,
  eclipticToEquatorial,
  galacticToEquatorial,
  horizontal,
  localSiderealDegrees,
  rev,
} from './astro';
import { paintHills } from './hills';
import { MANSION_STARS, NAKSHATRA_STARS } from './lore';
import { activeShowers } from './meteors';
import { drawMoon, moonTexture } from './moon';
import type { Place } from './places';
import { seasonTint } from './season';
import { sigilFor, sigilTargets } from './sigil';
import { FIGURES, STARS } from './stars';
import { GATE_SPAN, GATE_START, GATE_WHEEL, lahiriAyanamsa, NAKSHATRA_SPAN } from './traditions';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Part the lines fully here, not just fade them. */
  strong?: boolean;
}

export interface BodyMark extends Point {
  name: BodyName;
  alt: number;
  az: number;
  body: Body;
}

export type Lore = 'jyotish' | 'human-design' | 'bazi' | null;

export interface LoreLabel extends Point {
  key: string;
  text: string;
  han: boolean;
}

export interface FrameInfo {
  bodies: BodyMark[];
  sun: BodyMark;
  meridianFoot: Point;
  stars: Array<Point & { name: string; alt: number }>;
  /** Points along the visible arc, west to east, for placing its name. */
  arcPoints: Point[];
  meteors: Array<Point & { text: string; alpha: number }>;
  lore: LoreLabel[];
  loreAlpha: number;
  ghosts: Array<Point & { name: BodyName }>;
  sigil: (Point & { size: number; alpha: number }) | null;
  /** 0 at load, 1 once the opening has played. */
  intro: number;
  sunAltitude: number;
  /** 0 at night, 1 in full daylight as shown (after lifting). */
  daylight: number;
}

interface Options {
  reducedMotion: boolean;
  hills: HTMLCanvasElement;
  onFrame: (info: FrameInfo) => void;
}

interface Layout {
  width: number;
  height: number;
  horizonY: number;
  scale: number;
  az0: number;
}

interface SkyPoint {
  ra: number;
  dec: number;
  alpha: number;
  size: number;
  warm: boolean;
}

interface Meteor {
  start: Point;
  dir: Point;
  length: number;
  born: number;
  life: number;
  text: string | null;
}

interface Dust {
  from: Point;
  to: Point;
  delay: number;
  twinkle: number;
}

type Rgb = [number, number, number];

const NAMED_STARS = new Set([
  'Sirius',
  'Canopus',
  'Arcturus',
  'Vega',
  'Capella',
  'Rigel',
  'Procyon',
  'Betelgeuse',
  'Altair',
  'Aldebaran',
  'Antares',
  'Spica',
  'Pollux',
  'Fomalhaut',
  'Deneb',
  'Regulus',
  'Alcyone',
]);
const BREATH_MS = 9600;
const INTRO_MS = 3400;
const SIGIL_MS = 2600;
const TAU = Math.PI * 2;
const NIGHT: Rgb[] = [
  [3, 5, 11],
  [7, 11, 23],
  [18, 22, 40],
  [40, 36, 50],
];
const DAY: Rgb[] = [
  [22, 58, 110],
  [34, 80, 138],
  [60, 108, 164],
  [108, 140, 180],
];

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;
const easeInOut = (t: number): number => {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};
const wrap = (d: number): number => ((d + 540) % 360) - 180;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const css = (c: Rgb, a = 1): string => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function starColor(colorIndex: number): Rgb {
  const stops: Rgb[] = [
    [175, 198, 255],
    [248, 246, 240],
    [255, 216, 164],
    [255, 176, 116],
  ];
  const t = clamp((colorIndex + 0.3) / 2.1) * 3;
  const i = Math.min(2, Math.floor(t));
  return mixRgb(stops[i] as Rgb, stops[i + 1] as Rgb, t - i).map(Math.round) as Rgb;
}

export class SkyRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly deep = document.createElement('canvas');
  private readonly lines = document.createElement('canvas');
  private readonly markLayer = document.createElement('canvas');
  private readonly sprite = document.createElement('canvas');
  private readonly moon = moonTexture();
  private layout: Layout = { width: 0, height: 0, horizonY: 0, scale: 1, az0: 180 };
  private dpr = 1;
  private at = new Date();
  private orientationAt = new Date();
  private place: Place = { name: '', lat: 0, lon: 0, timeZone: 'UTC' };
  private list: Body[] = [];
  private deepKey = '';
  private hillsKey = '';
  private readonly grains: SkyPoint[] = [];
  private readonly blobs: SkyPoint[] = [];
  private readonly field: SkyPoint[] = [];
  private readonly phases = STARS.map((_, i) => [(i * 2.399) % TAU, 0.9 + ((i * 7) % 11) / 9, (i * 1.7) % TAU]);
  private pointer: Point | null = null;
  private lens: Point | null = null;
  private focus: BodyName | null = null;
  private lore: Lore = null;
  private loreAlpha = 0;
  private hiddenLore = new Set<string>();
  private lift = 0;
  private masks: Rect[] = [];
  private natal: Body[] | null = null;
  private trails = new Map<BodyName, Point[]>();
  private trailMode = false;
  private pan = 0;
  private skyFade = 1;
  private meteors: Meteor[] = [];
  private nextMeteor = 0;
  private dust: Dust[] = [];
  private sigilStart = 0;
  private sigilLines: { orbit: Point[]; axis: [Point, Point]; figure: Point[] } | null = null;
  private introStart = 0;
  private raf = 0;
  private running = false;
  private readonly random = seeded(97);

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: Options,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.buildSprite();
    this.buildPoints();
  }

  // ---- public controls

  resize(width: number, height: number, horizonY: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, width < 700 ? 1.75 : 2);
    const was = this.layout;
    if (dpr === this.dpr && width === was.width && height === was.height && horizonY === was.horizonY) return;
    this.dpr = dpr;
    this.layout = { width, height, horizonY, scale: 1, az0: this.facing() };
    for (const c of [this.canvas, this.deep, this.lines, this.markLayer]) {
      c.width = Math.round(width * this.dpr);
      c.height = Math.round(height * this.dpr);
    }
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.frameView();
    this.deepKey = '';
    this.hillsKey = '';
    this.drawOnce();
  }

  setMoment(at: Date, place: Place, orientationAt: Date = at): void {
    this.at = at;
    this.orientationAt = orientationAt;
    this.place = place;
    this.list = bodies(at);
    if (this.trailMode) this.recordTrails();
    else this.frameView();
    this.drawOnce();
  }

  setTrails(on: boolean): void {
    this.trailMode = on;
    if (!on) {
      this.trails.clear();
      this.frameView();
    }
  }

  setSkyFade(value: number): void {
    this.skyFade = value;
    this.drawOnce();
  }

  setPointer(p: Point | null): void {
    this.pointer = p;
  }

  /** Light the scales of one body (its mansion, gate and term), or of every body when null. */
  setFocus(body: BodyName | null): void {
    this.focus = body;
    this.drawOnce();
  }

  /** Show how one tradition draws this same sky. */
  setLore(lore: Lore): void {
    this.lore = lore;
    if (this.options.reducedMotion) this.loreAlpha = lore ? 1 : 0;
    this.drawOnce();
  }

  /** Lore marks the page could not place without overprinting; their rings are not drawn either. */
  setHiddenLore(keys: Set<string>): void {
    this.hiddenLore = keys;
  }

  /** 0 shows the daylight as it is; 1 lifts it away to show the stars behind it. */
  setLift(value: number): void {
    this.lift = clamp(value);
    this.drawOnce();
  }

  /** Boxes the arc and meridian should part around, in stage pixels. */
  setMasks(rects: Rect[]): void {
    this.masks = rects;
  }

  /** Draws a frame now if the loop is not running (reduced motion), so changed masks show at once. */
  redraw(): void {
    this.drawOnce();
  }

  /** The bodies of a kept birth chart, drawn as faint marks on today's arc. */
  setNatal(list: Body[] | null): void {
    this.natal = list;
    this.drawOnce();
  }

  /** Gather stardust into the mark made by these bodies. */
  formSigil(longitudes: readonly number[]): void {
    const { width, horizonY } = this.layout;
    const size = Math.min(280, width * 0.5);
    const sigil = sigilFor(longitudes, size);
    this.sigilLines = sigil;
    this.sigilStart = performance.now();
    const rnd = seeded(31);
    const targets = sigilTargets(sigil, width < 700 ? 320 : 560);
    const center = this.sigilCenter();
    this.dust = targets.map((t) => ({
      from: { x: rnd() * width, y: rnd() * horizonY * 0.95 },
      to: { x: center.x + t.x, y: center.y + t.y },
      delay: rnd() * 0.35,
      twinkle: rnd() * TAU,
    }));
    this.drawOnce();
  }

  clearSigil(): void {
    this.sigilLines = null;
    this.dust = [];
    this.drawOnce();
  }

  /** Look around: drag the sky sideways by a number of pixels. */
  panBy(dx: number): void {
    this.pan = Math.max(-150, Math.min(150, this.pan - dx / this.layout.scale));
    this.frameView();
    this.drawOnce();
  }

  resetPan(): void {
    this.pan = 0;
    this.frameView();
  }

  project(az: number, alt: number): Point {
    const { width, horizonY, scale, az0 } = this.layout;
    return { x: width / 2 + wrap(az - az0) * scale, y: horizonY - alt * scale };
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    if (!this.introStart) this.introStart = performance.now();
    if (this.options.reducedMotion) {
      this.drawOnce();
      return;
    }
    const loop = (t: number): void => {
      if (!this.running) return;
      this.frame(t);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  // ---- view

  private facing(): number {
    return this.place.lat >= 0 ? 180 : 0;
  }

  /**
   * Desktop shows a wide sweep facing the equator. Narrow screens fit the bodies that are up, so nothing clips at
   * the edges, then add the visitor's own panning.
   */
  private frameView(): void {
    const { width } = this.layout;
    if (!width) return;
    if (width >= 600) {
      this.layout.scale = clamp(width / 280, 3.1, 7.2);
      this.layout.az0 = this.facing() + this.pan;
    } else {
      const lst = this.lst();
      const offsets = this.list
        .map((b) => this.altAz(b.ra, b.dec, lst))
        .filter((h) => h.alt > 2)
        .map((h) => wrap(h.az - this.facing()));
      const lo = Math.min(-40, ...offsets);
      const hi = Math.max(40, ...offsets);
      const span = hi - lo + 26;
      this.layout.scale = clamp((width - 24) / span, 1.9, 2.8);
      this.layout.az0 = this.facing() + clamp((lo + hi) / 2, -70, 70) + this.pan;
    }
    this.deepKey = '';
  }

  private sigilCenter(): Point {
    const { width, horizonY } = this.layout;
    const meridian = this.project(this.facing(), 0).x;
    return { x: clamp(meridian, width * 0.3, width * 0.7), y: horizonY * 0.58 };
  }

  private drawOnce(): void {
    if (!this.layout.width) return;
    if (this.options.reducedMotion || !this.running) this.frame(performance.now());
  }

  // ---- setup

  private buildSprite(): void {
    this.sprite.width = 64;
    this.sprite.height = 64;
    const s = this.sprite.getContext('2d');
    if (!s) return;
    const g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(226,220,210,1)');
    g.addColorStop(0.45, 'rgba(226,220,210,.35)');
    g.addColorStop(1, 'rgba(226,220,210,0)');
    s.fillStyle = g;
    s.fillRect(0, 0, 64, 64);
  }

  private buildPoints(): void {
    const rnd = seeded(5);
    const gauss = (): number => {
      let u = 0;
      for (let i = 0; i < 6; i++) u += rnd();
      return u - 3;
    };
    const along = (): { ra: number; dec: number } | null => {
      const l = rnd() * 360;
      const toward = Math.cos(l * DEG) * 0.5 + 0.5;
      if (rnd() > 0.45 + 0.55 * toward) return null;
      const b = gauss() * (rnd() < 0.6 ? 3.4 : 8.5) + (rnd() < 0.2 ? gauss() * 2 : 0);
      return galacticToEquatorial(l, b);
    };
    const small = window.innerWidth < 700;
    for (let n = small ? 9000 : 15000; n > 0; n--) {
      const e = along();
      if (e) this.grains.push({ ...e, alpha: 0.05 + rnd() * 0.17, size: 1, warm: rnd() < 0.5 });
    }
    for (let n = small ? 1100 : 1800; n > 0; n--) {
      const e = along();
      if (e) this.blobs.push({ ...e, alpha: 0.02 + rnd() * 0.04, size: 10 + rnd() * 26, warm: rnd() < 0.5 });
    }
    for (let n = small ? 2600 : 4200; n > 0; n--) {
      const ra = rnd() * 24;
      const dec = Math.asin(rnd() * 2 - 1) / DEG;
      this.field.push({ ra, dec, alpha: 0.16 + rnd() * 0.44, size: 0.35 + rnd() * 0.5, warm: false });
    }
  }

  private lst(): number {
    return localSiderealDegrees(this.orientationAt, this.place.lon);
  }

  private altAz(raHours: number, decDeg: number, lst = this.lst()): { alt: number; az: number } {
    return horizontal(raHours, decDeg, lst, this.place.lat);
  }

  /** Both places a point can appear: in front, and past the zenith behind you. */
  private screen(alt: number, az: number): Point[] {
    const out = [this.project(az, alt)];
    if (alt > 55) {
      const behind = this.project(az + 180, 180 - alt);
      if (behind.y > -40) out.push(behind);
    }
    return out;
  }

  private fade(alt: number): number {
    return clamp((alt + 1) / 14);
  }

  private sunHere(): { alt: number; az: number; lon: number } {
    const sun = bodies(this.orientationAt).find((b) => b.name === 'Sun');
    if (!sun) return { alt: -90, az: 0, lon: 0 };
    return { ...this.altAz(sun.ra, sun.dec), lon: sun.lon };
  }

  /** How much daylight shows, after the visitor's lift. */
  private daylight(sunAlt: number): number {
    return clamp((sunAlt + 8) / 14) * (1 - this.lift);
  }

  // ---- deep layer: sky color, Milky Way, faint stars

  private renderDeep(fast: boolean): void {
    const { width, height, horizonY } = this.layout;
    const lst = this.lst();
    const sun = this.sunHere();
    const day = this.daylight(sun.alt);
    const tint = seasonTint(sun.lon);
    const key = [
      lst.toFixed(2),
      this.place.lat,
      width,
      height,
      sun.alt.toFixed(1),
      fast,
      this.layout.az0.toFixed(1),
      this.layout.scale.toFixed(2),
      this.lift.toFixed(2),
    ].join('|');
    if (key === this.deepKey) return;
    this.deepKey = key;
    this.paintHillsIfNeeded(tint);
    const c = this.deep.getContext('2d');
    if (!c) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const night = NIGHT.map((n, i) => (i === 3 ? mixRgb(n, tint, 0.16) : n));
    const stops = night.map((n, i) => css(mixRgb(n, DAY[i] as Rgb, day)));
    const g = c.createLinearGradient(0, 0, 0, horizonY);
    g.addColorStop(0, stops[0] ?? '#000');
    g.addColorStop(0.55, stops[1] ?? '#000');
    g.addColorStop(0.86, stops[2] ?? '#000');
    g.addColorStop(1, stops[3] ?? '#000');
    c.fillStyle = g;
    c.fillRect(0, 0, width, height);

    if (sun.alt > -16 && sun.alt < 8) {
      const p = this.project(sun.az, 0);
      const glow = c.createRadialGradient(p.x, horizonY, 0, p.x, horizonY, width * 0.5);
      const strength = 0.34 * (1 - Math.abs(sun.alt + 4) / 12) * (1 - this.lift * 0.6);
      const warm = mixRgb([226, 134, 86], tint, 0.35);
      glow.addColorStop(0, css(warm, clamp(strength)));
      glow.addColorStop(1, css(warm, 0));
      c.fillStyle = glow;
      c.fillRect(0, 0, width, horizonY + 40);
    }

    const starFactor = 1 - 0.97 * day;
    if (starFactor < 0.02) return;
    c.globalCompositeOperation = 'lighter';
    const every = fast ? 3 : 1;
    for (let i = 0; i < this.blobs.length; i += every) {
      const b = this.blobs[i] as SkyPoint;
      const h = this.altAz(b.ra, b.dec, lst);
      if (h.alt < -2) continue;
      c.globalAlpha = b.alpha * this.fade(h.alt) * starFactor * (fast ? 2 : 1);
      for (const p of this.screen(h.alt, h.az)) {
        c.drawImage(this.sprite, p.x - b.size, p.y - b.size, b.size * 2, b.size * 2);
      }
    }
    c.globalAlpha = 1;
    for (let i = 0; i < this.grains.length; i += every) {
      const b = this.grains[i] as SkyPoint;
      const h = this.altAz(b.ra, b.dec, lst);
      if (h.alt < 0) continue;
      c.globalAlpha = b.alpha * this.fade(h.alt) * starFactor;
      c.fillStyle = b.warm ? 'rgb(236,220,200)' : 'rgb(200,210,236)';
      for (const p of this.screen(h.alt, h.az)) c.fillRect(p.x, p.y, 1, 1);
    }
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgb(240,236,226)';
    for (let i = 0; i < this.field.length; i += every) {
      const s = this.field[i] as SkyPoint;
      const h = this.altAz(s.ra, s.dec, lst);
      if (h.alt < 0) continue;
      c.globalAlpha = s.alpha * this.fade(h.alt) * starFactor;
      for (const p of this.screen(h.alt, h.az)) {
        c.beginPath();
        c.arc(p.x, p.y, s.size, 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  private paintHillsIfNeeded(tint: Rgb): void {
    const { width, height, horizonY } = this.layout;
    const key = `${width}x${height}|${horizonY}|${tint.join(',')}`;
    if (key === this.hillsKey) return;
    this.hillsKey = key;
    paintHills(this.options.hills, width, height, horizonY, this.dpr, tint);
  }

  // ---- per frame

  private frame(now: number): void {
    const { width, height } = this.layout;
    if (!width) return;
    const ctx = this.ctx;
    const motion = !this.options.reducedMotion;
    const intro = motion ? clamp((now - this.introStart) / INTRO_MS) : 1;
    const introMs = intro * INTRO_MS;
    const breath = motion ? 0.5 - 0.5 * Math.cos((now / BREATH_MS) * TAU) : 0.5;
    const lst = this.lst();
    const sun = this.sunHere();
    const day = this.daylight(sun.alt);
    const starFactor = 1 - 0.97 * day;
    if (motion) this.loreAlpha = mix(this.loreAlpha, this.lore ? 1 : 0, 0.12);

    this.renderDeep(this.trailMode);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = easeOut(introMs / 1800) * this.skyFade;
    ctx.drawImage(this.deep, 0, 0, width, height);
    ctx.globalAlpha = 1;

    if (this.pointer && motion) {
      this.lens = this.lens
        ? { x: mix(this.lens.x, this.pointer.x, 0.14), y: mix(this.lens.y, this.pointer.y, 0.14) }
        : { ...this.pointer };
    } else {
      this.lens = null;
    }

    const lc = this.lines.getContext('2d');
    const marks = this.bodyMarks(lst);
    let arcPoints: Point[] = [];
    let traced = Number.POSITIVE_INFINITY;
    const lore: LoreLabel[] = [];
    if (lc) {
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.clearRect(0, 0, this.lines.width, this.lines.height);
      lc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.drawMeridian(lc, introMs);
      const arc = this.drawEcliptic(lc, lst, introMs, breath, marks);
      arcPoints = arc.points;
      traced = arc.traced;
      if (this.loreAlpha > 0.02) lore.push(...this.drawLore(lc, lst));
      this.applyMasks(lc);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1 - day * 0.35;
      ctx.drawImage(this.lines, 0, 0);
      ctx.globalAlpha = 1;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    const stars = this.drawStars(ctx, lst, now, introMs, starFactor);
    this.drawBodies(ctx, marks, traced, introMs, day);
    const ghosts = this.drawGhosts(ctx, lst);
    const mc = this.markLayer.getContext('2d');
    if (mc && this.sigilLines) {
      mc.setTransform(1, 0, 0, 1, 0, 0);
      mc.clearRect(0, 0, this.markLayer.width, this.markLayer.height);
      mc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.drawSigilLines(mc, now);
      this.applyMasks(mc, true);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(this.markLayer, 0, 0);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    const sigil = this.drawSigilDust(ctx, now);
    const meteors = motion && intro >= 1 && !this.trailMode && day < 0.3 ? this.drawMeteors(ctx, now, lst) : [];

    const sunMark = marks.find((m) => m.name === 'Sun') as BodyMark;
    this.options.onFrame({
      bodies: marks.filter((m) => m.name !== 'Sun'),
      sun: sunMark,
      meridianFoot: this.project(this.facing(), 0),
      stars,
      arcPoints,
      meteors,
      lore,
      loreAlpha: this.loreAlpha,
      ghosts,
      sigil,
      intro,
      sunAltitude: sun.alt,
      daylight: day,
    });
  }

  /** Part the lines behind text: softly for the arc, fully when `everywhere` or the box asks for it. */
  private applyMasks(lc: CanvasRenderingContext2D, everywhere = false): void {
    if (!this.masks.length) return;
    const far = 100_000;
    lc.save();
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'destination-out';
    lc.fillStyle = '#000';
    lc.shadowColor = '#000';
    lc.shadowBlur = 12 * this.dpr;
    lc.shadowOffsetX = far;
    for (const r of this.masks) {
      const full = everywhere || r.strong === true;
      lc.globalAlpha = full ? 1 : 0.5;
      const passes = full ? 2 : 1;
      for (let k = 0; k < passes; k++) {
        lc.fillRect(
          r.left * this.dpr - far,
          r.top * this.dpr,
          (r.right - r.left) * this.dpr,
          (r.bottom - r.top) * this.dpr,
        );
      }
    }
    lc.restore();
  }

  /** The meridian: the mark's axis, standing on the south point (north, south of the equator). */
  private drawMeridian(ctx: CanvasRenderingContext2D, introMs: number): void {
    const { horizonY, scale } = this.layout;
    const foot = this.project(this.facing(), 0);
    const top = Math.max(60, horizonY - 88 * scale);
    const grow = easeOut((introMs - 600) / 1200);
    const head = mix(horizonY, top, grow);
    const g = ctx.createLinearGradient(0, top, 0, horizonY);
    g.addColorStop(0, 'rgba(241,234,217,0)');
    g.addColorStop(0.45, 'rgba(241,234,217,.18)');
    g.addColorStop(1, 'rgba(241,234,217,.38)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(foot.x, horizonY);
    ctx.lineTo(foot.x, head);
    for (let alt = 10; alt <= 80; alt += 10) {
      const y = horizonY - alt * scale;
      if (y < head) break;
      ctx.moveTo(foot.x - 4, y);
      ctx.lineTo(foot.x + 4, y);
    }
    ctx.stroke();
  }

  private eclipticPoint(lam: number, lst: number): Point & { alt: number } {
    const e = eclipticToEquatorial(lam, 0);
    const h = this.altAz(e.ra, e.dec, lst);
    return { ...this.project(h.az, h.alt), alt: h.alt };
  }

  private normalAt(lam: number, lst: number): Point {
    const a = this.eclipticPoint(lam - 0.3, lst);
    const b = this.eclipticPoint(lam + 0.3, lst);
    let nx = -(b.y - a.y);
    let ny = b.x - a.x;
    const n = Math.hypot(nx, ny) || 1;
    nx /= n;
    ny /= n;
    return ny > 0 ? { x: -nx, y: -ny } : { x: nx, y: ny };
  }

  private drawEcliptic(
    ctx: CanvasRenderingContext2D,
    lst: number,
    introMs: number,
    breath: number,
    marks: BodyMark[],
  ): { traced: number; points: Point[] } {
    const pts: Array<Point & { alt: number; lam: number }> = [];
    for (let lam = 0; lam < 360; lam += 0.75) {
      const p = this.eclipticPoint(lam, lst);
      if (p.alt > -1.5) pts.push({ ...p, lam });
    }
    if (pts.length < 2) return { traced: Number.NEGATIVE_INFINITY, points: [] };
    pts.sort((a, b) => a.x - b.x);
    const minX = (pts[0] as Point).x;
    const maxX = (pts.at(-1) as Point).x;
    const traced = mix(minX, maxX, easeOut((introMs - 900) / 1500));
    const shown = pts.filter((p) => p.x <= traced);

    const path = (): void => {
      ctx.beginPath();
      let prev: Point | null = null;
      for (const p of shown) {
        if (prev && Math.abs(p.x - prev.x) <= 60) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
        prev = p;
      }
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    path();
    ctx.strokeStyle = `rgba(255,214,160,${0.035 + 0.035 * breath})`;
    ctx.lineWidth = 22;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,214,160,${0.06 + 0.05 * breath})`;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,226,180,.58)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    const tick = (lam: number, from: number, to: number, alpha: number, width = 1): void => {
      const p = this.eclipticPoint(lam, lst);
      if (p.alt < 1 || p.x > traced) return;
      const n = this.normalAt(lam, lst);
      ctx.strokeStyle = `rgba(255,226,180,${alpha})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p.x + n.x * from, p.y + n.y * from);
      ctx.lineTo(p.x + n.x * to, p.y + n.y * to);
      ctx.stroke();
    };
    const aya = lahiriAyanamsa(this.at);
    for (let k = 0; k < 27; k++) tick(aya + k * NAKSHATRA_SPAN, 4, 13, 0.6);
    for (let k = 0; k < 64; k++) tick(GATE_START + k * GATE_SPAN, -2.5, 2.5, 0.48, 0.8);
    for (let k = 0; k < 24; k++) tick(k * 15, -4, -11, 0.6);

    if (!this.trailMode) this.drawSpans(ctx, lst, traced, marks, aya);

    const points = pts.filter((p) => p.alt > 10 && p.x <= traced).filter((_, i) => i % 2 === 0);
    return { traced, points };
  }

  /**
   * Where a body sits, its mansion, gate and solar term light up as thin measured spans on their own scales:
   * the mansion on the outer ticks, the gate on the arc, the term on the inner ticks. Spans part around bodies.
   */
  private drawSpans(ctx: CanvasRenderingContext2D, lst: number, traced: number, marks: BodyMark[], aya: number): void {
    const keepClear = marks.filter((m) => m.alt > -1).map((m) => ({ x: m.x, y: m.y, r: m.name === 'Moon' ? 26 : 10 }));
    const span = (start: number, width: number, off: number, alpha: number, lineWidth: number): void => {
      ctx.strokeStyle = `rgba(255,232,196,${alpha})`;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      let drawing = false;
      for (let lam = start; lam <= start + width + 0.001; lam += 0.25) {
        const p = this.eclipticPoint(lam, lst);
        const n = this.normalAt(lam, lst);
        const x = p.x + n.x * off;
        const y = p.y + n.y * off;
        const blocked = p.alt < 0 || p.x > traced || keepClear.some((k) => Math.hypot(x - k.x, y - k.y) < k.r);
        if (blocked) {
          drawing = false;
          continue;
        }
        if (drawing) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        drawing = true;
      }
      ctx.stroke();
    };
    for (const b of this.list) {
      const chosen = this.focus === null ? b.name !== 'Sun' : b.name === this.focus;
      if (!chosen) continue;
      const alpha = this.focus === null ? 0.55 : 0.95;
      const nakStart = aya + Math.floor(rev(b.lon - aya) / NAKSHATRA_SPAN) * NAKSHATRA_SPAN;
      span(nakStart, NAKSHATRA_SPAN, 13, alpha, 1.4);
      const gateStart = GATE_START + Math.floor(rev(b.lon - GATE_START) / GATE_SPAN) * GATE_SPAN;
      span(gateStart, GATE_SPAN, 0, alpha, 2);
      if (b.name === 'Sun') span(Math.floor(rev(b.lon) / 15) * 15, 15, -11, alpha, 1.4);
    }
  }

  /** The same stars as another tradition draws them: junction stars, lunar mansions, or the gate numbers. */
  private drawLore(ctx: CanvasRenderingContext2D, lst: number): LoreLabel[] {
    const labels: LoreLabel[] = [];
    const a = this.loreAlpha;
    ctx.save();
    ctx.strokeStyle = `rgba(255,226,180,${0.75 * a})`;
    ctx.lineWidth = 1;
    if (this.lore === 'jyotish' || this.lore === 'bazi') {
      const set = this.lore === 'jyotish' ? NAKSHATRA_STARS : MANSION_STARS;
      let prev: Point | null = null;
      for (const s of set) {
        const h = this.altAz(s.raHours, s.decDeg, lst);
        if (h.alt < 2) {
          prev = null;
          continue;
        }
        const p = this.project(h.az, h.alt);
        const key = `${this.lore}-${s.name}`;
        if (!this.hiddenLore.has(key)) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7, 0, TAU);
          ctx.stroke();
        }
        if (this.lore === 'bazi' && prev && Math.abs(prev.x - p.x) < 260) {
          ctx.save();
          ctx.strokeStyle = `rgba(255,226,180,${0.25 * a})`;
          ctx.setLineDash([2, 4]);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          ctx.restore();
        }
        prev = p;
        labels.push({ key, text: s.name, han: this.lore === 'bazi', x: p.x, y: p.y });
      }
    } else if (this.lore === 'human-design') {
      GATE_WHEEL.forEach((gate, i) => {
        const lam = GATE_START + (i + 0.5) * GATE_SPAN;
        const p = this.eclipticPoint(lam, lst);
        if (p.alt < 3) return;
        const n = this.normalAt(lam, lst);
        labels.push({ key: `gate-${gate}`, text: String(gate), han: false, x: p.x - n.x * 22, y: p.y - n.y * 22 });
      });
    }
    ctx.restore();
    return labels;
  }

  private bend(p: Point): { p: Point; gain: number } {
    if (!this.lens) return { p, gain: 1 };
    const dx = p.x - this.lens.x;
    const dy = p.y - this.lens.y;
    const d = Math.hypot(dx, dy);
    if (d > 260 || d < 0.01) return { p, gain: 1 };
    const theta = 26;
    const bent = (d + Math.sqrt(d * d + 4 * theta * theta)) / 2;
    const fall = clamp((260 - d) / 100);
    const r = mix(d, bent, fall);
    return {
      p: { x: this.lens.x + (dx / d) * r, y: this.lens.y + (dy / d) * r },
      gain: 1 + 0.7 * Math.exp(-d / 45) * fall,
    };
  }

  private drawStars(
    ctx: CanvasRenderingContext2D,
    lst: number,
    now: number,
    introMs: number,
    starFactor: number,
  ): Array<Point & { name: string; alt: number }> {
    const named: Array<Point & { name: string; alt: number }> = [];
    const motion = !this.options.reducedMotion;
    const t = now / 1000;
    const at = (name: string): Point | null => {
      const s = STARS.find((x) => x[0] === name);
      if (!s) return null;
      const h = this.altAz(s[1], s[2], lst);
      return h.alt > 0 ? (this.screen(h.alt, h.az)[0] as Point) : null;
    };
    const figures = easeOut((introMs - 2200) / 1000) * this.skyFade * (1 - this.loreAlpha) * starFactor;
    if (figures > 0.01) {
      ctx.strokeStyle = `rgba(241,234,217,${0.07 * figures})`;
      ctx.lineWidth = 0.7;
      for (const [a, b] of FIGURES) {
        const pa = at(a);
        const pb = at(b);
        if (!pa || !pb || Math.abs(pa.x - pb.x) > 200) continue;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      }
    }

    STARS.forEach(([name, ra, dec, mag, colorIndex], i) => {
      const h = this.altAz(ra, dec, lst);
      if (h.alt < 0) return;
      const appear = easeOut((introMs - 150 - ((mag + 1.5) / 6) * 1300) / 700);
      if (appear <= 0) return;
      const [r, g, b] = starColor(colorIndex);
      const [p1, w, p2] = this.phases[i] as number[];
      const depth = 0.1 + 0.55 * clamp((28 - h.alt) / 28);
      const flicker = motion
        ? 1 -
          depth *
            (0.5 + 0.5 * Math.sin(t * 2.6 * (w ?? 1) + (p1 ?? 0))) *
            (0.55 + 0.45 * Math.sin(t * 7.3 * (w ?? 1) + (p2 ?? 0)))
        : 1;
      const visible = mag < 1.5 ? Math.max(starFactor, 0.12) : starFactor;
      const base = this.fade(h.alt) * appear * visible * this.skyFade;
      const rad = Math.max(0.75, 3 - 0.6 * mag);
      for (const raw of this.screen(h.alt, h.az)) {
        const { p, gain } = this.bend(raw);
        const alpha = clamp(base * flicker * gain);
        if (alpha < 0.01) continue;
        if (mag < 1.7) {
          const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad * 6);
          halo.addColorStop(0, `rgba(${r},${g},${b},${0.3 * alpha})`);
          halo.addColorStop(1, `rgba(${r},${g},${b},0)`);
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad * 6, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rad * (0.92 + 0.08 * flicker), 0, TAU);
        ctx.fill();
      }
      if (NAMED_STARS.has(name) && h.alt > 6 && starFactor > 0.4) {
        const p = this.screen(h.alt, h.az)[0] as Point;
        named.push({ ...p, name: name === 'Alcyone' ? 'Pleiades' : name, alt: h.alt });
      }
    });
    return named;
  }

  private recordTrails(): void {
    const lst = this.lst();
    for (const b of this.list) {
      if (b.name === 'Sun') continue;
      const h = this.altAz(b.ra, b.dec, lst);
      const trail = this.trails.get(b.name) ?? [];
      trail.push(this.project(h.az, h.alt));
      if (trail.length > 26) trail.shift();
      this.trails.set(b.name, trail);
    }
  }

  private bodyMarks(lst: number): BodyMark[] {
    return this.list.map((b) => {
      const h = this.altAz(b.ra, b.dec, lst);
      return { ...this.project(h.az, h.alt), name: b.name, alt: h.alt, az: h.az, body: b };
    });
  }

  private drawBodies(
    ctx: CanvasRenderingContext2D,
    marks: BodyMark[],
    traced: number,
    introMs: number,
    day: number,
  ): void {
    const sun = marks.find((m) => m.name === 'Sun');
    for (const m of marks) {
      if (m.alt < -0.5) continue;
      const ignite = this.trailMode ? 1 : m.x <= traced ? easeOut((introMs - 1300) / 600) : 0;
      if (ignite <= 0) continue;
      const trail = this.trailMode ? this.trails.get(m.name) : undefined;
      if (trail && trail.length > 1) {
        trail.forEach((q, k) => {
          ctx.fillStyle = `rgba(255,236,206,${(0.5 * k) / trail.length})`;
          ctx.beginPath();
          ctx.arc(q.x, q.y, 1.4, 0, TAU);
          ctx.fill();
        });
      }
      const dim = this.focus && this.focus !== m.name ? 0.6 : 1;
      if (m.name === 'Moon' && sun) {
        const r = this.layout.width < 700 ? 13 : 17;
        drawMoon(
          ctx,
          this.moon,
          m.x,
          m.y,
          r,
          Math.atan2(sun.y - m.y, sun.x - m.x),
          m.body.elongation ?? 90,
          ignite * dim,
        );
      } else if (m.name === 'Sun') {
        const glowR = 60 + 90 * day;
        const glow = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, glowR);
        glow.addColorStop(0, `rgba(255,236,190,${0.8 * ignite})`);
        glow.addColorStop(1, 'rgba(255,236,190,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(m.x, m.y, glowR, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(255,248,232,${ignite})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 9, 0, TAU);
        ctx.fill();
      } else {
        const visible = m.name === 'Venus' || m.name === 'Jupiter' ? Math.max(1 - day, 0.45) : 1 - day * 0.9;
        const a = ignite * dim * visible;
        const glow = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 20);
        glow.addColorStop(0, `rgba(255,232,196,${0.55 * a})`);
        glow.addColorStop(1, 'rgba(255,232,196,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 20, 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(255,240,212,${a})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 3.8, 0, TAU);
        ctx.fill();
      }
    }
  }

  /** A kept birth chart's bodies, as hollow marks where they sit on today's arc. */
  private drawGhosts(ctx: CanvasRenderingContext2D, lst: number): Array<Point & { name: BodyName }> {
    if (!this.natal || this.trailMode) return [];
    const out: Array<Point & { name: BodyName }> = [];
    ctx.save();
    ctx.strokeStyle = 'rgba(255,226,180,.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2.5]);
    for (const b of this.natal) {
      const p = this.eclipticPoint(b.lon, lst);
      if (p.alt < 1) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, TAU);
      ctx.stroke();
      out.push({ x: p.x, y: p.y, name: b.name });
    }
    ctx.restore();
    return out;
  }

  private sigilProgress(now: number): number {
    return this.options.reducedMotion ? 1.2 : (now - this.sigilStart) / SIGIL_MS;
  }

  /** Stardust drifting in to settle on the mark. */
  private drawSigilDust(ctx: CanvasRenderingContext2D, now: number): (Point & { size: number; alpha: number }) | null {
    if (!this.sigilLines) return null;
    const u = this.sigilProgress(now);
    if (!this.options.reducedMotion) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const d of this.dust) {
        const k = easeInOut((u - d.delay) / (1 - 0.35));
        const settle = clamp((u - 1) / 0.4);
        const x = mix(d.from.x, d.to.x, k);
        const y = mix(d.from.y, d.to.y, k) - Math.sin(k * Math.PI) * 30;
        const underText = settle > 0 && this.masks.some((m) => x > m.left && x < m.right && y > m.top && y < m.bottom);
        const a =
          (0.3 + 0.5 * k) * (1 - settle * (underText ? 1 : 0.6)) * (0.75 + 0.25 * Math.sin(now / 400 + d.twinkle));
        ctx.fillStyle = `rgba(255,240,214,${a})`;
        ctx.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
      }
      ctx.restore();
    }
    return { ...this.sigilCenter(), size: Math.min(280, this.layout.width * 0.5), alpha: easeOut((u - 0.85) / 0.4) };
  }

  /** The mark's lines, drawn with the arc and meridian so they part around text the same way. */
  private drawSigilLines(ctx: CanvasRenderingContext2D, now: number): void {
    const lines = this.sigilLines;
    if (!lines) return;
    const show = easeOut((this.sigilProgress(now) - 0.85) / 0.4);
    if (show <= 0) return;
    const center = this.sigilCenter();
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.strokeStyle = `rgba(255,232,196,${0.55 * show})`;
    ctx.lineWidth = 1;
    const stroke = (pts: Point[], close = false): void => {
      ctx.beginPath();
      for (const [i, p] of pts.entries()) {
        if (i) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      }
      if (close) ctx.closePath();
      ctx.stroke();
    };
    stroke(lines.orbit);
    stroke([...lines.axis]);
    ctx.strokeStyle = `rgba(255,236,206,${0.85 * show})`;
    ctx.lineWidth = 1.3;
    stroke(lines.figure, true);
    ctx.fillStyle = `rgba(255,244,226,${show})`;
    for (const p of lines.figure) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMeteors(
    ctx: CanvasRenderingContext2D,
    now: number,
    lst: number,
  ): Array<Point & { text: string; alpha: number }> {
    const showers = activeShowers(this.at);
    const rate = 1 / 38 + showers.reduce((s, a) => s + a.strength / 16, 0);
    if (!this.nextMeteor) this.nextMeteor = now + 4000 + this.random() * 6000;
    if (now >= this.nextMeteor) {
      this.spawnMeteor(now, showers, lst);
      this.nextMeteor = now + (-Math.log(1 - this.random()) / rate) * 1000;
    }
    const labels: Array<Point & { text: string; alpha: number }> = [];
    this.meteors = this.meteors.filter((m) => now - m.born < m.life + 2600);
    for (const m of this.meteors) {
      const age = (now - m.born) / m.life;
      if (age <= 1) {
        const head = { x: m.start.x + m.dir.x * m.length * age, y: m.start.y + m.dir.y * m.length * age };
        const tailLen = m.length * 0.45 * Math.min(1, age * 3);
        const tail = { x: head.x - m.dir.x * tailLen, y: head.y - m.dir.y * tailLen };
        const fade = Math.sin(Math.PI * age);
        const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        g.addColorStop(0, 'rgba(255,244,226,0)');
        g.addColorStop(1, `rgba(255,248,236,${0.9 * fade})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(head.x, head.y);
        ctx.stroke();
      }
      if (m.text) {
        const end = { x: m.start.x + m.dir.x * m.length, y: m.start.y + m.dir.y * m.length };
        const since = now - m.born - m.life * 0.4;
        labels.push({
          ...end,
          text: m.text,
          alpha: clamp(since / 300) * clamp((m.life + 2600 - (now - m.born)) / 800),
        });
      }
    }
    return labels;
  }

  private spawnMeteor(now: number, showers: ReturnType<typeof activeShowers>, lst: number): void {
    const { width, horizonY } = this.layout;
    const total = showers.reduce((s, a) => s + a.strength, 0);
    const pick = this.random() * (total + 0.6);
    let acc = 0;
    let chosen: (typeof showers)[number] | null = null;
    for (const a of showers) {
      acc += a.strength;
      if (pick < acc) {
        chosen = a;
        break;
      }
    }
    let start: Point = { x: this.random() * width, y: 40 + this.random() * (horizonY * 0.5) };
    let dir: Point = { x: this.random() < 0.5 ? -0.8 : 0.8, y: 0.6 };
    let text: string | null = null;
    if (chosen) {
      const h = this.altAz(chosen.shower.raHours, chosen.shower.decDeg, lst);
      if (h.alt > 5) {
        const radiant = this.project(h.az, h.alt);
        const angle = this.random() * TAU;
        const away = 60 + this.random() * 260;
        start = { x: radiant.x + Math.cos(angle) * away, y: radiant.y + Math.sin(angle) * away };
        dir = { x: Math.cos(angle), y: Math.sin(angle) };
        text = chosen.shower.member;
      }
    }
    const n = Math.hypot(dir.x, dir.y) || 1;
    if (start.y > horizonY - 60 || start.x < 0 || start.x > width) return;
    this.meteors.push({
      start,
      dir: { x: dir.x / n, y: dir.y / n },
      length: 90 + this.random() * 140,
      born: now,
      life: 520 + this.random() * 380,
      text,
    });
  }
}
