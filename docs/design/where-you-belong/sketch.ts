import { type BodyName, bodies, horizontal, localSiderealDegrees } from '../../../apps/web/src/scripts/sky/astro';
import { drawMoon, moonTexture } from '../../../apps/web/src/scripts/sky/moon';
import { type Place, timeZoneOffsetMinutes, zonedTimeToUtc } from '../../../apps/web/src/scripts/sky/places';
import { type FrameInfo, SkyRenderer } from '../../../apps/web/src/scripts/sky/sky-renderer';
import { lahiriAyanamsa, nakshatraOf } from '../../../apps/web/src/scripts/sky/traditions';
import {
  type Angle,
  Camera,
  CITIES,
  type City,
  clamp,
  D,
  drawScene,
  kmTo,
  lineOf,
  mix,
  openLat,
  type Over,
  overhead,
  RING,
  STRONG,
  smooth,
  type View,
  vec,
  wrap,
} from './earth';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector(s) as T;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash === '#still';
const cityNamed = (name: string): City => CITIES.find((c) => c.name === name) as City;
const placeOf = (c: City): Place => ({ name: c.name, lat: c.lat, lon: c.lon, timeZone: c.zone });

// ---- the birth

type Sure = 'exact' | 'near' | 'unknown';
const EXAMPLE = { at: Date.UTC(1990, 11, 30, 13, 49, 32), city: cityNamed('Tokyo') };
let birth = { ...EXAMPLE, own: false };
let sure: Sure = 'exact';
let home: City | null = cityNamed('Chicago');
let wonder: City | null = cityNamed('Lisbon');
let overs: Over[] = [];

const SIGNS = 'Aries Taurus Gemini Cancer Leo Virgo Libra Scorpio Sagittarius Capricorn Aquarius Pisces'.split(' ');
const LORDS = 'Mars Venus Mercury Moon Sun Mercury Venus Mars Jupiter Saturn Saturn Jupiter'.split(' ') as BodyName[];
const DASHAS: [string, number][] = [
  ['Ketu', 7],
  ['Venus', 20],
  ['Sun', 6],
  ['Moon', 10],
  ['Mars', 7],
  ['Rahu', 18],
  ['Jupiter', 16],
  ['Saturn', 19],
  ['Mercury', 17],
];
const FOR: Record<BodyName, string> = {
  Sun: 'being seen',
  Mars: 'drive, building',
  Jupiter: 'teaching, faith, growth',
  Mercury: 'words, study, trade',
  Moon: 'home, feeling settled',
  Venus: 'love, art, ease',
  Saturn: 'long work, discipline',
};
const WORDS: Record<Angle, string> = { highest: 'at its highest', lowest: 'at its lowest', rising: 'rising', setting: 'setting' };
const sidereal = (): number => localSiderealDegrees(new Date(birth.at), 0);
const named = (n: BodyName): string => (n === 'Sun' || n === 'Moon' ? `the ${n}` : n);
const Named = (n: BodyName): string => (n === 'Sun' || n === 'Moon' ? `The ${n}` : n);

function risingAt(p: { lat: number; lon: number }): string {
  const at = new Date(birth.at);
  const t = localSiderealDegrees(at, p.lon) * D;
  const e = 23.4393 * D;
  const asc = Math.atan2(Math.cos(t), -(Math.sin(t) * Math.cos(e) + Math.tan(p.lat * D) * Math.sin(e))) / D;
  return SIGNS[Math.floor(((asc - lahiriAyanamsa(at) + 720) % 360) / 30)] as string;
}
function chapterLord(): { lord: string; until: number } {
  const at = new Date(birth.at);
  const moon = overs.find((o) => o.name === 'Moon') as Over;
  const { index } = nakshatraOf(moon.body.lon, at);
  const through = (((moon.body.lon - lahiriAyanamsa(at) + 360) % 360) / (360 / 27)) % 1;
  const year = 365.25 * 864e5;
  let i = index % 9;
  let end = birth.at + (DASHAS[i] as [string, number])[1] * (1 - through) * year;
  while (end < Date.now()) {
    i = (i + 1) % 9;
    end += (DASHAS[i] as [string, number])[1] * year;
  }
  return { lord: (DASHAS[i] as [string, number])[0], until: new Date(end).getUTCFullYear() };
}

const LARGE = CITIES.slice(0, 1500);
const CLOSE = 200;
type Line = { body: BodyName; over: Over; angle: Angle; near: City[]; next: { city: City; km: number }; tag: string };
let lines: Line[] = [];
function work(): void {
  overs = overhead(bodies(new Date(birth.at)), new Date(birth.at));
  const ruler = LORDS[SIGNS.indexOf(risingAt(birth.city))] as BodyName;
  const chapter = chapterLord();
  const order: BodyName[] = ['Sun', 'Mars', 'Jupiter', 'Mercury', 'Moon', 'Venus', 'Saturn'];
  const rank = (b: BodyName): number => (b === ruler ? -2 : b === chapter.lord ? -1 : order.indexOf(b));
  lines = overs
    .map((over): Line => {
      const angle = STRONG[over.name];
      const by = LARGE.map((city) => ({ city, km: kmTo(over, angle, city) })).sort((a, b) => a.km - b.km);
      const near = by.filter((c) => c.km <= CLOSE).map((c) => c.city);
      const tag =
        over.name === ruler ? 'your ruling planet' : over.name === chapter.lord ? `your chapter until ${chapter.until}` : '';
      return {
        body: over.name,
        over,
        angle,
        near: near.sort((a, b) => a.rank - b.rank),
        next: by[0] as { city: City; km: number },
        tag,
      };
    })
    .sort((a, b) => rank(a.body) - rank(b.body));
}
const lineFor = (b: BodyName): Line => lines.find((l) => l.body === b) as Line;

// ---- the stage

const stage = $('#stage');
const globe = $<HTMLCanvasElement>('#globe');
const ctx = globe.getContext('2d') as CanvasRenderingContext2D;
const labels = $('#names');
const texture = moonTexture(96);
let size = { w: 660, h: 540, r: 184, cx: 330, cy: 270, horizon: 420 };
let look = { lat: 12, lon: 0 };
/** 0 at the globe, 1 standing on the ground. */
let down = 0;
let selected: BodyName | null = null;
let every = false;
let traced = still ? 1 : 0;
let shown = still ? 1 : 0;
let standing: City | null = null;
let dirty = true;

function view(): View {
  const t = down;
  const tilt = 90 * smooth(0.05, 0.85, t);
  const r = size.r * (1 + 13 * smooth(0.1, 1, t) ** 1.7);
  const spot = mix(size.cy, size.horizon, smooth(0, 0.7, t));
  return { lat: look.lat, lon: look.lon, tilt, r, x: size.cx, y: spot + r * Math.sin(tilt * D) };
}
const slide = (): number => (sure === 'exact' ? 0.63 : sure === 'near' ? 3.76 : 180);

type Label = { key: string; text: string; sub?: string; kind: string; x: number; y: number; gap: number; must?: boolean };
const pool = new Map<string, HTMLElement>();
const widths = new Map<string, number>();
function placeLabels(list: Label[], fade: number, keepOff: { x: number; y: number; r: number }[] = []): void {
  const taken = keepOff.map((k) => ({ l: k.x - k.r, r: k.x + k.r, t: k.y - k.r, b: k.y + k.r }));
  const seen = new Set<string>();
  for (const it of list) {
    let el = pool.get(it.key);
    if (!el) {
      el = document.createElement('span');
      labels.append(el);
      pool.set(it.key, el);
    }
    const face = `${it.kind}|${it.text}|${it.sub ?? ''}`;
    if (el.dataset['face'] !== face) {
      el.dataset['face'] = face;
      el.className = it.kind;
      el.replaceChildren(it.text);
      if (it.sub) {
        const sub = document.createElement('small');
        sub.textContent = it.sub;
        el.append(sub);
      }
      widths.set(it.key, el.offsetWidth);
    }
    const w = widths.get(it.key) ?? 60;
    const h = it.sub ? 36 : 20;
    const spots = [
      [it.x + it.gap, it.y - 11],
      [it.x - it.gap - w, it.y - 11],
      [it.x - w / 2, it.y + it.gap],
      [it.x - w / 2, it.y - it.gap - h],
    ] as const;
    const own = keepOff.findIndex((k) => Math.abs(k.x - it.x) < 1 && Math.abs(k.y - it.y) < 1);
    const fits = spots.find(([l, t]) => {
      if (l < 2 || l + w > size.w - 2 || t < 2 || t + h > size.h) return false;
      return !taken.some((o, i) => i !== own && l < o.r + 4 && o.l < l + w + 4 && t < o.b && o.t < t + h);
    });
    if (!fits) continue;
    taken.push({ l: fits[0], r: fits[0] + w, t: fits[1], b: fits[1] + h });
    el.style.transform = `translate(${fits[0].toFixed(1)}px, ${fits[1].toFixed(1)}px)`;
    el.style.opacity = String(fade);
    seen.add(it.key);
  }
  for (const [key, el] of pool) if (!seen.has(key)) el.style.opacity = '0';
}

function globeLabels(cam: Camera): Label[] {
  const out: Label[] = [];
  const mine: [string, City | null][] = [
    ['born', birth.city],
    ['home', home],
    ['one', wonder],
  ];
  const { x, y, r } = cam.view;
  for (const [key, c] of mine) {
    if (!c) continue;
    const p = cam.at(c.v);
    if (p.z > 0.06) out.push({ key, text: c.name, kind: 'mine', x: p.x, y: p.y, gap: 10 });
  }
  if (sure === 'exact')
    for (const l of [...lines].sort((a, b) => Number(b.body === selected) - Number(a.body === selected))) {
      const on = l.body === selected;
      if (on)
        for (const c of l.near.slice(0, 4)) {
          const p = cam.at(c.v);
          if (p.z > 0.1) out.push({ key: `near-${c.name}`, text: c.name, kind: 'near', x: p.x, y: p.y, gap: 8 });
        }
      if (selected && !on) continue;
      const best = lineOf(l.over, l.angle)
        .filter((q) => Math.abs(q.lat) < 62)
        .map((q) => cam.at(q.v))
        .filter((q) => q.z > 0.25)
        .sort((a, b) => Math.abs(a.y - (y - r * 0.42)) - Math.abs(b.y - (y - r * 0.42)))[0];
      if (best) out.push({ key: `line-${l.body}`, text: `${l.body} ${WORDS[l.angle]}`, kind: on ? 'line on' : 'line', x: best.x, y: best.y, gap: 9 });
    }
  for (const o of overs) {
    const p = cam.at(o.v, RING);
    const hidden = p.z <= 0 && Math.hypot(p.x - x, p.y - y) < r;
    if (hidden || (selected && selected !== o.name && p.z > 0 && Math.hypot(p.x - x, p.y - y) < r)) continue;
    out.push({ key: `body-${o.name}`, text: named(o.name), kind: selected === o.name ? 'body on' : 'body', x: p.x, y: p.y, gap: o.name === 'Sun' || o.name === 'Moon' ? 15 : 10 });
  }
  return out;
}

function marks(cam: Camera, fade: number): void {
  const dots: [City | null, boolean][] = [
    [birth.city, true],
    [home, false],
    [wonder, false],
  ];
  for (const [c, born] of dots) {
    if (!c) continue;
    const p = cam.at(c.v);
    if (p.z < 0.03) continue;
    ctx.fillStyle = `rgb(241 234 217 / ${fade})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgb(241 234 217 / ${(born ? 0.8 : 0.42) * fade})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (selected && sure === 'exact')
    for (const c of lineFor(selected).near.slice(0, 4)) {
      const p = cam.at(c.v);
      if (p.z < 0.05) continue;
      ctx.fillStyle = `rgb(255 226 180 / ${fade})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
}

function paint(now: number): void {
  const cam = new Camera(view());
  const dpr = Math.min(devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const space = 1 - smooth(0.02, 0.42, down);
  drawScene(
    ctx,
    {
      cam,
      overs,
      sidereal: localSiderealDegrees(new Date(birth.at), 0),
      timed: sure !== 'unknown',
      space,
      traced,
      selected,
      every,
      slide: slide(),
      lines: shown * space,
      breath: still ? 0.5 : 0.5 + 0.5 * Math.sin(now / 1500),
      moon: (c, x, y, r, toward, alpha) => drawMoon(c, texture, x, y, r, toward, (overs.find((o) => o.name === 'Moon') as Over).body.elongation ?? 90, alpha),
    },
    size.w,
    size.h,
  );
  marks(cam, space);
  globe.style.opacity = String(1 - smooth(0.82, 1, down));
  skyCanvas.style.opacity = String(smooth(0.4, 0.85, down));
  hills.style.opacity = String(smooth(0.72, 1, down));
  if (down < 0.5) {
    const off = overs.map((o) => ({ ...cam.at(o.v, RING), r: o.name === 'Moon' || o.name === 'Sun' ? 9 : 5 }));
    placeLabels(globeLabels(cam), smooth(0.4, 1, traced) * space, off);
  }
}

// ---- the sky from there

const skyCanvas = $<HTMLCanvasElement>('#sky');
const hills = $<HTMLCanvasElement>('#hills');
let named_: FrameInfo | null = null;
const sky = new SkyRenderer(skyCanvas, { reducedMotion: still, hills, onFrame: (info) => (named_ = info) });
let lifted = false;
function skyLabels(info: FrameInfo): void {
  if (down < 0.9) return;
  const up = [...info.bodies, info.sun].filter((b) => b.y < size.horizon - 14 && b.x > 8 && b.x < size.w - 8);
  const seen = new Set<string>();
  const once = up.filter((b) => !seen.has(b.name) && seen.add(b.name));
  placeLabels(
    once.map((b) => ({ key: `body-${b.name}`, text: named(b.name), kind: 'body sky', x: b.x, y: b.y, gap: b.name === 'Moon' ? 22 : 13 })),
    1,
    once.map((b) => ({ x: b.x, y: b.y, r: b.name === 'Moon' ? 14 : b.name === 'Sun' ? 10 : 5 })),
  );
}
let turning = 0;
let from: Place = placeOf(EXAMPLE.city);
/** The birth moment stands still while the sky turns from one place to another. */
function turnTo(c: City, ms: number): void {
  const [a, b] = [from, placeOf(c)];
  from = b;
  const me = ++turning;
  const at = new Date(birth.at);
  if (still || ms === 0) return sky.setMoment(at, b);
  const apart = wrap(b.lon - a.lon);
  const flips = a.lat >= 0 !== b.lat >= 0;
  const began = performance.now();
  sky.setTrails(true);
  const step = (t: number): void => {
    if (me !== turning) return;
    const u = clamp((t - began) / ms);
    const e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
    const lat = flips ? (u < 0.5 ? a.lat : b.lat) : mix(a.lat, b.lat, e);
    if (flips) sky.setSkyFade(Math.max(0.05, Math.abs(1 - 2 * u)));
    sky.setMoment(at, { ...b, lat, lon: b.lon }, new Date(birth.at - ((apart * (1 - e)) / 15.041) * 3_600_000));
    if (u < 1) return void requestAnimationFrame(step);
    sky.setTrails(false);
    sky.setSkyFade(1);
    sky.setMoment(at, b);
  };
  requestAnimationFrame(step);
}

const clock = (zone: string): string =>
  new Date(birth.at + timeZoneOffsetMinutes(birth.at, zone) * 60_000).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  });
function sunUp(c: City): boolean {
  const sun = (overs.find((o) => o.name === 'Sun') as Over).body;
  return horizontal(sun.ra, sun.dec, localSiderealDegrees(new Date(birth.at), c.lon), c.lat).alt > -4;
}
function skyWords(c: City): string {
  const st = localSiderealDegrees(new Date(birth.at), c.lon);
  const at = overs.map((o) => ({ name: o.name, ...horizontal(o.body.ra, o.body.dec, st, c.lat) }));
  const upper = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
  const over = at.filter((b) => b.alt > 0).sort((a, b) => b.alt - a.alt);
  const under = at.filter((b) => b.alt <= 0);
  const list = (some: typeof at): string => say(some.map((b) => named(b.name)));
  const first = over.length ? `${upper(list(over))} stood over ${c.name}.` : `None of the seven was up over ${c.name}.`;
  const rest = under.length ? ` ${upper(list(under))} ${under.length > 1 ? 'were' : 'was'} below the hills.` : '';
  return `${first}${rest} In Jyotish, ${risingAt(c)} was rising.`;
}

// ---- moving

let going = 0;
function animate(ms: number, frame: (e: number) => void, ease = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)): Promise<void> {
  const me = ++going;
  if (still || ms === 0) {
    frame(1);
    dirty = true;
    return Promise.resolve();
  }
  return new Promise((done) => {
    const began = performance.now();
    const step = (t: number): void => {
      if (me !== going) return;
      const u = clamp((t - began) / ms);
      frame(ease(u));
      dirty = true;
      if (u < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
}
function lookAt(to: { lat: number; lon: number }, ms = 1100): Promise<void> {
  const a = { ...look };
  const turn = wrap(to.lon - a.lon);
  const lat = clamp(to.lat, -62, 62);
  const far = Math.hypot(turn, lat - a.lat);
  return animate(far < 2 ? 0 : ms * clamp(0.5 + far / 160, 0.5, 1.35), (e) => {
    look = { lat: mix(a.lat, lat, e), lon: wrap(a.lon + turn * e) };
  });
}

/** Brings the whole stage into view, so nothing happens above the fold. A page still moving cancels a smooth scroll, so it checks. */
function bringStage(): void {
  const off = (): number | null => {
    const b = stage.getBoundingClientRect();
    if (b.top >= 0 && b.bottom <= innerHeight) return null;
    return b.top - Math.max(12, Math.min(96, (innerHeight - b.height) / 3));
  };
  const by = off();
  if (by === null) return;
  scrollBy({ top: by, behavior: still ? 'auto' : 'smooth' });
  setTimeout(() => {
    const left = off();
    if (left !== null) scrollBy({ top: left, behavior: 'instant' });
  }, 800);
}
async function stand(c: City): Promise<void> {
  bringStage();
  if (standing) {
    standing = c;
    write();
    turnTo(c, 2200);
    look = { lat: c.lat, lon: c.lon };
    return;
  }
  standing = c;
  write();
  from = placeOf(c);
  turnTo(c, 0);
  sky.start();
  const a = { ...look };
  const turn = wrap(c.lon - a.lon);
  await animate(700, (e) => {
    look = { lat: mix(a.lat, c.lat, e), lon: wrap(a.lon + turn * e) };
  });
  await animate(1900, (e) => {
    down = e;
  }, (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2));
}
async function rise(): Promise<void> {
  const c = standing;
  standing = null;
  write();
  await animate(1500, (e) => {
    down = 1 - e;
  });
  sky.stop();
  if (c) await lookAt({ lat: openLat(clamp(c.lat, -30, 30), c.lon, sidereal()), lon: c.lon }, 500);
}
function choose(b: BodyName | null, turn = true): void {
  selected = selected === b ? null : b;
  dirty = true;
  write();
  if (!turn || !selected || sure === 'unknown') return;
  if (standing) return;
  const l = lineFor(selected);
  const c = l.near[0] ?? l.next.city;
  const mid = lineOf(l.over, l.angle).reduce((m, q) => (Math.abs(q.lat - c.lat * 0.6) < Math.abs(m.lat - c.lat * 0.6) ? q : m));
  bringStage();
  void lookAt({ lat: openLat(c.lat * 0.6, mid.lon, sidereal()), lon: mid.lon });
}

// ---- the words

const el = (tag: string, cls: string, ...kids: (Node | string)[]): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
};
const button = (cls: string, text: (Node | string)[], act: () => void, pressed?: boolean): HTMLButtonElement => {
  const b = el('button', cls, ...text) as HTMLButtonElement;
  b.type = 'button';
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
  b.addEventListener('click', act);
  return b;
};
const say = (names: string[]): string => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const km = (n: number): string => `${(Math.round(n / 10) * 10).toLocaleString('en-US')}\u00a0km`;
const cityWords = (l: Line): string =>
  l.near.length ? say(l.near.slice(0, 3).map((c) => c.name)) : `Far from large cities. The nearest is ${l.next.city.name}, ${km(l.next.km)}`;

function nearest(c: City): { l: Line; km: number } {
  return lines.map((l) => ({ l, km: kmTo(l.over, l.angle, c) })).sort((a, b) => a.km - b.km)[0] as { l: Line; km: number };
}
function placeWords(c: City): string {
  if (sure !== 'exact') return '';
  const n = nearest(c);
  const line = `${n.l.body === 'Sun' || n.l.body === 'Moon' ? `the ${n.l.body}` : n.l.body}’s line`;
  return n.km <= CLOSE ? ` Close to ${line}, ${km(n.km)} away.` : ` No strong line is close: ${line} is nearest, ${km(n.km)} away.`;
}

function write(): void {
  document.body.classList.toggle('standing', standing !== null);
  const where = [birth.city, home, wonder].filter((c): c is City => c !== null);
  const uniq = where.filter((c, i) => where.indexOf(c) === i);

  $('#cap').textContent = standing
    ? `${standing.name}, ${clock(standing.zone)}, the moment you were born`
    : sure === 'unknown'
      ? 'the earth on the day you were born, its hour not known'
      : `the earth as you were born, ${clock(birth.city.zone)} in ${birth.city.name}`;

  const saying = standing
    ? skyWords(standing)
    : sure === 'unknown'
      ? 'Without a birth time there are no lines: the Earth turned under all seven that day. What stays is the latitude each one passed straight over.'
      : sure === 'near'
        ? 'Fifteen minutes either way moves every line by up to 420 km, so each is drawn as wide as that, and no city can be called close.'
        : selected
          ? (() => {
              const l = lineFor(selected);
              const o = l.over;
              const over = CITIES.slice(0, 900).map((c) => ({ c, d: Math.acos(clamp(c.v[0] * o.v[0] + c.v[1] * o.v[1] + c.v[2] * o.v[2], -1, 1)) / D })).sort((a, b) => a.d - b.d)[0];
              const spot = over && over.d * 111 < 160 ? ` It stood straight above ${over.c.name}.` : '';
              return `${Named(l.body)} was ${WORDS[l.angle]} everywhere on this line, where Jyotish counts it strongest: for ${FOR[l.body]}.${spot}`;
            })()
          : 'Seven lines: where each planet stood at its strongest as you were born. Choose one, or turn the Earth.';
  $('#say').textContent = saying;

  $('#ways').replaceChildren(
    ...uniq.map((c) =>
      button('word', [standing ? c.name : `Stand in ${c.name}`], () => void stand(c), standing ? standing === c : undefined),
    ),
    ...(standing
      ? [
          ...(sunUp(standing)
            ? [
                button('quiet', [lifted ? 'Let the daylight back' : 'Lift the daylight'], () => {
                  lifted = !lifted;
                  sky.setLift(lifted ? 1 : 0);
                  write();
                }),
              ]
            : []),
          button('quiet back', ['Back to the Earth'], () => void rise()),
        ]
      : []),
  );

  $('#lines').replaceChildren(
    ...lines.map((l) => {
      const on = selected === l.body;
      const what = sure === 'exact' ? cityWords(l) : sure === 'near' ? 'somewhere in its band' : `passed over ${Math.abs(l.over.lat).toFixed(0)}° ${l.over.lat < 0 ? 'south' : 'north'}`;
      const head = el('b', '', `${l.body} ${sure === 'unknown' ? '' : WORDS[l.angle]}`.trim());
      const tag = l.tag && sure === 'exact' ? [el('i', 'tag', l.tag)] : [];
      return el('li', '', button('tick', [el('div', '', head, ...tag), el('span', '', `For ${FOR[l.body]}`), el('span', 'cities', what)], () => choose(l.body), on));
    }),
  );
  $('#places').replaceChildren(
    ...uniq.map((c) => {
      const tail = placeWords(c);
      const role = c === birth.city ? 'where you were born' : c === home ? 'where you live' : 'the place you wonder about';
      return el('li', '', el('b', '', c.name), `, ${role}. ${sure === 'unknown' ? 'With no birth time, its rising sign isn’t known.' : `${risingAt(c)} rising.${tail}`}`);
    }),
    el('li', '', el('b', '', 'BaZi'), birth.own ? ' would add a direction here, from your real chart.' : ' points home: your favorable element is earth, the center, so it reads as staying near where you began.'),
    el('li', '', el('b', '', 'Human Design'), ' has nothing to say about place. Your chart is the same wherever you’re born.'),
  );
  $('#home-said').textContent = home?.name ?? 'city';
  $('#wonder-said').textContent = wonder?.name ?? 'city';
  for (const k of ['home', 'wonder']) $(`#${k}-said`).closest('.blank')?.classList.toggle('has', (k === 'home' ? home : wonder) !== null);
  document.body.classList.toggle('own', birth.own);
  for (const b of document.querySelectorAll<HTMLElement>('[data-mark]')) b.setAttribute('aria-pressed', String(b.dataset['mark'] === selected));
  for (const b of document.querySelectorAll<HTMLElement>('[data-sure]')) b.setAttribute('aria-pressed', String(b.dataset['sure'] === sure));
  band();
  dirty = true;
}

/** The thin band of sky across the top, as on every reading page: the chosen body lit on the Sun's path. */
function band(): void {
  const w = document.documentElement.clientWidth;
  const x = (lon: number): number => (((lon - 90 + 720) % 360) / 360) * w;
  const y = (px: number): number => 32 + Math.sin((px / w) * Math.PI * 2) * 6;
  let d = '';
  for (let px = 0; px <= w; px += 12) d += `${px ? 'L' : 'M'}${px} ${y(px).toFixed(1)}`;
  const dots = overs
    .map((o) => {
      const [px, on] = [x(o.body.lon), selected === o.name];
      return on
        ? `<circle cx="${px}" cy="${y(px)}" r="9" fill="none" stroke="rgb(255 226 180/.5)"/><circle cx="${px}" cy="${y(px)}" r="3.8" fill="#ffe2b4"/><text x="${clamp(px, 30, w - 30)}" y="${y(px) + 25}">${o.name}</text>`
        : `<circle cx="${px}" cy="${y(px)}" r="2.2" fill="rgb(241 234 217/.55)"/>`;
    })
    .join('');
  $('#band').innerHTML = `<svg width="${w}" height="64" aria-hidden="true"><path d="${d}" fill="none" stroke="rgb(255 226 180/.32)"/>${dots}</svg>`;
}

// ---- hands

let drag: { x: number; y: number; lat: number; lon: number; moved: boolean; vx: number; t: number } | null = null;
stage.addEventListener('pointerdown', (e) => {
  if (standing || (e.target as HTMLElement).closest('button')) return;
  going++;
  drag = { x: e.clientX, y: e.clientY, ...look, moved: false, vx: 0, t: e.timeStamp };
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
  if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
  const was = look.lon;
  look = {
    lon: wrap(drag.lon - (dx / size.r) * 58),
    lat: clamp(drag.lat + (e.pointerType === 'touch' ? dy * 0.6 : dy) * (58 / size.r), -62, 62),
  };
  drag.vx = mix(drag.vx, wrap(look.lon - was) / Math.max(1, e.timeStamp - drag.t), 0.5);
  drag.t = e.timeStamp;
  dirty = true;
});
stage.addEventListener('pointerup', (e) => {
  const was = drag;
  drag = null;
  if (!was) return;
  if (was.moved) {
    const [v, lon] = [was.vx, look.lon];
    if (!still && Math.abs(v) > 0.01 && e.timeStamp - was.t < 60) void animate(900, (k) => (look = { ...look, lon: wrap(lon + v * 320 * k) }), (u) => 1 - (1 - u) ** 3);
    return;
  }
  const box = stage.getBoundingClientRect();
  const [px, py] = [e.clientX - box.left, e.clientY - box.top];
  const cam = new Camera(view());
  const hitBody = overs.find((o) => {
    const p = cam.at(o.v, RING);
    return Math.hypot(p.x - px, p.y - py) < 20 && (p.z > 0 || Math.hypot(p.x - size.cx, p.y - size.cy) > size.r);
  });
  if (hitBody) return choose(hitBody.name);
  const spot = cam.under(px, py);
  if (!spot || sure !== 'exact') return void (selected && choose(null));
  const v = vec(spot.lat, spot.lon);
  const mine = [birth.city, home, wonder].find((c) => c && Math.acos(clamp(v[0] * c.v[0] + v[1] * c.v[1] + v[2] * c.v[2], -1, 1)) / D < 5);
  if (mine) return void stand(mine);
  const line = lines.map((l) => ({ l, d: kmTo(l.over, l.angle, spot) })).sort((a, b) => a.d - b.d)[0];
  if (line && line.d < 480) choose(line.l.body, false);
  else if (selected) choose(null);
});
stage.addEventListener('pointercancel', () => (drag = null));
stage.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
  if (!step || standing) return;
  e.preventDefault();
  void lookAt({ lat: look.lat + (step[1] as number), lon: look.lon + (step[0] as number) }, 260);
});

function cityField(id: string, take: (c: City) => void): void {
  const field = $<HTMLInputElement>(`#${id}`);
  const list = $(`#${id}-list`);
  field.addEventListener('input', () => {
    const q = field.value.trim().toLowerCase();
    const hits = q ? CITIES.filter((c) => c.name.toLowerCase().startsWith(q)).slice(0, 5) : [];
    list.replaceChildren(
      ...hits.map((c) =>
        button('hit', [`${c.name}, ${c.country}`], () => {
          field.value = '';
          list.replaceChildren();
          take(c);
          field.blur();
        }),
      ),
    );
  });
}
cityField('home', (c) => {
  home = c;
  write();
  void lookAt({ lat: c.lat * 0.6, lon: c.lon });
});
cityField('wonder', (c) => {
  wonder = c;
  write();
  void lookAt({ lat: c.lat * 0.6, lon: c.lon });
});
let ownCity: City | null = null;
cityField('own-city', (c) => {
  ownCity = c;
  $<HTMLInputElement>('#own-city').value = c.name;
});
$('#own').addEventListener('submit', (e) => {
  e.preventDefault();
  const [date, time] = [$<HTMLInputElement>('#own-date').value, $<HTMLInputElement>('#own-time').value];
  if (!date || !time || !ownCity) {
    $('#own-note').textContent = 'It needs a date, a time and a city chosen from the list.';
    return;
  }
  const [year = 2000, month = 1, day = 1] = date.split('-').map(Number);
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  $('#own-note').textContent = '';
  begin({ at: zonedTimeToUtc({ year, month, day, hour, minute }, ownCity.zone).getTime(), city: ownCity, own: true });
});
$('#example').addEventListener('click', () => begin({ ...EXAMPLE, own: false }));
$('#every').addEventListener('change', (e) => {
  every = (e.target as HTMLInputElement).checked;
  dirty = true;
});
for (const b of document.querySelectorAll<HTMLElement>('[data-sure]'))
  b.addEventListener('click', () => {
    sure = b.dataset['sure'] as Sure;
    write();
  });
for (const b of document.querySelectorAll<HTMLElement>('[data-mark]'))
  b.addEventListener('click', () => {
    if (standing) void rise().then(() => choose(b.dataset['mark'] as BodyName));
    else choose(b.dataset['mark'] as BodyName);
    bringStage();
  });
for (const b of document.querySelectorAll<HTMLElement>('[data-stand]'))
  b.addEventListener('click', (e) => {
    e.preventDefault();
    void stand(cityNamed(b.dataset['stand'] as string));
  });
function show(tab: string): void {
  document.body.dataset['tab'] = tab;
  for (const b of document.querySelectorAll<HTMLElement>('[data-tab-to]')) b.setAttribute('aria-pressed', String(b.dataset['tabTo'] === tab));
  $(tab === 'menu' ? '#menu-figure' : '#page-figure').append($('#figure'));
  $(tab === 'menu' ? '#menu-figure' : '#page-more').append($('#more'));
  fit();
}
for (const b of document.querySelectorAll<HTMLElement>('[data-tab-to]')) b.addEventListener('click', () => show(b.dataset['tabTo'] as string));
function pick(on: boolean): void {
  document.body.classList.toggle('picked', on);
  $('#belong').setAttribute('aria-pressed', String(on));
  if (!on) return;
  fit();
  void begin(birth);
}
$('#belong').addEventListener('click', () => pick(!document.body.classList.contains('picked')));
$('#offer').addEventListener('click', () => {
  pick(true);
  $('#sentence').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
});
$('#ask').addEventListener('input', () => {
  const about = /\b(mov(e|ing) (to|abroad|back|away)|relocat|live|living|city|country|abroad|where (should|do) i|settle)\b/i.test($<HTMLInputElement>('#ask').value);
  $('#offer-line').hidden = !about;
});

function fit(): void {
  const w = Math.round(stage.clientWidth);
  if (!w) return;
  const h = Math.round(Math.min(520, w * (w < 500 ? 1.02 : 0.73)));
  const r = Math.min(w * 0.33, h * 0.35);
  size = { w, h, r, cx: w / 2, cy: h / 2, horizon: Math.round(h * 0.8) };
  stage.style.height = `${h}px`;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  globe.width = Math.round(w * dpr);
  globe.height = Math.round(h * dpr);
  sky.resize(w, h, size.horizon);
  widths.clear();
  for (const e of pool.values()) e.remove();
  pool.clear();
  write();
}
addEventListener('resize', fit);

async function begin(b: typeof birth): Promise<void> {
  if (standing) await rise();
  birth = b;
  selected = null;
  work();
  write();
  const to = { lat: 0, lon: wrap(b.city.lon - 24) };
  to.lat = openLat(clamp(b.city.lat * 0.6, -40, 40), to.lon, sidereal());
  if (still) {
    look = to;
    traced = shown = 1;
    dirty = true;
    return;
  }
  look = { lat: -8, lon: wrap(to.lon - 130) };
  traced = shown = 0;
  await animate(2600, (e) => {
    look = { lat: mix(-8, to.lat, e), lon: wrap(to.lon - 130 * (1 - e)) };
    traced = clamp(e * 1.15);
    shown = smooth(0.62, 1, e);
  }, (u) => 1 - (1 - u) ** 3);
}

work();
show(location.hash === '#menu' ? 'menu' : 'reading');
let last = 0;
const loop = (t: number): void => {
  const breathing = !still && selected !== null && down === 0;
  if (dirty || (breathing && t - last > 40)) {
    dirty = false;
    last = t;
    if (down < 1) paint(t);
    else {
      globe.style.opacity = '0';
      skyCanvas.style.opacity = hills.style.opacity = '1';
    }
  }
  if (named_ && down >= 0.9) skyLabels(named_);
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
void begin({ ...EXAMPLE, own: false });
