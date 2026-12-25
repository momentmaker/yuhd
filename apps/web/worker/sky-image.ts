import {
  type BodyName,
  bodies,
  DEG,
  eclipticToEquatorial,
  galacticToEquatorial,
  horizontal,
  localSiderealDegrees,
  towardSun,
} from '../src/scripts/sky/astro.ts';
import { hillShapes, townAt } from '../src/scripts/sky/hills.ts';
import { MARIA } from '../src/scripts/sky/moon.ts';
import { clamp, daylightAt, NAMED_STARS, type Rgb, skyStops, starColor } from '../src/scripts/sky/palette.ts';
import { findCity, timeZoneOffsetMinutes } from '../src/scripts/sky/places.ts';
import { seasonTint } from '../src/scripts/sky/season.ts';
import { seeded } from '../src/scripts/sky/stardust.ts';
import { FIGURES, STARS } from '../src/scripts/sky/stars.ts';
import { GATE_SPAN, GATE_START, lahiriAyanamsa, NAKSHATRA_SPAN } from '../src/scripts/sky/traditions.ts';
import font from './sky-letters.json' with { type: 'json' };

/**
 * The home page's sky as an SVG, for the README: the same bodies, stars, hills and colors, from the same code. An image
 * on GitHub can't run a script or load a font, so the letters are outlines and the twinkle is CSS.
 */

type Point = { x: number; y: number };
type Horizontal = { alt: number; az: number };
type PathPoint = Point & { alt: number };
type Box = { left: number; top: number; right: number; bottom: number };

const place = findCity('Kyoto');
if (!place) throw new Error('Kyoto is missing from the list of cities');
export const SKY_PLACE = place;

const WIDTH = 1200;
const HEIGHT = 520;
const HORIZON = 430;
/** Pixels per degree, as the home page draws a wide sky. */
const SCALE = WIDTH / 280;
const FACING = 180;
const MOON_RADIUS = 17;
const BODY_SIZE = 25;
const STAR_SIZE = 19;
const HILLS = hillShapes(WIDTH, HORIZON);

const n = (v: number): string => String(Math.round(v * 10) / 10);
const rgb = (c: Rgb): string => `rgb(${c.map(Math.round).join(' ')})`;

const project = ({ alt, az }: Horizontal): Point => ({
  x: WIDTH / 2 + (((az - FACING + 540) % 360) - 180) * SCALE,
  y: HORIZON - alt * SCALE,
});

/** The highest hill under a point: what stands lower is behind the hills. */
function hillTop(x: number): number {
  return Math.min(...HILLS.map(({ line }) => line[Math.round(clamp((x + 4) / 3, 0, line.length - 1))]?.[1] ?? HORIZON));
}
const inView = ({ x, y }: Point): boolean => x > 0 && x < WIDTH && y > 0 && y < hillTop(x) - 3;

type Speck = { ra: number; dec: number; alpha: number };
let deepSky: { field: Speck[]; grains: Speck[]; clouds: (Speck & { r: number })[] } | null = null;

/** Faint stars all over and the Milky Way's dust and glow, scattered once; one seed always scatters one way. */
function scatterDeepSky(): NonNullable<typeof deepSky> {
  const random = seeded(5);
  const gauss = (): number => Array.from({ length: 6 }, random).reduce((sum, v) => sum + v, -3);
  const milkyWay = (count: number, alpha: () => number): Speck[] =>
    Array.from({ length: count }, () => {
      const l = random() * 360;
      const kept = random() < 0.45 + 0.55 * (Math.cos(l * DEG) * 0.5 + 0.5);
      const b = gauss() * (random() < 0.6 ? 3.4 : 8.5);
      return kept ? [{ ...galacticToEquatorial(l, b), alpha: alpha() }] : [];
    }).flat();
  return {
    field: Array.from({ length: 2600 }, () => ({
      ra: random() * 24,
      dec: Math.asin(random() * 2 - 1) / DEG,
      alpha: 0.16 + random() * 0.44,
    })),
    grains: milkyWay(9000, () => 0.1 + random() * 0.34),
    clouds: milkyWay(1100, () => 0.02 + random() * 0.045).map((c) => ({ ...c, r: 16 + random() * 34 })),
  };
}

/** Specks as a few paths of round dots, one per step of brightness: thousands of circles would weigh far more. */
function dots(specks: readonly (Point & { alpha: number })[], size: number, color: string): string {
  const steps = new Map<number, string>();
  for (const { x, y, alpha } of specks) {
    const step = Math.round(alpha * 10);
    if (step > 0) steps.set(step, `${steps.get(step) ?? ''}M${n(x)} ${n(y)}h0`);
  }
  return [...steps]
    .map(
      ([step, d]) =>
        `<path d="${d}" stroke="${color}" stroke-opacity="${step / 10}" stroke-width="${size}" stroke-linecap="round" fill="none"/>`,
    )
    .join('');
}

const LETTERS = font.letters as unknown as Readonly<Record<string, readonly [advance: number, outline: string]>>;

/** Names on the sky: each keeps clear of the ones before it, or is left out when it has nowhere to stand. */
class Names {
  readonly taken: Box[] = [];
  /** A line the names keep off while any other spot is free. */
  line: readonly Point[] = [];
  readonly used = new Set<string>();
  private readonly drawn: string[] = [];

  static width(text: string, size: number): number {
    return ([...text].reduce((sum, letter) => sum + (LETTERS[letter]?.[0] ?? 0), 0) * size) / font.unitsPerEm;
  }

  /** Tries each spot in turn, off the line first: a spot is where the text's middle and baseline go. */
  add(text: string, size: number, spots: readonly Point[], opacity = 1): void {
    if (!this.place(text, size, spots, opacity, true)) this.place(text, size, spots, opacity, false);
  }

  private place(text: string, size: number, spots: readonly Point[], opacity: number, offLine: boolean): boolean {
    const half = Names.width(text, size) / 2;
    for (const { x, y } of spots) {
      const box = { left: x - half - 5, top: y - size * 0.75, right: x + half + 5, bottom: y + size * 0.28 };
      const clear =
        box.left > 8 &&
        box.right < WIDTH - 8 &&
        box.top > 8 &&
        !this.taken.some((t) => box.left < t.right && t.left < box.right && box.top < t.bottom && t.top < box.bottom);
      const crossed =
        offLine &&
        this.line.some((p) => p.x > box.left && p.x < box.right && p.y > box.top - 3 && p.y < box.bottom + 3);
      if (!clear || crossed) continue;
      this.taken.push(box);
      this.write(text, size, x - half, y, opacity, box);
      return true;
    }
    return false;
  }

  private write(text: string, size: number, left: number, baseline: number, opacity: number, box: Box): void {
    let at = 0;
    const outlines = [...text].map((letter) => {
      const [advance, outline] = LETTERS[letter] ?? [0, ''];
      if (!outline) {
        at += advance;
        return '';
      }
      this.used.add(letter);
      const use = `<use href="#l${letter.charCodeAt(0)}" x="${at}"/>`;
      at += advance;
      return use;
    });
    const scale = Math.round((size / font.unitsPerEm) * 10_000) / 10_000;
    const onGround = baseline > HORIZON;
    const edges = [box.left, box.top, box.right, box.bottom].map(n).join(' ');
    this.drawn.push(
      `<g data-name="${text}" data-box="${edges}" opacity="${opacity}"${onGround ? ' stroke="none"' : ''} transform="translate(${n(left)} ${n(baseline)}) scale(${scale} -${scale})">${outlines.join('')}</g>`,
    );
  }

  /** The names, each edged in the sky's own color so it reads over stars and lines. */
  draw(edge: string): string {
    return `<g fill="#f1ead9" stroke="${edge}" stroke-opacity=".5" stroke-width="90" stroke-linejoin="round" paint-order="stroke">${this.drawn.join('')}</g>`;
  }

  outlines(): string {
    return [...this.used]
      .map((letter) => `<path id="l${letter.charCodeAt(0)}" d="${LETTERS[letter]?.[1] ?? ''}"/>`)
      .join('');
  }
}

/** Where a name may stand by a mark: right, left, over, under, then farther out. */
function spotsBy({ x, y }: Point, gap: number, text: string, size: number): Point[] {
  const half = Names.width(text, size) / 2;
  const middle = y + size * 0.25;
  const near = [
    { x: x + gap + half, y: middle },
    { x: x - gap - half, y: middle },
    { x, y: y - gap },
    { x, y: y + gap + size * 0.7 },
  ];
  const far = [1, -1].flatMap((side) =>
    [-1, 1, -2, 2].map((step) => ({ x: x + side * (gap + half), y: middle + step * size })),
  );
  return [...near, ...far];
}

const hillPath = (points: readonly (readonly [number, number])[]): string =>
  `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

const HILLS_DRAWN = HILLS.map((ridge, i) => {
  const line = hillPath([[-4, HEIGHT], ...ridge.line, [WIDTH + 4, HEIGHT]]);
  const standing = [...ridge.trees, ...ridge.roofs].map(hillPath).join('');
  const windows = ridge.windows.map(([x, y]) => `M${n(x)} ${n(y)}h2v2h-2z`).join('');
  return (
    `<linearGradient id="h${i}" gradientUnits="userSpaceOnUse" x1="0" y1="${n(ridge.shadeTop)}" x2="0" y2="${HEIGHT}"><stop stop-color="rgb(${ridge.top.join(' ')})"/><stop offset=".35" stop-color="rgb(${ridge.bottom.join(' ')})"/></linearGradient>` +
    `<path d="${line}" fill="url(#h${i})"/>` +
    (standing ? `<path d="${standing}" fill="rgb(${ridge.top.join(' ')})"/>` : '') +
    (windows ? `<path d="${windows}" fill="#ffcf8f" fill-opacity=".92"/>` : '')
  );
}).join('');

const MONTHS = 'January February March April May June July August September October November December'.split(' ');

/** The place's own clock and date, written out: "21:00" and "21 December 2026". */
function clockAt(at: Date): { time: string; date: string } {
  const local = new Date(at.getTime() + timeZoneOffsetMinutes(at.getTime(), SKY_PLACE.timeZone) * 60_000);
  const two = (v: number): string => String(v).padStart(2, '0');
  return {
    time: `${two(local.getUTCHours())}:${two(local.getUTCMinutes())}`,
    date: `${local.getUTCDate()} ${MONTHS[local.getUTCMonth()]} ${local.getUTCFullYear()}`,
  };
}

const softLight = (id: string, color: string, middle: number): string =>
  `<radialGradient id="${id}"><stop stop-color="${color}" stop-opacity="${middle}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

/** The Moon at its phase: the lit side toward the Sun, the night side faintly lit by earthshine. */
function drawMoon(at: Point & Horizontal, sun: Horizontal, elongation: number): string {
  const r = MOON_RADIUS;
  const edge = r + 2;
  const terminator = r * Math.cos(elongation * DEG);
  const night = `M0 -${edge}A${edge} ${edge} 0 0 0 0 ${edge}A${n(Math.abs(terminator))} ${edge} 0 0 ${terminator > 0 ? 0 : 1} 0 -${edge}Z`;
  const maria = MARIA.map(
    ([x, y, size]) => `<circle cx="${n(x * r)}" cy="${n(y * r)}" r="${n(size * r)}" fill="url(#maria)"/>`,
  ).join('');
  const lit = (1 - Math.cos(elongation * DEG)) / 2;
  return `<g data-body="Moon" transform="translate(${n(at.x)} ${n(at.y)})"><circle r="${r * 6}" fill="url(#halo)" opacity="${n(0.3 + lit)}"/><g clip-path="url(#disc)"><circle r="${r}" fill="url(#moon)"/><g filter="url(#soft)">${maria}</g><path d="${night}" transform="rotate(${n(towardSun(at, sun) / DEG)})" fill="#0a0e1c" fill-opacity=".86" filter="url(#soft)"/></g></g>`;
}

/** The sky over Kyoto at a moment, 1200 by 520. The social cards leave out what is written on the ground. */
export function skyImage(at: Date, { ground = true }: { ground?: boolean } = {}): string {
  const lst = localSiderealDegrees(at, SKY_PLACE.lon);
  const stand = (ra: number, dec: number): Horizontal => horizontal(ra, dec, lst, SKY_PLACE.lat);
  const marks = bodies(at).map((body) => {
    const where = stand(body.ra, body.dec);
    return { ...body, ...where, ...project(where) };
  });
  const sun = marks.find((m) => m.name === 'Sun');
  if (!sun) throw new Error('the sky has no Sun');
  const day = daylightAt(sun.alt);
  const starlight = 1 - 0.97 * day;
  const tint = seasonTint(sun.lon);
  /** Smaller by day than the home page's, so the Sun's name fits beside it. */
  const sunGlow = 60 + 30 * day;
  const names = new Names();

  /** How brightly a body shows: by day only the Sun, the Moon and the two brightest planets do. */
  const shine = (name: BodyName): number => {
    if (name === 'Sun' || name === 'Moon') return 1;
    return name === 'Venus' || name === 'Jupiter' ? Math.max(1 - day, 0.45) : 1 - day;
  };
  const visible = marks.filter((m) => inView(m) && shine(m.name) > 0.2);
  const pathAt = (lon: number): PathPoint => {
    const { ra, dec } = eclipticToEquatorial(lon, 0);
    const where = stand(ra, dec);
    return { ...project(where), alt: where.alt };
  };
  const path = Array.from({ length: 480 }, (_, i) => pathAt(i * 0.75))
    .filter((p) => p.alt > -1.5)
    .sort((a, b) => a.x - b.x);
  names.line = path;
  for (const m of visible) {
    const r = m.name === 'Moon' ? 24 : m.name === 'Sun' ? 18 : 9;
    names.taken.push({ left: m.x - r, right: m.x + r, top: m.y - r, bottom: m.y + r });
  }
  const spoken = (name: BodyName): string => (name === 'Moon' || name === 'Sun' ? `the ${name}` : name);
  for (const m of visible) {
    const gap = m.name === 'Moon' ? 28 : m.name === 'Sun' ? sunGlow * 0.72 : 15;
    names.add(spoken(m.name), BODY_SIZE, spotsBy(m, gap, spoken(m.name), BODY_SIZE));
  }

  const { time, date } = clockAt(at);
  if (ground) nameGround(names, time);
  nameSunsPath(path, names);
  const stars = starlight > 0.1 ? drawStars(stand, starlight, names) : '';
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-labelledby="t">`,
    `<title id="t">The real sky over ${SKY_PLACE.name} at ${time} on ${date}</title>`,
    '<style>@media (prefers-reduced-motion:no-preference){.t1,.t2,.t3{animation:t 3.1s ease-in-out infinite alternate}.t2{animation-duration:4.3s;animation-delay:-1.7s}.t3{animation-duration:5.9s;animation-delay:-3.2s}.b{animation:b 4.8s ease-in-out infinite alternate}}@keyframes t{from{opacity:1}to{opacity:.6}}@keyframes b{from{opacity:.6}to{opacity:1}}</style>',
    skyBackground(sun, day, tint),
    drawPath(at, path, pathAt),
    stars,
    visible
      .map((m) => {
        if (m.name === 'Moon') return drawMoon(m, sun, m.elongation ?? 90);
        const [x, y] = [n(m.x), n(m.y)];
        if (m.name === 'Sun')
          return `<g data-body="Sun"><circle cx="${x}" cy="${y}" r="${n(sunGlow)}" fill="url(#sun)"/><circle cx="${x}" cy="${y}" r="9" fill="#fff8e8"/></g>`;
        return `<g data-body="${m.name}" opacity="${n(shine(m.name))}"><circle cx="${x}" cy="${y}" r="20" fill="url(#planet)"/><circle cx="${x}" cy="${y}" r="3.8" fill="#fff0d4"/></g>`;
      })
      .join(''),
    HILLS_DRAWN,
    `<defs>${names.outlines()}</defs>${names.draw(rgb(skyStops(day, tint)[1] as Rgb))}`,
    '</svg>',
  ].join('');
}

function skyBackground(sun: Horizontal & Point, day: number, tint: Rgb): string {
  const offsets = [0, 0.55, 0.86, 1];
  const stops = skyStops(day, tint).map((stop, i) => `<stop offset="${offsets[i]}" stop-color="${rgb(stop)}"/>`);
  const dusk = sun.alt > -16 && sun.alt < 8 ? clamp(0.34 * (1 - Math.abs(sun.alt + 4) / 12)) : 0;
  return [
    '<defs>',
    `<linearGradient id="sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${HORIZON}">${stops.join('')}</linearGradient>`,
    softLight('dusk', 'rgb(226 134 86)', dusk),
    `<radialGradient id="town"><stop stop-color="${rgb(tint)}" stop-opacity=".55"/><stop offset=".45" stop-color="${rgb(tint)}" stop-opacity=".16"/><stop offset="1" stop-color="${rgb(tint)}" stop-opacity="0"/></radialGradient>`,
    softLight('cloud', 'rgb(226 220 210)', 1),
    softLight('sun', 'rgb(255 236 190)', 0.8),
    softLight('planet', 'rgb(255 232 196)', 0.55),
    softLight('halo', 'rgb(255 244 222)', 0.18),
    softLight('maria', 'rgb(120 118 112)', 0.5),
    '<radialGradient id="moon" cx=".43" cy=".43" r=".57"><stop stop-color="#fbf6e8"/><stop offset=".7" stop-color="#eee6d2"/><stop offset="1" stop-color="#c7bea9"/></radialGradient>',
    `<clipPath id="disc"><circle r="${MOON_RADIUS}"/></clipPath>`,
    '<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>',
    '</defs>',
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>`,
    dusk > 0
      ? `<circle cx="${n(project({ alt: 0, az: sun.az }).x)}" cy="${HORIZON}" r="${WIDTH / 2}" fill="url(#dusk)"/>`
      : '',
    `<circle cx="${n(townAt(WIDTH))}" cy="${HORIZON - 4}" r="190" fill="url(#town)" opacity="${n(1 - day)}"/>`,
  ].join('');
}

function drawStars(stand: (ra: number, dec: number) => Horizontal, starlight: number, names: Names): string {
  deepSky ??= scatterDeepSky();
  const fade = (alt: number): number => clamp((alt + 1) / 14) * starlight;
  const seen = <T extends Speck>(specks: readonly T[]): (T & Point)[] =>
    specks.flatMap((s) => {
      const where = stand(s.ra, s.dec);
      const at = project(where);
      return inView(at) ? [{ ...s, ...at, alpha: s.alpha * fade(where.alt) }] : [];
    });

  const clouds = seen(deepSky.clouds).map(
    (c) =>
      `<circle cx="${Math.round(c.x)}" cy="${Math.round(c.y)}" r="${Math.round(c.r)}" opacity="${c.alpha.toFixed(3)}"/>`,
  );
  const stars = STARS.map(([name, ra, dec, magnitude, color]) => {
    const where = stand(ra, dec);
    return { name, magnitude, color, alt: where.alt, ...project(where) };
  }).filter(inView);
  const byName = new Map(stars.map((s) => [s.name, s]));
  const figures = FIGURES.flatMap(([a, b]) => {
    const [from, to] = [byName.get(a), byName.get(b)];
    if (!from || !to || Math.abs(from.x - to.x) > 200) return [];
    return [`M${n(from.x)} ${n(from.y)}L${n(to.x)} ${n(to.y)}`];
  });
  const drawn = stars.map((s, i) => {
    const color = rgb(starColor(s.color));
    const r = Math.max(0.75, 3 - 0.6 * s.magnitude);
    const at = `cx="${n(s.x)}" cy="${n(s.y)}"`;
    const bright = s.magnitude < 1.7;
    const halo = bright ? `${softLight(`g${i}`, color, 0.34)}<circle ${at} r="${n(r * 6)}" fill="url(#g${i})"/>` : '';
    return `<g class="t${(i % 3) + 1}" fill="${color}" fill-opacity="${fade(s.alt).toFixed(2)}">${halo}<circle ${at} r="${n(r)}"/></g>`;
  });
  for (const s of stars.filter((star) => NAMED_STARS.has(star.name)).sort((a, b) => a.magnitude - b.magnitude)) {
    const text = s.name === 'Alcyone' ? 'Pleiades' : s.name;
    names.add(text, STAR_SIZE, spotsBy(s, 11, text, STAR_SIZE).slice(0, 4), 0.72);
  }
  return [
    '<g data-layer="stars">',
    `<g fill="url(#cloud)">${clouds.join('')}</g>`,
    dots(seen(deepSky.grains), 1, 'rgb(220 216 218)'),
    dots(seen(deepSky.field), 1.3, 'rgb(240 236 226)'),
    `<path d="${figures.join('')}" stroke="#f1ead9" stroke-opacity="${(0.12 * starlight).toFixed(2)}" stroke-width=".8" fill="none"/>`,
    drawn.join(''),
    '</g>',
  ].join('');
}

/** What is written on the ground: the place and its clock, and the compass points. */
function nameGround(names: Names, time: string): void {
  names.add(`the real sky over ${SKY_PLACE.name} at ${time}`, 24, [{ x: WIDTH / 2, y: HEIGHT - 20 }], 0.78);
  for (const [text, az] of [
    ['E', 90],
    ['S', 180],
    ['W', 270],
  ] as const)
    names.add(text, 19, [{ x: project({ alt: 0, az }).x, y: HORIZON + 34 }], 0.58);
}

/** The Sun's path is named beside itself, on the inner side of its curve. */
function nameSunsPath(path: readonly PathPoint[], names: Names): void {
  const text = 'the Sun’s path';
  const half = Names.width(text, STAR_SIZE) / 2;
  const up = path.filter((p) => p.alt > 18);
  const spots = [0.7, 0.3, 0.8, 0.2, 0.6, 0.4, 0.9, 0.1].flatMap((share) => {
    const p = up[Math.floor(share * up.length)];
    if (!p) return [];
    const inward = p.x < WIDTH / 2 ? 1 : -1;
    return [
      { x: p.x, y: p.y + 32 },
      { x: p.x + inward * (half * 0.6), y: p.y + 36 },
      { x: p.x + inward * (half + 18), y: p.y + 10 },
    ];
  });
  names.add(text, STAR_SIZE, spots, 0.78);
}

/** The Sun's path with the three traditions' scales on it: 27 nakshatras, 64 gates, 24 solar terms. */
function drawPath(at: Date, path: readonly PathPoint[], pathAt: (lon: number) => PathPoint): string {
  const d = path
    .filter((_, i) => i % 2 === 0)
    .map((p, i, shown) => {
      const before = shown[i - 1];
      return `${before && p.x - before.x <= 60 ? 'L' : 'M'}${n(p.x)} ${n(p.y)}`;
    })
    .join('');
  const tick = (lon: number, from: number, to: number): string => {
    const p = pathAt(lon);
    if (p.alt < 1) return '';
    const [a, b] = [pathAt(lon - 0.3), pathAt(lon + 0.3)];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const up = b.x > a.x ? 1 : -1;
    const [nx, ny] = [((b.y - a.y) / length) * up, (-(b.x - a.x) / length) * up];
    return `M${n(p.x + nx * from)} ${n(p.y + ny * from)}L${n(p.x + nx * to)} ${n(p.y + ny * to)}`;
  };
  const scale = (count: number, start: number, span: number, from: number, to: number): string =>
    Array.from({ length: count }, (_, k) => tick(start + k * span, from, to)).join('');
  const ticks =
    scale(27, lahiriAyanamsa(at), NAKSHATRA_SPAN, 4, 13) +
    scale(64, GATE_START, GATE_SPAN, -2.5, 2.5) +
    scale(24, 0, 15, -4, -11);
  const top = HORIZON - 88 * SCALE;
  const meridian = Array.from({ length: 8 }, (_, i) => `M${WIDTH / 2 - 4} ${n(HORIZON - (i + 1) * 10 * SCALE)}h8`);
  return [
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round">',
    `<path d="M${WIDTH / 2} ${HORIZON}V${n(top)}${meridian.join('')}" stroke="#f1ead9" stroke-opacity=".2" stroke-width=".9"/>`,
    `<g class="b" stroke="#ffd6a0"><path d="${d}" stroke-opacity=".07" stroke-width="22"/><path d="${d}" stroke-opacity=".11" stroke-width="9"/></g>`,
    `<path d="${d}" stroke="#ffe2b4" stroke-opacity=".62" stroke-width="1.1"/>`,
    `<path d="${ticks}" stroke="#ffe2b4" stroke-opacity=".58" stroke-linecap="butt"/>`,
    '</g>',
  ].join('');
}

let kept: { minute: number; image: string } | null = null;

/** The sky as of this minute, drawn once however often it is asked for: a busy README costs one drawing a minute. */
export function skyNow(nowMs: number, draw: (at: Date) => string = skyImage): string {
  const minute = Math.floor(nowMs / 60_000);
  if (kept?.minute !== minute) kept = { minute, image: draw(new Date(minute * 60_000)) };
  return kept.image;
}
