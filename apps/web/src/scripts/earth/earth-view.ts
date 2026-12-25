import type { Belonging, PlaceSlot } from '../../lib/earth/belonging.ts';
import type { Earth, EarthPlace } from '../../lib/earth/earth-session.ts';
import { earthBodyName, lineName } from '../../lib/earth/line-words.ts';
import { clamp, DEG, type GeoPoint, kmBetween, vecOf, wrapLon } from '../../lib/earth/sphere.ts';
import { type EarthBody, kmToLine } from '../../lib/earth/strong-lines.ts';
import { isSamePlace } from '../../lib/reading/menu.ts';
import { moonTexture } from '../sky/moon.ts';
import { type BodyMark, type FrameInfo, SkyRenderer } from '../sky/sky-renderer.ts';
import { Camera, facingRing, mix, RING, smooth, type View } from './camera.ts';
import { GlobePainter } from './draw.ts';
import { type Label, LabelLayer } from './labels.ts';
import { type Scenery, sceneryOf } from './scenery.ts';

/** What a tap on the picture landed on. */
export type EarthHit = { kind: 'body' | 'line'; body: EarthBody } | { kind: 'place'; key: PlaceSlot };
export type EarthCanvases = { globe: HTMLCanvasElement; sky: HTMLCanvasElement; hills: HTMLCanvasElement };
type Options = {
  still: boolean;
  onhit: (hit: EarthHit | null) => void;
  /** The globe has come to rest, facing this place. */
  onrest: (facing: GeoPoint) => void;
};

type Ease = (share: number) => number;
const inOut: Ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
const gentle: Ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const outward: Ease = (u) => 1 - (1 - u) ** 3;

const STEEPEST_LAT = 62;
const TALLEST = 520;
const NARROW = 500;
/** How near a tap must come: to a body in pixels, to a marked place or a line on the ground in km. */
const BODY_PX = 20;
const PLACE_KM = 550;
const LINE_KM = 480;
/** Turning a globe's radius of pixels turns the Earth this far. */
const DRAG_DEG = 58;
const HOUR_MS = 3_600_000;
const SIDEREAL_DEG_PER_HOUR = 15.041;
const NAMED_CITIES = 4;
const BREATH_FRAME_MS = 40;

/** Leans the eye toward the equator, so a far northern place doesn't hide the rest of the Earth. */
const eased = (at: GeoPoint, share = 0.6): GeoPoint => ({ lat: at.lat * share, lon: at.lon });

/**
 * The globe on the page: turned by hand or to what was chosen, and left for the ground of a place, where the home page's
 * own sky shows the birth moment from there. It draws only when something has changed, and nothing at all when hidden.
 */
export class EarthView {
  private readonly stage: HTMLElement;
  private readonly canvases: EarthCanvases;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly still: boolean;
  private readonly onhit: Options['onhit'];
  private readonly onrest: Options['onrest'];
  private readonly painter: GlobePainter;
  private readonly names: LabelLayer;
  private readonly sky: SkyRenderer;
  private readonly listeners = new AbortController();
  private readonly sight: IntersectionObserver;

  private size = { width: 0, height: 0, r: 0, horizon: 0 };
  private birth: Earth | null = null;
  private scenery: Scenery | null = null;
  private look: GeoPoint = { lat: 12, lon: 0 };
  /** 0 at the globe, 1 standing on the ground. */
  private down = 0;
  private traced = 1;
  private lines = 1;
  private selected: EarthBody | null = null;
  private every = false;
  private standing: EarthPlace | null = null;
  private skyFrom: EarthPlace | null = null;
  private move = 0;
  private skyMove = 0;
  private frame = 0;
  private painted = 0;
  private stale = false;
  private inSight = false;
  private opening = false;
  private drag: { x: number; y: number; from: GeoPoint; moved: boolean; speed: number; at: number } | null = null;

  constructor(stage: HTMLElement, canvases: EarthCanvases, names: HTMLElement, options: Options) {
    this.stage = stage;
    this.canvases = canvases;
    this.still = options.still;
    this.onhit = options.onhit;
    this.onrest = options.onrest;
    const ctx = canvases.globe.getContext('2d');
    if (!ctx) throw new Error('yuhd: this browser has no 2D canvas');
    this.ctx = ctx;
    this.painter = new GlobePainter(moonTexture(96));
    this.names = new LabelLayer(names);
    this.sky = new SkyRenderer(canvases.sky, {
      reducedMotion: this.still,
      hills: canvases.hills,
      onFrame: (info) => this.nameSky(info),
    });
    this.sight = new IntersectionObserver((entries) => this.seen(entries.at(-1)?.isIntersecting ?? false));
    this.sight.observe(stage);
    this.listen();
  }

  /** Off the screen nothing moves: the breath and the sky from there wait until the picture is seen again. */
  private seen(inSight: boolean): void {
    this.inSight = inSight;
    if (inSight) this.redraw();
    if (!this.standing) return;
    if (inSight) this.sky.start();
    else this.sky.stop();
  }

  /** Fits the picture to the page's width; its height, for the page to keep room for. */
  resize(width: number): number {
    const height = Math.round(Math.min(TALLEST, width * (width < NARROW ? 1.02 : 0.73)));
    if (width === 0 || (width === this.size.width && height === this.size.height)) return height;
    const horizon = Math.round(height * 0.8);
    this.size = { width, height, r: Math.min(width * 0.33, height * 0.35), horizon };
    const density = Math.min(devicePixelRatio || 1, 2);
    this.canvases.globe.width = Math.round(width * density);
    this.canvases.globe.height = Math.round(height * density);
    this.names.clear();
    this.sky.resize(width, height, horizon);
    this.redraw();
    return height;
  }

  /** Shows a birth. `open` plays its opening: the Earth turns in, the Sun's path is drawn and the lines come up. */
  async show(birth: Earth, open: boolean): Promise<void> {
    const first = this.birth === null || this.birth.at.getTime() !== birth.at.getTime();
    this.birth = birth;
    const home = birth.places.find(({ key }) => key === 'home');
    const life = birth.life.length > 0 ? [...birth.places.slice(0, 1), ...birth.life, ...(home ? [home] : [])] : [];
    this.scenery = sceneryOf(birth.at, birth.belonging, birth.lights, life);
    this.painter.setScenery(this.scenery);
    if (!first) {
      this.redraw();
      return;
    }
    const born = birth.places[0] ?? { lat: 0, lon: 0 };
    const lon = wrapLon(born.lon - 24);
    const to = { lat: facingRing(eased(born).lat, lon, this.scenery.siderealDeg), lon };
    if (this.still || !open) {
      this.look = to;
      this.traced = 1;
      this.lines = 1;
      this.redraw();
      this.onrest(to);
      return;
    }
    this.traced = 0;
    this.lines = 0;
    this.opening = true;
    const played = await this.animate(
      2600,
      (e) => {
        this.look = { lat: mix(-8, to.lat, e), lon: wrapLon(to.lon - 130 * (1 - e)) };
        this.traced = clamp(e * 1.15);
        this.lines = smooth(0.62, 1, e);
      },
      outward,
    );
    if (played) this.opening = false;
  }

  /** Lights one body's line and turns the Earth to it, or lets it go; `turn` is off for a line tapped where it is. */
  async choose(body: EarthBody | null, turn = true): Promise<void> {
    this.selected = body;
    this.finishOpening();
    this.redraw();
    const line = this.birth?.belonging.lines.find((l) => l.body === body);
    const drawn = this.scenery?.lines.find((l) => l.body === body);
    if (!turn || !line || !drawn || this.standing) return;
    const city = line.cities[0]?.lat ?? 25;
    const wanted = city * 0.6;
    const at = drawn.points.reduce((best, p) => (Math.abs(p.lat - wanted) < Math.abs(best.lat - wanted) ? p : best));
    await this.lookTo({ lat: facingRing(wanted, at.lon, this.scenery?.siderealDeg ?? 0), lon: at.lon });
  }

  showEvery(on: boolean): void {
    this.every = on;
    this.redraw();
  }

  async lookTo(to: GeoPoint, ms = 1100): Promise<void> {
    const from = this.look;
    const turn = wrapLon(to.lon - from.lon);
    const lat = clamp(to.lat, -STEEPEST_LAT, STEEPEST_LAT);
    const far = Math.hypot(turn, lat - from.lat);
    await this.animate(far < 2 ? 0 : ms * clamp(0.5 + far / 160, 0.5, 1.35), (e) => {
      this.look = { lat: mix(from.lat, lat, e), lon: wrapLon(from.lon + turn * e) };
    });
  }

  /** Turns to a place as it is added to the sentence. */
  async lookAtPlace(at: GeoPoint): Promise<void> {
    if (this.standing) return;
    this.finishOpening();
    await this.lookTo(eased(at));
  }

  turnBy(lat: number, lon: number): void {
    if (this.standing) return;
    this.finishOpening();
    void this.lookTo({ lat: this.look.lat + lat, lon: this.look.lon + lon }, 260);
  }

  /** Down to the ground of a place, where the birth moment's sky is; from another place, the sky turns to this one. */
  async stand(place: EarthPlace): Promise<void> {
    const wasStanding = this.standing !== null && this.down > 0.9;
    this.standing = place;
    this.finishOpening();
    if (wasStanding) {
      this.look = { lat: place.lat, lon: place.lon };
      await this.turnSky(place, 2200);
      return;
    }
    await this.turnSky(place, 0);
    this.sky.start();
    const from = this.look;
    const turn = wrapLon(place.lon - from.lon);
    const over = await this.animate(this.down > 0 ? 0 : 700, (e) => {
      this.look = { lat: mix(from.lat, place.lat, e), lon: wrapLon(from.lon + turn * e) };
    });
    if (!over) return;
    const start = this.down;
    await this.animate(
      1900 * (1 - start),
      (e) => {
        this.down = mix(start, 1, e);
      },
      gentle,
    );
    this.sky.redraw();
  }

  async rise(): Promise<void> {
    const place = this.standing;
    if (!place) return;
    this.standing = null;
    const start = this.down;
    const up = await this.animate(1500 * start, (e) => {
      this.down = start * (1 - e);
    });
    if (!up) return;
    this.sky.stop();
    const lat = facingRing(clamp(place.lat, -30, 30), place.lon, this.scenery?.siderealDeg ?? 0);
    await this.lookTo({ lat, lon: place.lon }, 500);
  }

  /** Takes the daylight off the sky from there, to show the stars behind it. */
  lift(on: boolean): void {
    this.sky.setLift(on ? 1 : 0);
  }

  destroy(): void {
    this.listeners.abort();
    this.move += 1;
    this.skyMove += 1;
    cancelAnimationFrame(this.frame);
    this.sky.stop();
    this.sight.disconnect();
  }

  /** What a finger or a key asked for is answered at once: an opening still playing shows its end. */
  private finishOpening(): void {
    if (!this.opening) return;
    this.opening = false;
    this.move += 1;
    this.traced = 1;
    this.lines = 1;
  }

  /** Runs a movement; false when another took its place before it ended. */
  private animate(ms: number, frame: (eased: number) => void, ease: Ease = inOut): Promise<boolean> {
    this.move += 1;
    const mine = this.move;
    if (this.still || ms <= 0) {
      frame(1);
      this.redraw();
      this.onrest(this.look);
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      let began = 0;
      const step = (now: number): void => {
        if (mine !== this.move) {
          resolve(false);
          return;
        }
        began ||= now;
        const share = clamp((now - began) / ms);
        frame(ease(share));
        this.redraw();
        if (share < 1) {
          requestAnimationFrame(step);
          return;
        }
        this.onrest(this.look);
        resolve(true);
      };
      requestAnimationFrame(step);
    });
  }

  /** The birth moment stands still while the sky turns from one place's to another's. */
  private turnSky(place: EarthPlace, ms: number): Promise<void> {
    const { birth } = this;
    if (!birth) return Promise.resolve();
    const from = this.skyFrom ?? place;
    this.skyFrom = place;
    this.skyMove += 1;
    const mine = this.skyMove;
    const to = { name: place.name, lat: place.lat, lon: place.lon, timeZone: place.timeZone };
    const settle = (): void => {
      this.sky.setTrails(false);
      this.sky.setSkyFade(1);
      this.sky.setMoment(birth.at, to);
    };
    if (this.still || ms === 0) {
      settle();
      return Promise.resolve();
    }
    const apart = wrapLon(place.lon - from.lon);
    // Across the equator the sky turns to face the other way, so it fades out and in instead of sweeping.
    const turnsRound = from.lat >= 0 !== place.lat >= 0;
    this.sky.setTrails(true);
    return new Promise((resolve) => {
      let began = 0;
      const step = (now: number): void => {
        if (mine !== this.skyMove) {
          resolve();
          return;
        }
        began ||= now;
        const share = clamp((now - began) / ms);
        const e = inOut(share);
        if (share >= 1) {
          settle();
          resolve();
          return;
        }
        if (turnsRound) this.sky.setSkyFade(Math.max(0.05, Math.abs(1 - 2 * share)));
        const lat = turnsRound ? (share < 0.5 ? from.lat : place.lat) : mix(from.lat, place.lat, e);
        const behind = ((apart * (1 - e)) / SIDEREAL_DEG_PER_HOUR) * HOUR_MS;
        this.sky.setMoment(birth.at, { ...to, lat }, new Date(birth.at.getTime() - behind));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  private redraw(): void {
    this.stale = true;
    this.nextFrame();
  }

  /** One frame, and another only while something moves: a chosen line breathes, slower than a hand turns the globe. */
  private nextFrame(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      if (this.stale || now - this.painted >= BREATH_FRAME_MS) {
        this.stale = false;
        this.painted = now;
        this.paint(now);
      }
      if (!this.still && this.inSight && this.selected !== null && this.down === 0) this.nextFrame();
    });
  }

  private view(): View {
    const { width, height, horizon } = this.size;
    const { down } = this;
    const tilt = 90 * smooth(0.05, 0.85, down);
    const r = this.size.r * (1 + 13 * smooth(0.1, 1, down) ** 1.7);
    const spot = mix(height / 2, horizon, smooth(0, 0.7, down));
    return { ...this.look, tilt, r, x: width / 2, y: spot + r * Math.sin(tilt * DEG) };
  }

  private paint(now: number): void {
    const { width, height } = this.size;
    const { globe, sky, hills } = this.canvases;
    const { down } = this;
    globe.style.opacity = String(1 - smooth(0.82, 1, down));
    sky.style.opacity = String(smooth(0.4, 0.85, down));
    hills.style.opacity = String(smooth(0.72, 1, down));
    if (!this.scenery || width === 0 || down >= 1) return;
    const camera = new Camera(this.view());
    const density = globe.width / width;
    this.ctx.setTransform(density, 0, 0, density, 0, 0);
    const space = 1 - smooth(0.02, 0.42, down);
    const breath = this.still ? 0.5 : 0.5 + 0.5 * Math.sin(now / 1500);
    const { traced, selected, every } = this;
    this.painter.draw(
      this.ctx,
      { camera, space, traced, lines: this.lines * space, selected, every, breath },
      { width, height },
    );
    this.markPlaces(camera, space);
    if (down >= 0.5) {
      this.names.show([], this.size, 0);
      return;
    }
    const marks = this.scenery.shown.map(({ body, v }) => ({
      ...camera.at(v, RING),
      r: body === 'moon' || body === 'sun' ? 9 : 5,
    }));
    this.names.show(this.globeNames(camera), this.size, smooth(0.4, 1, traced) * space, marks);
  }

  private markPlaces(camera: Camera, alpha: number): void {
    const { ctx } = this;
    const dot = (at: GeoPoint, ink: string, r: number): { x: number; y: number } | null => {
      const seen = camera.at(vecOf(at));
      if (seen.z < 0.03) return null;
      ctx.fillStyle = `rgb(${ink} / ${alpha})`;
      ctx.beginPath();
      ctx.arc(seen.x, seen.y, r, 0, Math.PI * 2);
      ctx.fill();
      return seen;
    };
    this.birth?.places.forEach((place, i) => {
      const seen = dot(place, '241 234 217', 2.6);
      if (!seen) return;
      ctx.strokeStyle = `rgb(241 234 217 / ${(i === 0 ? 0.8 : 0.42) * alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(seen.x, seen.y, 6.5, 0, Math.PI * 2);
      ctx.stroke();
    });
    for (const place of this.birth?.life ?? []) dot(place, '241 234 217', 2.2);
    for (const city of this.chosenLine()?.cities ?? []) dot(city, '255 226 180', 2.2);
  }

  private chosenLine(): Belonging['lines'][number] | undefined {
    return this.birth?.belonging.lines.find(({ body }) => body === this.selected);
  }

  private globeNames(camera: Camera): Label[] {
    const { birth, scenery, selected } = this;
    if (!birth || !scenery) return [];
    const { x, y, r } = camera.view;
    const names: Label[] = [];
    for (const place of birth.places) {
      const at = camera.at(vecOf(place));
      if (at.z > 0.06)
        names.push({ key: `place-${place.key}`, text: place.name, kind: 'mine', x: at.x, y: at.y, gap: 10 });
    }
    birth.life.forEach((place, i) => {
      // A city lived in twice, or named above already, is named once.
      const named = [...birth.places, ...birth.life.slice(0, i)].some((other) => isSamePlace(other, place));
      const at = camera.at(vecOf(place));
      if (!named && at.z > 0.06) {
        names.push({ key: `lived-${i}`, text: place.name, kind: 'mine lived', x: at.x, y: at.y, gap: 8 });
      }
    });
    for (const city of this.chosenLine()?.cities.slice(0, NAMED_CITIES) ?? []) {
      const at = camera.at(vecOf(city));
      if (at.z > 0.1) names.push({ key: `city-${city.name}`, text: city.name, kind: 'near', x: at.x, y: at.y, gap: 8 });
    }
    const drawn = [
      ...scenery.lines.filter((line) => selected === null || line.body === selected),
      ...(this.every ? scenery.others.filter((line) => selected === null || line.body === selected) : []),
    ];
    const strong = scenery.lines.length;
    drawn.forEach((line) => {
      const other = scenery.others.includes(line);
      // Named where it runs through the upper middle of the picture, clear of the crowded poles.
      const at = line.points
        .filter(({ lat }) => Math.abs(lat) < STEEPEST_LAT)
        .map(({ v }) => camera.at(v))
        .filter(({ z }) => z > 0.25)
        .sort((a, b) => Math.abs(a.y - (y - r * 0.42)) - Math.abs(b.y - (y - r * 0.42)))[0];
      if (!at || strong === 0) return;
      const kind = other ? 'line thin' : line.body === selected ? 'line on' : 'line';
      names.push({ key: `line-${line.body}-${line.angle}`, text: lineName(line), kind, x: at.x, y: at.y, gap: 9 });
    });
    for (const { body, v } of scenery.shown) {
      const at = camera.at(v, RING);
      const overGlobe = Math.hypot(at.x - x, at.y - y) < r;
      if (overGlobe && (at.z <= 0 || (selected !== null && selected !== body))) continue;
      const kind = selected === body ? 'body on' : 'body';
      const gap = body === 'sun' || body === 'moon' ? 15 : 10;
      names.push({ key: `body-${body}`, text: earthBodyName(body), kind, x: at.x, y: at.y, gap });
    }
    return names;
  }

  /** The seven, named in the sky from there, as the home page names them. */
  private nameSky({ bodies, sun }: FrameInfo): void {
    if (this.down < 0.9) return;
    const { width, horizon } = this.size;
    const seen = new Map<string, BodyMark>();
    for (const mark of [sun, ...bodies]) {
      const inSight = mark.y < horizon - 14 && mark.x > 8 && mark.x < width - 8;
      if (inSight && !seen.has(mark.name)) seen.set(mark.name, mark);
    }
    const up = [...seen.values()];
    this.names.show(
      up.map(({ name, x, y }) => ({
        key: `body-${name.toLowerCase()}`,
        text: name === 'Sun' || name === 'Moon' ? `the ${name}` : name,
        kind: 'body there',
        x,
        y,
        gap: name === 'Moon' ? 22 : 13,
      })),
      this.size,
      1,
      up.map(({ name, x, y }) => ({ x, y, r: name === 'Moon' ? 14 : name === 'Sun' ? 10 : 5 })),
    );
  }

  private listen(): void {
    const { signal } = this.listeners;
    const { stage } = this;
    stage.addEventListener('pointerdown', (event) => this.press(event), { signal });
    stage.addEventListener('pointermove', (event) => this.pull(event), { signal });
    stage.addEventListener('pointerup', (event) => this.release(event), { signal });
    stage.addEventListener('pointercancel', () => (this.drag = null), { signal });
  }

  private press(event: PointerEvent): void {
    if (this.standing || this.down > 0 || event.button !== 0) return;
    this.move += 1;
    this.finishOpening();
    this.drag = { x: event.clientX, y: event.clientY, from: this.look, moved: false, speed: 0, at: event.timeStamp };
    this.stage.setPointerCapture(event.pointerId);
    this.redraw();
  }

  private pull(event: PointerEvent): void {
    const { drag } = this;
    if (!drag) return;
    const [dx, dy] = [event.clientX - drag.x, event.clientY - drag.y];
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    const was = this.look.lon;
    // Up and down belongs to the page's scroll on a touch screen, so a finger tips the globe less.
    const tip = event.pointerType === 'touch' ? dy * 0.6 : dy;
    this.look = {
      lat: clamp(drag.from.lat + tip * (DRAG_DEG / this.size.r), -STEEPEST_LAT, STEEPEST_LAT),
      lon: wrapLon(drag.from.lon - dx * (DRAG_DEG / this.size.r)),
    };
    drag.speed = mix(drag.speed, wrapLon(this.look.lon - was) / Math.max(1, event.timeStamp - drag.at), 0.5);
    drag.at = event.timeStamp;
    this.redraw();
  }

  private release(event: PointerEvent): void {
    const { drag } = this;
    this.drag = null;
    if (!drag) return;
    if (!drag.moved) {
      const box = this.stage.getBoundingClientRect();
      this.onhit(this.hitAt(event.clientX - box.left, event.clientY - box.top));
      return;
    }
    const { lon } = this.look;
    this.onrest(this.look);
    if (this.still || Math.abs(drag.speed) < 0.01 || event.timeStamp - drag.at > 60) return;
    void this.animate(
      900,
      (e) => {
        this.look = { ...this.look, lon: wrapLon(lon + drag.speed * 320 * e) };
      },
      outward,
    );
  }

  private hitAt(px: number, py: number): EarthHit | null {
    const { birth, scenery } = this;
    if (!birth || !scenery) return null;
    const camera = new Camera(this.view());
    const { x, y, r } = camera.view;
    const body = scenery.shown.find(({ v }) => {
      const at = camera.at(v, RING);
      return Math.hypot(at.x - px, at.y - py) < BODY_PX && (at.z > 0 || Math.hypot(at.x - x, at.y - y) > r);
    });
    if (body) return { kind: 'body', body: body.body };
    const spot = camera.under(px, py);
    if (!spot) return null;
    const nearest = <T>(all: readonly T[], km: (item: T) => number, within: number): T | null => {
      const [best] = all.map((item) => ({ item, away: km(item) })).sort((a, b) => a.away - b.away);
      return best && best.away < within ? best.item : null;
    };
    const place = nearest(birth.places, (p) => kmBetween(spot, p), PLACE_KM);
    if (place && birth.belonging.sure !== 'day') return { kind: 'place', key: place.key };
    const line = nearest(birth.belonging.lines, (l) => kmToLine(l.over, l.angle, spot), LINE_KM);
    return line && { kind: 'line', body: line.body };
  }
}
