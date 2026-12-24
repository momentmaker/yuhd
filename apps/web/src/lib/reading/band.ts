import type { EclipticPositions } from '../chart/birth-sky.ts';
import { bodyOfId, SKY_BODIES, type SkyBody } from '../chart/links.ts';
import { HD_BODY_NAMES } from '../chart/names.ts';
import { type BookPage, citationsOf } from './book.ts';
import type { Block } from './markdown.ts';

/** The sky band across the top of the page (the comps' decision 6), in CSS pixels. */
export const BAND_HEIGHT = 64;
/** The Sun's path is drawn one and a half times round, so the bodies a page cites always sit together on it. */
const FROM = -180;
const TO = 540;
/** How many degrees of the path one screen's width shows. */
const SHOWN = 300;
/** A name's width on the band, in its 15px italic: about 0.48em a letter. */
const LETTER = 7.2;
/** The least room between two names on one side of the line. */
const GAP = 10;
/** Where the band rests when nothing is lit: the longitudes of the winter sky. */
const REST = 270;

export type Point = { x: number; y: number };
export type BandDot = Point & { body: SkyBody; lit: boolean };
/** A lit body's name, centered on its point, above the line or below it. */
export type BandLabel = Point & { body: SkyBody; name: string; side: 'above' | 'below' };
export type Band = {
  width: number;
  path: string;
  dots: BandDot[];
  labels: BandLabel[];
  /** How far the band slides so the lit bodies sit at the middle of the screen. */
  shift: number;
  /** Where each body sits on the screen, at its copy nearest the middle: the end of its threads and its stardust. */
  homes: ReadonlyMap<SkyBody, Point>;
};

const round = (n: number): number => Math.round(n * 10) / 10;
const bandX = (lon: number, width: number): number => ((lon - FROM) / (TO - FROM)) * width;
/** The path rises and falls gently, so a name above it or below it stays inside the band. */
const bandY = (lon: number): number => 32 - 8 * Math.sin(((lon + 40) / 360) * Math.PI * 2);
const ABOVE = 10;
const BELOW = 19;

/** The mean of some longitudes, the short way round; none for nothing, or for bodies that pull opposite ways. */
export function circularMean(lons: readonly number[]): number | null {
  const x = lons.reduce((sum, lon) => sum + Math.cos((lon * Math.PI) / 180), 0);
  const y = lons.reduce((sum, lon) => sum + Math.sin((lon * Math.PI) / 180), 0);
  if (Math.hypot(x, y) < 1e-9) return null;
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * The shortest stretch of the circle that holds some longitudes: it runs from the far side of their widest gap. Its
 * middle keeps them all on one screen whenever they fit in one, which their mean doesn't when they pull opposite ways.
 */
export function shortestArc(lons: readonly number[]): { middle: number; span: number } | null {
  const sorted = [...new Set(lons.map((lon) => ((lon % 360) + 360) % 360))].sort((a, b) => a - b);
  const first = sorted[0];
  if (first === undefined) return null;
  let start = first;
  let widest = -1;
  sorted.forEach((lon, i) => {
    const next = sorted[i + 1] ?? first + 360;
    if (next - lon > widest) {
      widest = next - lon;
      start = sorted[i + 1] ?? first;
    }
  });
  const span = sorted.length === 1 ? 0 : 360 - widest;
  return { middle: (start + span / 2) % 360, span };
}

function pathOf(width: number): string {
  const points: string[] = [];
  for (let lon = FROM; lon <= TO; lon += 4) points.push(`${round(bandX(lon, width))} ${round(bandY(lon))}`);
  return `M${points.join(' L')}`;
}

/**
 * The band for one screen: every body of the birth sky on the Sun's path, the lit ones named, and the band slid so
 * the shortest stretch of the path that holds them sits at the middle. `view` is the screen's width; the band is
 * wider, so it can glide from page to page.
 */
export function bandOf(positions: EclipticPositions, lit: readonly SkyBody[], view: number): Band {
  const width = (view * (TO - FROM)) / SHOWN;
  const placed = SKY_BODIES.flatMap((body) => {
    const at = positions[body];
    return at ? [{ body, lon: at.lon }] : [];
  }).sort((a, b) => a.lon - b.lon);
  const lons = placed.filter((p) => lit.includes(p.body)).map((p) => p.lon);
  const arc = shortestArc(lons);
  const center = arc && arc.span <= SHOWN ? arc.middle : (circularMean(lons) ?? REST);
  const shift = view / 2 - bandX(center, width);
  const dots: BandDot[] = [];
  const homes = new Map<SkyBody, Point>();
  for (const { body, lon } of placed) {
    const copies = [lon - 360, lon, lon + 360].filter((l) => l >= FROM && l <= TO);
    const nearest = copies.reduce((a, b) => (Math.abs(b - center) < Math.abs(a - center) ? b : a));
    homes.set(body, { x: round(bandX(nearest, width) + shift), y: round(bandY(nearest)) });
    for (const copy of copies) {
      dots.push({
        body,
        x: round(bandX(copy, width)),
        y: round(bandY(copy)),
        lit: copy === nearest && lit.includes(body),
      });
    }
  }
  const labels = labelsOf(dots, { left: -shift, right: view - shift });
  return { width: round(width), path: pathOf(width), dots, labels, shift: round(shift), homes };
}

/** How far inside the screen's edge a name at the edge is kept. */
const EDGE = 4;

/**
 * The lit bodies' names, west to east, each centered on its point: a name that would touch the one before it takes the
 * other side of the line, and a name with no room on either side is left off, its point still lit. Room is measured
 * by the names' own widths, so short names fit closer together than long ones. A name near the screen's edge (`seen`,
 * in the band's own x) comes in to stay whole, off its point's center.
 */
function labelsOf(dots: readonly BandDot[], seen: { left: number; right: number }): BandLabel[] {
  const labels: BandLabel[] = [];
  const end: Record<BandLabel['side'], number> = { above: Number.NEGATIVE_INFINITY, below: Number.NEGATIVE_INFINITY };
  for (const dot of dots.filter((d) => d.lit).sort((a, b) => a.x - b.x)) {
    const name = HD_BODY_NAMES[dot.body];
    const half = (name.length * LETTER) / 2;
    const x = Math.min(Math.max(dot.x, seen.left + EDGE + half), seen.right - EDGE - half);
    const preferred: BandLabel['side'] = labels.at(-1)?.side === 'above' ? 'below' : 'above';
    const other: BandLabel['side'] = preferred === 'above' ? 'below' : 'above';
    const side = [preferred, other].find((s) => x - half - end[s] >= GAP);
    if (!side) continue;
    end[side] = x + half;
    const y = side === 'above' ? dot.y - ABOVE : dot.y + BELOW;
    labels.push({ body: dot.body, name, x: round(x), y: round(y), side });
  }
  return labels;
}

/** The bodies some found tags are about, once each, in the order they are first cited. */
function bodiesOf(ids: readonly string[]): SkyBody[] {
  const out: SkyBody[] = [];
  for (const id of ids) {
    const body = bodyOfId(id);
    if (body && !out.includes(body)) out.push(body);
  }
  return out;
}

/** What a page lights on the band: the bodies its found tags are about. */
export function citedBodies(blocks: readonly Block[]): SkyBody[] {
  return bodiesOf(citationsOf(blocks).flatMap((c) => (c.status === 'found' ? [c.id] : [])));
}

const MOVES = /^jy:(transit|dasha|contact):/;

/** What "Then and now" lights: the bodies whose moments the reading cites, its transits, dashas and contacts. */
export function movingBodies(pages: readonly BookPage[]): SkyBody[] {
  const found = pages.flatMap((page) => citationsOf(page.blocks)).filter((c) => c.status === 'found');
  return bodiesOf(found.map((c) => c.id).filter((id) => MOVES.test(id)));
}
