import type { ChartEnvelope } from '@yuhd/engine';
import { type EclipticPositions, skyMoment } from '../chart/birth-sky.ts';
import { SKY_BODIES, type SkyBody } from '../chart/links.ts';
import { BRANCHES, GRAHA_NAMES, isKey, SIGN_NAMES, STEMS } from '../chart/names.ts';
import { sharedNames } from './shared-names.ts';

/** One dated turn of the year a reading was written for, as its prompt gave it, named short by its tag. */
export type YearEvent = { date: string; id: string; label: string };

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
/** A year line's date, the words before its first colon: "January 24, 2027". */
const DATE = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/;
const pad = (n: number): string => String(n).padStart(2, '0');

function pillarHan(pillar: string): string | null {
  const [stem = '', branch = ''] = pillar.split('-');
  return isKey(STEMS, stem) && isKey(BRANCHES, branch) ? `${STEMS[stem].han}${BRANCHES[branch].han}` : null;
}

/** "Jupiter into Cancer", "Rahu begins", 丁未: a turn's name from its tag, short enough to sit on the arc. */
function labelOf(id: string): string | null {
  const [system, field = '', ...rest] = id.split(':');
  if (system === 'jy' && field === 'transit') {
    const [body = '', sign = ''] = rest;
    return isKey(GRAHA_NAMES, body) && isKey(SIGN_NAMES, sign) ? `${GRAHA_NAMES[body]} into ${SIGN_NAMES[sign]}` : null;
  }
  if (system === 'jy' && field === 'dasha') {
    const lord = rest.at(-1) ?? '';
    return isKey(GRAHA_NAMES, lord) ? `${GRAHA_NAMES[lord]} begins` : null;
  }
  if (system === 'bz' && (field === 'annual' || field === 'luck')) return pillarHan(rest.at(-1) ?? '');
  return null;
}

/**
 * A line of the prompt's "The next 12 months", `- Month D, YYYY: what turns ⟦id⟧`, split by plain string search: an
 * imported file's prompt may hold any line, and a regular expression over the whole of a long one can take seconds.
 */
function splitEvent(line: string): { date: string; id: string } {
  const text = line.trimEnd();
  const colon = text.indexOf(': ');
  const open = text.lastIndexOf('⟦');
  if (!text.startsWith('- ') || colon < 0 || open < colon || !text.endsWith('⟧')) return { date: '', id: '' };
  const id = text.slice(open + 1, -1);
  return { date: text.slice(2, colon), id: id.includes('⟧') ? '' : id };
}

/** The year's dated turns as the prompt gave them (`prompt.ts`'s "The next 12 months"); none without that section. */
export function yearEvents(prompt: string): YearEvent[] {
  const lines = prompt.split('\n');
  const start = lines.indexOf('### The next 12 months');
  if (start < 0) return [];
  const events: YearEvent[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('#')) break;
    const { date, id } = splitEvent(line);
    const [, month = '', day = '', year = ''] = DATE.exec(date) ?? [];
    const label = labelOf(id);
    if (!label || !MONTHS.includes(month)) continue;
    events.push({ date: `${year}-${pad(MONTHS.indexOf(month) + 1)}-${pad(Number(day))}`, id, label });
  }
  return events;
}

const PAD = 24;
const DAY_MS = 86_400_000;
/** Narrower than this, a figure names only what the reading cites, so its names stay at their size. */
const NARROW = 500;
const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const round = (n: number): number => Math.round(n * 10) / 10;

type Side = 'above' | 'below';
/** A turn's name: centered at `x`, which keeps it inside the figure near the year's ends, `width` pixels wide. */
export type TurnName = { above: boolean; x: number; width: number };
export type ArcTurn = { label: string; lit: boolean; x: number; y: number; name: TurnName | null };
export type YearArc = { path: string; turns: ArcTurn[]; months: { name: string; x: number }[] };

/** The room a turn's name takes at 13px: Han characters are square, the italic Latin about half as wide. */
function nameWidth(label: string): number {
  return [...label].reduce((sum, char) => sum + (/\p{Script=Han}/u.test(char) ? 13 : 6.4), 0);
}
/** The space kept between two names on one side of the arc. */
const NAME_GAP = 8;

/** Where a name `width` wide is centered nearest `x` while it stays between `left` and `right`. */
function inside(x: number, width: number, left: number, right: number): number {
  return Math.min(Math.max(x, left + width / 2), right - width / 2);
}

/** A pratyantar dasha lasts weeks: the arc shows one only when the reading cites it. */
const isPratyantar = (id: string): boolean => id.startsWith('jy:dasha:') && id.split(':').length === 5;

/**
 * The year ahead as an arc of dated turns (the comps' decision 2), `width` pixels wide: the twelve months from the
 * reading's moment along a rising and falling line, the turns its page cites lit, and the names taking turns above and
 * below it, or the other side when theirs is taken, or none when neither has room. A narrow page names only the cited
 * turns.
 */
export function yearArc(
  events: readonly YearEvent[],
  asOfUtc: string,
  width: number,
  cited: ReadonlySet<string>,
): YearArc {
  const t0 = Date.parse(asOfUtc);
  const t1 = t0 + 365 * DAY_MS;
  const span = width - PAD * 2;
  const narrow = width < NARROW;
  const xAt = (t: number): number => PAD + ((t - t0) / (t1 - t0)) * span;
  const yAt = (x: number): number => 120 - 70 * Math.sin(((x - PAD) / span) * Math.PI);
  const points: string[] = [];
  for (let x = PAD; x <= width - PAD; x += 6) points.push(`${round(x)} ${round(yAt(x))}`);
  const taken = { above: Number.NEGATIVE_INFINITY, below: Number.NEGATIVE_INFINITY };
  let last: Side = 'below';
  const turns = events
    .filter((e) => !isPratyantar(e.id) || cited.has(e.id))
    .map((e) => ({ e, t: Date.parse(`${e.date}T12:00:00Z`) }))
    .filter(({ t }) => t > t0 && t < t1)
    .map(({ e, t }): ArcTurn => {
      const x = round(xAt(t));
      const lit = cited.has(e.id);
      const named = Math.ceil(nameWidth(e.label));
      const nameX = inside(x, named, 0, width);
      const preferred: Side = last === 'above' ? 'below' : 'above';
      const fallback: Side = preferred === 'above' ? 'below' : 'above';
      const side = [preferred, fallback].find((s) => nameX - named / 2 > taken[s] + NAME_GAP);
      const name = (!narrow || lit) && side ? { above: side === 'above', x: round(nameX), width: named } : null;
      if (name && side) {
        taken[side] = nameX + named / 2;
        last = side;
      }
      return { label: e.label, lit, x, y: round(yAt(x)), name };
    });
  // Each month's name stands at its first day: every other month on a wide page, every fourth on a narrow one.
  const step = narrow ? 4 : 2;
  const from = new Date(t0);
  const months = Array.from({ length: 12 }, (_, i) => Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1 + i, 1))
    .filter((t, i) => i % step === 0 && t < t1)
    .map((t) => ({ name: MONTH_NAMES[new Date(t).getUTCMonth()] ?? '', x: round(xAt(t)) }));
  return { path: `M${points.join(' L')}`, turns, months };
}

export type ChapterSpan = { name: string; from: number; to: number; lit: boolean; named: boolean };
export type ChapterPillar = { han: string; x: number; to: number; lit: boolean };
/** `hereLabel` centers "you are here" over `here` where it fits inside the page, `hereWidth` pixels wide. */
export type Chapter = {
  mahas: ChapterSpan[];
  lucks: ChapterPillar[];
  here: number;
  hereLabel: number;
  hereWidth: number;
};

const HERE = 'you are here';
/** How many years the chapter figure shows: sixty, from the birth or from 45 years before the reading. */
const YEARS = 60;
const yearOf = (iso: string): number => {
  const d = new Date(iso);
  return d.getUTCFullYear() + (Date.parse(iso) - Date.UTC(d.getUTCFullYear(), 0, 1)) / (365.25 * DAY_MS);
};

/**
 * This chapter (the comps' decision 2): the maha dashas, then the luck pillars, along sixty years, with the ones the
 * reading was written in lit and "you are here" at its moment.
 */
export function chapterOf(envelope: ChartEnvelope, asOfUtc: string, width: number): Chapter {
  const now = yearOf(asOfUtc);
  const start = Math.max(yearOf(skyMoment(envelope.input).toISOString()), now - 45);
  const end = start + YEARS;
  const xAt = (year: number): number =>
    round(PAD + ((Math.min(end, Math.max(start, year)) - start) / YEARS) * (width - PAD * 2));
  const mahas = (envelope.jyotish.dashas ?? []).flatMap((maha): ChapterSpan[] => {
    const [s, e] = [yearOf(maha.startUtc), yearOf(maha.endUtc)];
    if (e <= start || s >= end) return [];
    const [from, to] = [xAt(s), xAt(e)];
    return [{ name: GRAHA_NAMES[maha.lord], from, to, lit: s <= now && now < e, named: to - from >= 40 }];
  });
  const lucks = (envelope.bazi.luck?.pillars ?? []).flatMap((pillar): ChapterPillar[] => {
    const [s, e] = [yearOf(pillar.startUtc), yearOf(pillar.endUtc)];
    if (s < start || s >= end) return [];
    return [
      { han: pillarHan(`${pillar.stem}-${pillar.branch}`) ?? '', x: xAt(s), to: xAt(e), lit: s <= now && now < e },
    ];
  });
  const here = xAt(now);
  const hereWidth = Math.ceil(nameWidth(HERE));
  return { mahas, lucks, here, hereLabel: round(inside(here, hereWidth, 0, width)), hereWidth };
}

export type RingBody = {
  body: SkyBody;
  x: number;
  y: number;
  lit: boolean;
  name: { x: number; y: number; anchor: 'start' | 'end'; text: string; width: number } | null;
};
/** A lit name that would sit on another body or name moves this far, a line at a time. */
const NAME_LINE = 13;
/** How far outside the ring a name starts, so it never sits on the ring or a body on it. */
const NAME_OUT = 9;
/**
 * Where a name may sit, from where it would at its own body: there, a line down, a line up, then two, the near five;
 * past them, further out a line at a time, for a crowd too thick for the near five.
 */
const RING_NAME_STEPS = Array.from({ length: 17 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * NAME_LINE);
const RING_NAME_NEAR = 5;
/** Earth and the south node are the points opposite the Sun and the north node: a ring of the sky leaves them out. */
const RING_BODIES = SKY_BODIES.filter((body) => body !== 'earth' && body !== 'south-node');

type RingBox = { left: number; right: number; top: number; bottom: number };
function ringNameBox(name: NonNullable<RingBody['name']>): RingBox {
  const left = name.anchor === 'start' ? name.x : name.x - name.width;
  return { left, right: left + name.width, top: name.y - 10, bottom: name.y + 3 };
}

/**
 * One sky of "Then and now" (the comps' decision 2), and About this reading's (the Saints & Sages comps' decision 10):
 * its bodies around a ring by longitude, the ones the reading cites lit and named outside the ring, on their own side.
 * A name that would sit on another name or on a body moves a line down or up, still hugging the ring, so it stays by
 * its own body; where the near places are all taken it may touch a body, and past that it moves further out, but it
 * never sits on another name, nor below `bounds.bottom`, the lowest baseline above the figure's caption (a deferred
 * minor). Empty while the sky is still being worked out.
 */
export function skyRing(
  positions: EclipticPositions | null,
  lit: readonly SkyBody[],
  ring: { x: number; y: number; r: number },
  bounds: { left: number; right: number; bottom?: number } = {
    left: Number.NEGATIVE_INFINITY,
    right: Number.POSITIVE_INFINITY,
  },
): RingBody[] {
  if (!positions) return [];
  const placed = RING_BODIES.flatMap((body) => {
    const at = positions[body];
    if (!at) return [];
    const t = ((at.lon - 90) * Math.PI) / 180;
    return [{ body, t, x: round(ring.x + ring.r * Math.cos(t)), y: round(ring.y - ring.r * Math.sin(t)) }];
  });
  const out = ring.r + NAME_OUT;
  const taken: RingBox[] = [];
  // Lit bodies on one point share one name, carried by the first of them (a deferred minor).
  const shared = sharedNames(
    RING_BODIES.filter((body) => lit.includes(body)),
    (body) => positions[body]?.lon ?? null,
  );
  return placed.map(({ body, t, x, y }): RingBody => {
    if (!lit.includes(body)) return { body, x, y, lit: false, name: null };
    const text = shared.get(body);
    if (!text) return { body, x, y, lit: true, name: null };
    const right = x > ring.x;
    const width = Math.ceil(nameWidth(text));
    const names = RING_NAME_STEPS.map((step) => {
      // A place under the lowest baseline is drawn up to it, so the name stays above the figure's caption.
      const baseline = Math.min(ring.y - out * Math.sin(t) + 4 + step, bounds.bottom ?? Number.POSITIVE_INFINITY);
      // Its letters' middle sits on a circle just outside the ring, so a moved name still hugs it.
      const reach = Math.sqrt(Math.max(out * out - (baseline - 4 - ring.y) ** 2, 0));
      // A name runs outward from its body; at the figure's edge it comes back in, so it never runs past it.
      const nameX = right
        ? Math.min(ring.x + reach, bounds.right - width)
        : Math.max(ring.x - reach, bounds.left + width);
      return {
        x: round(nameX),
        y: round(baseline),
        anchor: right ? ('start' as const) : ('end' as const),
        text,
        width,
      };
    });
    type Name = (typeof names)[number];
    const offNames = (name: Name): boolean => {
      const box = ringNameBox(name);
      return !taken.some((o) => box.left < o.right && o.left < box.right && box.top < o.bottom && o.top < box.bottom);
    };
    const offBodies = (name: Name): boolean => {
      const box = ringNameBox(name);
      return !placed.some(
        (o) =>
          o.body !== body && o.x >= box.left - 3 && o.x <= box.right + 3 && o.y >= box.top - 3 && o.y <= box.bottom + 3,
      );
    };
    const clear = (n: Name): boolean => offNames(n) && offBodies(n);
    const [near, far] = [names.slice(0, RING_NAME_NEAR), names.slice(RING_NAME_NEAR)];
    const name = near.find(clear) ?? near.find(offNames) ?? far.find(clear) ?? far.find(offNames) ?? (names[0] as Name);
    taken.push(ringNameBox(name));
    return { body, x, y, lit: true, name };
  });
}
