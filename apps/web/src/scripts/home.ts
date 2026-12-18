import { wheelPoint } from '../components/wheel-geometry';
import { offsetAt } from '../lib/birth/resolve';
import { onProfilesChange } from '../lib/storage/device';
import { migrateKeptSky } from '../lib/storage/migrate-kept-sky';
import { openProfileStore, type Profile } from '../lib/storage/profiles';
import { type BirthConfirmed, prefillBirthForm } from './birth-form';
import { editIdFromHash, type HomeProfiles, homeProfiles, keptSkyOf } from './home-profile';
import { type Body, type BodyName, bodies } from './sky/astro';
import { type SkyEvent, upcomingEvents } from './sky/calendar';
import type { KeptSky } from './sky/kept-sky';
import { findCity, type Place, placeForTimeZone } from './sky/places';
import { seasonTint } from './sky/season';
import { type FrameInfo, type Lore, type Point, type Rect, SkyRenderer } from './sky/sky-renderer';
import {
  factsFor,
  gateOf,
  type MomentFacts,
  nakshatraOf,
  type Pillar,
  pillarChars,
  pillarWords,
  type Reading,
  readingsBorn,
  readingsNow,
  siderealLongitude,
} from './sky/traditions';
import { closePasses } from './sky/transits';

type Mode = 'now' | 'rewinding' | 'born';

const HOVER: Record<string, { body: BodyName; lore: Lore }> = {
  jyotish: { body: 'Moon', lore: 'jyotish' },
  'human-design': { body: 'Sun', lore: 'human-design' },
  bazi: { body: 'Sun', lore: 'bazi' },
};
const ARC_NAME = "the Sun's path";
const ARC_SCALES = '27\u00a0nakshatras · 64\u00a0gates · 24\u00a0solar\u00a0terms';
/** On a phone the three scales take two lines, broken between whole scales. */
const ARC_SCALES_NARROW = '27\u00a0nakshatras · 64\u00a0gates\n24\u00a0solar\u00a0terms';
const SCRUB_DAYS = 30;
const DAY_MS = 86_400_000;
const KEPT = 'Kept on this device.';
const NOT_KEPT = "This window can't keep your sky. It's gone when you close it.";
const FORGOTTEN = 'Everything this site kept on this device is gone.';

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;
/** Labels keep a word's width of air between them sideways, so two names never read as one line. */
const LABEL_GAP = 10;
const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.right + LABEL_GAP && a.right + LABEL_GAP > b.left && a.top < b.bottom && a.bottom > b.top;

function must<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Home page is missing ${selector}`);
  return el;
}

function timeIn(date: Date, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(date);
}

const clockTime = (date: Date, tz: string): string =>
  timeIn(date, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const longDate = (date: Date, tz: string): string =>
  timeIn(date, tz, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (date: Date, tz: string): string =>
  timeIn(date, tz, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const weekday = (date: Date, tz: string): string => timeIn(date, tz, { weekday: 'long' });
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** How far off something is, said the way a person would. */
function whenFrom(from: Date, at: Date, tz: string): string {
  const ms = at.getTime() - from.getTime();
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `In ${Math.max(1, minutes)} minutes`;
  const hours = Math.round(minutes / 60);
  if (hours < 12) return `In ${hours} hour${hours === 1 ? '' : 's'}`;
  const dayOf = (d: Date): string => timeIn(d, tz, { year: 'numeric', month: '2-digit', day: '2-digit' });
  const tomorrow = new Date(from.getTime() + DAY_MS);
  if (dayOf(at) === dayOf(from)) return `Today, ${clockTime(at, tz)}`;
  if (dayOf(at) === dayOf(tomorrow)) return `Tomorrow, ${clockTime(at, tz)}`;
  const days = Math.round(ms / DAY_MS);
  if (days < 7) return `${weekday(at, tz)}, ${clockTime(at, tz)}`;
  return `In ${days} days`;
}

function eventSentence(e: SkyEvent): string {
  switch (e.kind) {
    case 'moon-mansion':
      return `The Moon enters ${e.name}.`;
    case 'sun-gate':
      return `The Sun moves into ${e.name}.`;
    case 'solar-term':
      return `${e.name} begins.`;
    case 'new-moon':
      return 'The Moon is new.';
    case 'full-moon':
      return 'The Moon is full.';
    case 'meteor-peak':
      return `${capitalize(e.name)} peak.`;
  }
}

function scrubOffsetMs(value: number): number {
  const v = clamp(value / 1000, -1, 1);
  return Math.sign(v) * Math.abs(v) ** 2.4 * SCRUB_DAYS * DAY_MS;
}

function offsetWords(ms: number): string {
  const sign = ms < 0 ? '−' : '+';
  const abs = Math.abs(ms);
  if (abs < 60_000) return 'now';
  if (abs < 3_600_000) return `${sign}${Math.round(abs / 60_000)} min`;
  if (abs < DAY_MS) return `${sign}${Math.floor(abs / 3_600_000)} h ${Math.round((abs % 3_600_000) / 60_000)} min`;
  return `${sign}${(abs / DAY_MS).toFixed(abs < 3 * DAY_MS ? 1 : 0)} days`;
}

export function startHome(): void {
  const params = new URLSearchParams(location.search);
  const fixedAt = params.get('at');
  const reducedMotion = params.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const homePlace: Place =
    findCity(params.get('place') ?? '') ?? placeForTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const baseNow = (): Date => (fixedAt ? new Date(fixedAt) : new Date());

  const hero = must<HTMLElement>(document, '#hero');
  hero.classList.toggle('is-still', reducedMotion);
  const stage = must<HTMLElement>(hero, '[data-stage]');
  const labels = must<HTMLElement>(hero, '[data-labels]');
  const title = must<HTMLElement>(hero, '[data-title]');
  const prose = must<HTMLElement>(hero, '[data-prose]');
  const clock = must<HTMLElement>(hero, '[data-clock]');
  const threads = must<SVGSVGElement>(hero, '[data-threads]');
  const readingsList = must<HTMLElement>(hero, '[data-readings]');
  const lead = must<HTMLElement>(hero, '.lead');
  const controls = must<HTMLElement>(lead, '.controls');
  const jump = must<HTMLElement>(lead, '.jump');
  const sigilCaption = must<HTMLElement>(hero, '[data-sigil-caption]');
  const liftControl = must<HTMLElement>(hero, '[data-lift-control]');
  const lift = must<HTMLButtonElement>(hero, '[data-lift]');
  const scrub = must<HTMLInputElement>(hero, '#scrub');
  const scrubOut = must<HTMLOutputElement>(hero, '[data-scrub-out]');
  const nowButton = must<HTMLButtonElement>(hero, '[data-now]');
  const form = must<HTMLFormElement>(document, '[data-form]');
  const formTitle = must<HTMLElement>(form, '[data-form-title]');
  const goLabel = must<HTMLElement>(form, '[data-go-label]');
  const go = must<HTMLButtonElement>(form, '[data-go]');
  const back = must<HTMLButtonElement>(form, '[data-back]');
  const error = must<HTMLElement>(form, '[data-error]');
  const keptRow = must<HTMLElement>(form, '[data-kept-row]');
  const keptText = must<HTMLElement>(form, '[data-kept-text]');
  const profilesLink = must<HTMLAnchorElement>(form, '[data-profiles-link]');
  const notice = must<HTMLElement>(form, '[data-notice]');
  const events = must<HTMLElement>(document, '[data-events]');
  const forYou = must<HTMLElement>(document, '[data-for-you]');
  const forYouText = must<HTMLElement>(forYou, '[data-for-you-text]');
  const forYouProfiles = must<HTMLAnchorElement>(forYou, '[data-for-you-profiles]');
  const readingEls = [...readingsList.querySelectorAll<HTMLElement>('.reading')];

  let mode: Mode = 'now';
  let place = homePlace;
  let offset = 0;
  let moment = baseNow();
  let facts = factsFor(moment, place.lon);
  let kept: KeptSky | null = null;
  let natal: Body[] | null = null;
  let keeps = true;
  let editingId: string | null = null;
  let keptRowId: string | null = null;
  const profilesReady = openProfiles();
  let textBoxes: Rect[] = [];
  let textLines: Rect[] = [];
  let horizon = 620;
  /** The lowest a sky label may sit: above the far ridge, which rises up to about 52px over the horizon. */
  const skyFloor = (): number => horizon - 56;
  let lastInfo: FrameInfo | null = null;
  let threadPaths: SVGPathElement[] = [];
  let pulses: SVGCircleElement[] = [];

  const renderer = new SkyRenderer(must<HTMLCanvasElement>(stage, '[data-sky]'), {
    reducedMotion,
    hills: must<HTMLCanvasElement>(stage, '[data-hills]'),
    onFrame: (info) => {
      lastInfo = info;
      placeLabels(info);
      drawThreads(info);
    },
  });

  // ---- words on the page

  function writeReadings(list: Reading[]): void {
    for (const r of list) {
      const el = readingEls.find((e) => e.dataset['tradition'] === r.tradition);
      if (!el) continue;
      must<HTMLElement>(el, '[data-reading-text]').textContent = r.text;
      must<HTMLElement>(el, '[data-cite]').textContent = `⟦${r.cite}⟧`;
    }
  }

  function nowProse(when: string): [string, HTMLSpanElement] {
    const where = place.name === 'your time zone' ? 'in your time zone' : `over ${place.name}`;
    const more = document.createElement('span');
    more.className = 'prose-more';
    more.textContent = ' Below the hills, three old traditions read it, and every line points back to the sky.';
    return [`The real sky ${where} ${when}, worked out in your browser.`, more];
  }

  function writeNowProse(): void {
    const when =
      offset === 0
        ? `at ${clockTime(moment, place.timeZone)}`
        : `on ${shortDate(moment, place.timeZone)} at ${clockTime(moment, place.timeZone)}`;
    prose.replaceChildren(...nowProse(when));
  }

  /** Moving through time adds a date to the lead; keep room for it so the controls below never move under a finger. */
  function reserveProseRoom(): void {
    prose.style.minHeight = '';
    const shown = [...prose.childNodes];
    const longest = new Date(Date.UTC(2026, 8, 30, 12));
    prose.replaceChildren(...nowProse(`on ${shortDate(longest, place.timeZone)} at 23:59`));
    const room = Math.ceil(prose.getBoundingClientRect().height);
    prose.replaceChildren(...shown);
    prose.style.minHeight = `${room}px`;
  }

  function writeDetails(f: MomentFacts, born: boolean): void {
    const n = f.moon.nakshatra;
    const p = f.pillars;
    const set = (key: string, text: string): void => {
      must<HTMLElement>(document, `[data-now="${key}"]`).textContent = text;
    };
    const moonLead = born ? 'Your Moon was' : offset === 0 ? 'Right now the Moon is' : 'At that moment the Moon is';
    set(
      'jyotish',
      `${moonLead} in ${n.name}, pada ${f.moon.pada}. ${capitalize(n.ruler)} rules it; its symbol is ${n.symbol}, and its deity is ${n.deity}.`,
    );
    set(
      'human-design',
      born
        ? `Your Sun was in gate ${f.sun.gate}.${f.sun.line}, ${f.sun.name}, and your Earth in gate ${f.earth.gate}.${f.earth.line}, ${f.earth.name}.`
        : `The Sun is in gate ${f.sun.gate}.${f.sun.line}, ${f.sun.name}, and the Earth in gate ${f.earth.gate}.${f.earth.line}, ${f.earth.name}. The Sun takes about six days to cross a gate.`,
    );
    const words = (x: Pillar): string => `${pillarWords(x)} (${pillarChars(x)})`;
    set(
      'bazi',
      born
        ? `You were born in a ${words(p.year)} year and a ${words(p.month)} month, on a ${words(p.day)} day. Your day master is ${p.day.stem.polarity.toLowerCase()} ${p.day.stem.element.toLowerCase()}, ${p.day.stem.char}.`
        : `It is a ${words(p.year)} year, a ${words(p.month)} month in the term of ${f.solarTerm}, and a ${words(p.day)} day.`,
    );

    const nakWheel = document.querySelector('[data-wheel="nakshatra"]');
    const moon = f.bodies.find((b) => b.name === 'Moon');
    if (nakWheel && moon) {
      const sidereal = siderealLongitude(moon.lon, moment);
      for (const g of nakWheel.querySelectorAll<SVGGElement>('[data-index]')) {
        g.classList.toggle('is-lit', g.dataset['index'] === String(Math.floor(sidereal / (360 / 27))));
      }
      placeMarker(nakWheel, 'moon', sidereal, 112);
    }
    const gateWheel = document.querySelector('[data-wheel="gates"]');
    const sun = f.bodies.find((b) => b.name === 'Sun');
    if (gateWheel && sun) {
      for (const g of gateWheel.querySelectorAll<SVGGElement>('[data-gate]')) {
        const gate = Number(g.dataset['gate']);
        g.classList.toggle('is-lit', gate === f.sun.gate || gate === f.earth.gate);
      }
      placeMarker(gateWheel, 'sun', sun.lon, 160);
      placeMarker(gateWheel, 'earth', sun.lon + 180, 160);
    }
    for (const [key, pillar] of [
      ['hour', p.hour],
      ['day', p.day],
      ['month', p.month],
      ['year', p.year],
    ] as const) {
      const col = document.querySelector(`[data-pillar="${key}"]`);
      if (!col) continue;
      must<HTMLElement>(col, '[data-part="stem"]').textContent = pillar.stem.char;
      must<HTMLElement>(col, '[data-part="branch"]').textContent = pillar.branch.char;
      must<HTMLElement>(col, '[data-part="words"]').textContent =
        `${pillar.stem.polarity} ${pillar.stem.element} ${pillar.branch.animal}`;
    }
  }

  function placeMarker(svg: Element, name: string, lon: number, radius: number): void {
    const g = svg.querySelector(`[data-marker="${name}"]`);
    if (!g) return;
    const { x, y } = wheelPoint(lon, radius);
    g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  }

  function writeEvents(): void {
    const from = baseNow();
    const list = upcomingEvents(from, 40).slice(0, 6);
    events.replaceChildren(
      ...list.map((e) => {
        const li = document.createElement('li');
        const when = document.createElement('time');
        when.dateTime = e.at.toISOString();
        when.textContent = whenFrom(from, e.at, homePlace.timeZone);
        const what = document.createElement('span');
        what.className = 'event-text';
        what.textContent = eventSentence(e);
        li.append(when, what);
        return li;
      }),
    );
    if (kept && natal) {
      const passes = closePasses(bodies(from), natal, 3).slice(0, 2);
      const said = passes.map(
        (t) =>
          `${t.moving === 'Sun' || t.moving === 'Moon' ? `The ${t.moving}` : t.moving} is ${t.orb.toFixed(1)}° from your birth ${t.natal}.`,
      );
      forYouText.textContent = said.length
        ? `For your kept sky: ${said.join(' ')}`
        : 'Your kept sky is marked on the arc above as dashed rings, one for each body at your birth.';
      forYouProfiles.hidden = !keeps;
      forYou.hidden = false;
    } else {
      forYou.hidden = true;
    }
  }

  function applySeason(): void {
    const sun = facts.bodies.find((b) => b.name === 'Sun');
    if (!sun) return;
    const [r, g, b] = seasonTint(sun.lon);
    hero.style.setProperty('--season', `${r} ${g} ${b}`);
  }

  /** Redraw the sky and the words for the moment shown: now, plus any time the visitor has moved it. */
  function showNow(): void {
    moment = new Date(baseNow().getTime() + offset);
    place = homePlace;
    facts = factsFor(moment, place.lon);
    renderer.setMoment(moment, place);
    writeReadings(readingsNow(facts));
    writeDetails(facts, false);
    writeNowProse();
    applySeason();
    updateLiftControl();
  }

  function updateLiftControl(): void {
    const day = (lastInfo?.sunAltitude ?? -90) > -8;
    if (liftControl.hidden === !day) return;
    liftControl.hidden = !day;
    layout();
  }

  // ---- labels in the sky

  const pool = new Map<string, HTMLElement>();
  /** A label of one line, or of a name line and a facts line. */
  function label(key: string, cls: string, text: string, detail?: string, lang?: string): HTMLElement {
    let el = pool.get(key);
    if (!el) {
      el = document.createElement('div');
      el.className = cls;
      if (lang) el.lang = lang;
      labels.appendChild(el);
      pool.set(key, el);
    }
    const signature = `${text}|${detail ?? ''}`;
    if (el.dataset['text'] !== signature) {
      if (detail === undefined) {
        el.textContent = text;
      } else {
        const name = document.createElement('div');
        name.className = 'n';
        name.textContent = text;
        const line = document.createElement('div');
        line.className = 'f';
        line.textContent = detail;
        el.replaceChildren(name, line);
      }
      el.dataset['text'] = signature;
      el.dataset['w'] = String(el.offsetWidth);
      el.dataset['h'] = String(el.offsetHeight);
    }
    return el;
  }

  function put(el: HTMLElement, x: number, y: number, alpha: number, alignRight = false): Rect {
    const w = Number(el.dataset['w']);
    const h = Number(el.dataset['h']);
    const left = alignRight ? x - w : x;
    el.style.transform = `translate(${left.toFixed(1)}px, ${y.toFixed(1)}px)`;
    el.style.opacity = String(alpha);
    return { left, top: y, right: left + w, bottom: y + h };
  }

  function placeLabels(info: FrameInfo): void {
    const used: Rect[] = [...textBoxes];
    const masks: Rect[] = [...textLines];
    const seen = new Set<string>();
    const show = info.intro > 0.7 ? easeOut((info.intro - 0.7) / 0.3) : 0;
    const width = stage.clientWidth;
    const keep = (r: Rect, key: string): void => {
      used.push(r);
      masks.push({ left: r.left - 6, top: r.top - 4, right: r.right + 6, bottom: r.bottom + 4, strong: true });
      seen.add(key);
    };

    const RANK: BodyName[] = ['Moon', 'Sun', 'Venus', 'Jupiter', 'Mars', 'Saturn', 'Mercury'];
    const tagged = (info.sun.alt >= -0.5 ? [info.sun, ...info.bodies] : info.bodies)
      .slice()
      .sort((a, b) => RANK.indexOf(a.name) - RANK.indexOf(b.name));
    for (const b of tagged) {
      if (b.alt < -0.5 || b.x < 6 || b.x > width - 6) continue;
      const key = `body-${b.name}`;
      const gate = gateOf(b.body.lon);
      const side = b.alt < 8 ? (b.az < 180 ? ', rising' : ', setting') : '';
      const name = b.name === 'Sun' ? `the Sun${side}` : `${b.name}${side}`;
      const detail =
        b.name === 'Sun'
          ? `gate ${gate.gate}.${gate.line} · ${facts.solarTerm}`
          : `${nakshatraOf(b.body.lon, moment).nakshatra.name} · gate ${gate.gate}.${gate.line}`;
      const gap = b.name === 'Moon' ? 26 : 16;
      const sky = skyFloor();
      const fitTag = (el: HTMLElement, sides: Array<'right' | 'left' | 'above' | 'below'>): Rect | null => {
        const w = Number(el.dataset['w']);
        const h = Number(el.dataset['h']);
        const spot = {
          right: [b.x + gap, b.y - h / 2 - 2, false],
          left: [b.x - gap, b.y - h / 2 - 2, true],
          above: [b.x - w / 2, b.y - h - gap + 4, false],
          below: [b.x - w / 2, b.y + gap - 4, false],
        } as const;
        for (const side of sides) {
          const [x, y, right] = spot[side];
          const r = { left: right ? x - w : x, top: y, right: right ? x : x + w, bottom: y + h };
          if (r.left < 8 || r.right > width - 8 || r.top < 64 || r.bottom > sky) continue;
          if (used.some((u) => overlaps(u, r))) continue;
          el.classList.toggle('left', right);
          return put(el, x, y, show, right);
        }
        return null;
      };
      const narrowScreen = width < 600;
      let rect: Rect | null = null;
      if (!narrowScreen || b.name === 'Moon') {
        rect = fitTag(
          label(key, 'tag', name, detail),
          narrowScreen ? ['right', 'left'] : ['right', 'left', 'above', 'below'],
        );
      }
      if (!rect) rect = fitTag(label(key, 'tag', name), ['right', 'left', 'above', 'below']);
      if (rect) keep(rect, key);
    }

    if (info.sun.alt < -0.5) {
      const el = label(
        'sun',
        'sun-mark',
        'the Sun, below the hills',
        innerWidth < 860 ? '' : `gate ${facts.sun.gate}.${facts.sun.line} · ${facts.solarTerm}`,
      );
      const x = clamp(info.sun.x, Number(el.dataset['w']) + 16, width - 16);
      const h = Number(el.dataset['h']);
      const rows = innerWidth < 860 ? [skyFloor() - h - 4, skyFloor() - 2 * h - 12] : [horizon - h - 10, horizon + 30];
      let r = put(el, x, rows[0] ?? horizon, show, true);
      if (used.some((u) => overlaps(u, r))) r = put(el, x, rows[1] ?? horizon, show, true);
      keep(r, 'sun');
    }

    if (info.sigil && info.sigil.alpha > 0) {
      const { x, y, size } = info.sigil;
      used.push({ left: x - size * 0.5, top: y - size * 0.5, right: x + size * 0.5, bottom: y + size * 0.5 });
      const w = sigilCaption.offsetWidth;
      const h = sigilCaption.offsetHeight;
      const top = y + size * 0.32;
      sigilCaption.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${top.toFixed(1)}px)`;
      sigilCaption.style.opacity = String(info.sigil.alpha);
      keep({ left: x - w / 2, top, right: x + w / 2, bottom: top + h }, 'sigil-caption');
    } else {
      sigilCaption.style.opacity = '0';
    }

    if (info.arcPoints.length && mode !== 'rewinding') {
      const el = label('arc', 'arc-label', ARC_NAME, innerWidth < 860 ? ARC_SCALES_NARROW : ARC_SCALES);
      const w = Number(el.dataset['w']);
      const h = Number(el.dataset['h']);
      const apex = info.arcPoints.reduce((a, b) => (b.y < a.y ? b : a));
      const upper = apex.y + (horizon - apex.y) * 0.45;
      const order = [...info.arcPoints]
        .filter((p) => p.y <= upper)
        .sort((a, b) => Math.abs(a.x - apex.x) - Math.abs(b.x - apex.x));
      const tags = used
        .filter((u) => !textBoxes.includes(u))
        .map((u) => ({ ...u, top: u.top - 10, bottom: u.bottom + 50 }));
      const crowded = (p: Point): boolean =>
        tags.filter((u) => Math.hypot((u.left + u.right) / 2 - p.x, (u.top + u.bottom) / 2 - p.y) < 220).length >= 2;
      const plainTags = used.filter((u) => !textBoxes.includes(u));
      const everyPoint = [...info.arcPoints].sort((a, b) => Math.abs(a.x - apex.x) - Math.abs(b.x - apex.x));
      const passes: Array<{ points: Point[]; blockers: Rect[]; spread: boolean }> = [
        { points: order, blockers: tags, spread: true },
        { points: order, blockers: plainTags, spread: false },
        { points: everyPoint, blockers: plainTags, spread: false },
      ];
      let placed = false;
      for (const pass of passes) {
        for (const p of pass.points) {
          if (pass.spread && crowded(p)) continue;
          for (const top of [p.y - h - 20, p.y + 22]) {
            const r = { left: p.x - w / 2, top, right: p.x + w / 2, bottom: top + h };
            if (r.left < 8 || r.right > width - 8 || r.top < 70 || r.bottom > skyFloor() - 2) continue;
            const pad = { left: r.left - 8, top: r.top - 6, right: r.right + 8, bottom: r.bottom + 6 };
            if ([...textLines, ...pass.blockers].some((u) => overlaps(u, pad))) continue;
            keep(put(el, r.left, r.top, show * 0.95), 'arc');
            placed = true;
            break;
          }
          if (placed) break;
        }
        if (placed) break;
      }
      if (!placed) el.style.opacity = '0';
    }

    for (const g of info.ghosts) {
      const key = `ghost-${g.name}`;
      const el = label(key, 'ghost', `your ${g.name}`);
      const r = put(el, g.x + 9, g.y + 6, show * 0.9);
      if (used.some((u) => overlaps(u, r))) el.style.opacity = '0';
      else keep(r, key);
    }

    const hiddenLore = new Set<string>();
    for (const l of info.lore) {
      const key = `lore-${l.key}`;
      const el = label(key, l.han ? 'lore han' : 'lore', l.text, undefined, l.han ? 'zh' : undefined);
      const w = Number(el.dataset['w']);
      const h = Number(el.dataset['h']);
      const ring = { left: l.x - 10, top: l.y - 10, right: l.x + 10, bottom: l.y + 10 };
      const r = put(el, l.x - w / 2, l.han ? l.y - h - 10 : l.y + 10, info.loreAlpha);
      const mark = {
        left: Math.min(r.left, ring.left),
        top: Math.min(r.top, ring.top),
        right: Math.max(r.right, ring.right),
        bottom: Math.max(r.bottom, ring.bottom),
      };
      const occupied = [...textLines, ...used.filter((u) => !textBoxes.includes(u))];
      const offSky = r.left < 4 || r.right > width - 4 || mark.bottom > skyFloor();
      if (offSky || occupied.some((u) => overlaps(u, mark))) {
        el.style.opacity = '0';
        hiddenLore.add(l.key);
        continue;
      }
      keep(r, key);
    }
    renderer.setHiddenLore(hiddenLore);

    let starCount = 0;
    for (const s of info.stars) {
      if (starCount >= 6 || s.y > skyFloor() - 18 || info.loreAlpha > 0.3) continue;
      const key = `star-${s.name}`;
      const el = label(key, 'starname', s.name);
      const r = put(el, s.x + 10, s.y - 26, show * 0.9);
      if (r.left < 4 || r.right > width - 8 || used.some((u) => overlaps(u, r))) {
        el.style.opacity = '0';
        continue;
      }
      keep(r, key);
      starCount++;
    }

    for (const [az, text] of [
      [45, 'NE'],
      [90, 'E'],
      [135, 'SE'],
      [225, 'SW'],
      [270, 'W'],
      [315, 'NW'],
    ] as const) {
      const p = renderer.project(az, 0);
      if (p.x < 24 || p.x > width - 24) continue;
      const key = `compass-${text}`;
      const el = label(key, 'compass', text);
      put(el, p.x - Number(el.dataset['w']) / 2, horizon + 14, show * 0.9);
      seen.add(key);
    }

    info.meteors.forEach((m, i) => {
      const key = `meteor-${i}`;
      const el = label(key, 'meteor-label', m.text);
      put(el, m.x + 8, m.y + 4, m.alpha);
      seen.add(key);
    });

    for (const [key, el] of pool) if (!seen.has(key)) el.style.opacity = '0';
    hero.classList.toggle('is-day', info.daylight > 0.45);
    renderer.setMasks(masks);
  }

  // ---- threads from the moment to the readings

  function buildThreads(): void {
    threads.replaceChildren();
    threadPaths = [];
    pulses = [];
    if (stage.clientWidth < 860) return;
    const ns = 'http://www.w3.org/2000/svg';
    for (const el of readingEls) {
      const path = document.createElementNS(ns, 'path');
      path.dataset['tradition'] = el.dataset['tradition'] ?? '';
      threads.appendChild(path);
      threadPaths.push(path);
      const dot = document.createElementNS(ns, 'circle');
      dot.setAttribute('r', '2.4');
      threads.appendChild(dot);
      const pulse = document.createElementNS(ns, 'circle');
      pulse.setAttribute('r', '2');
      threads.appendChild(pulse);
      pulses.push(pulse);
    }
    const foot = document.createElementNS(ns, 'circle');
    foot.setAttribute('r', '3.2');
    foot.dataset['role'] = 'foot';
    threads.appendChild(foot);
    const ring = document.createElementNS(ns, 'circle');
    ring.setAttribute('r', '9');
    ring.setAttribute('class', 'foot-ring');
    ring.dataset['role'] = 'ring';
    threads.appendChild(ring);
  }

  function drawThreads(info: FrameInfo): void {
    if (!threadPaths.length) return;
    const heroBox = hero.getBoundingClientRect();
    const stageBox = stage.getBoundingClientRect();
    const foot: Point = {
      x: stageBox.left - heroBox.left + info.meridianFoot.x,
      y: stageBox.top - heroBox.top + horizon + 2,
    };
    const grow = easeOut((info.intro - 0.62) / 0.3);
    const t = performance.now() / 9600;
    threadPaths.forEach((path, i) => {
      const el = readingEls[i];
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x0 = r.left - heroBox.left;
      const y0 = r.top - heroBox.top;
      const d = `M ${x0.toFixed(1)} ${y0.toFixed(1)} C ${x0.toFixed(1)} ${(y0 - 44).toFixed(1)}, ${foot.x.toFixed(1)} ${(foot.y + 50).toFixed(1)}, ${foot.x.toFixed(1)} ${foot.y.toFixed(1)}`;
      if (path.getAttribute('d') !== d) path.setAttribute('d', d);
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len * (1 - grow)}`;
      const dot = path.nextElementSibling;
      dot?.setAttribute('cx', x0.toFixed(1));
      dot?.setAttribute('cy', y0.toFixed(1));
      dot?.setAttribute('opacity', String(grow));
      const pulse = pulses[i];
      if (pulse) {
        const phase = (t + i / 3) % 1;
        const p = path.getPointAtLength(len * (1 - phase));
        pulse.setAttribute('cx', p.x.toFixed(1));
        pulse.setAttribute('cy', p.y.toFixed(1));
        pulse.setAttribute(
          'opacity',
          reducedMotion || mode === 'rewinding' ? '0' : String(Math.sin(Math.PI * phase) * 0.9 * grow),
        );
      }
    });
    for (const c of threads.querySelectorAll<SVGCircleElement>('[data-role]')) {
      c.setAttribute('cx', foot.x.toFixed(1));
      c.setAttribute('cy', foot.y.toFixed(1));
      c.setAttribute('opacity', String(grow));
    }
  }

  // ---- layout

  function measureText(): void {
    const narrow = innerWidth < 860;
    const stageBox = stage.getBoundingClientRect();
    const rel = (el: Element, pad = 10): Rect => {
      const r = el.getBoundingClientRect();
      return {
        left: r.left - stageBox.left - pad,
        top: r.top - stageBox.top - pad,
        right: r.right - stageBox.left + pad,
        bottom: r.bottom - stageBox.top + pad,
      };
    };
    textBoxes = [rel(lead), rel(must(document, '.top'), 4)];
    if (!narrow) textBoxes.push(rel(form));
    const lineRects = (el: Element, pad = 6): Rect[] => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return [...range.getClientRects()].map((r) => ({
        left: r.left - stageBox.left - pad,
        top: r.top - stageBox.top - pad / 2,
        right: r.right - stageBox.left + pad,
        bottom: r.bottom - stageBox.top + pad / 2,
      }));
    };
    const texty = [title, prose, ...lead.querySelectorAll('.control:not([hidden]), .jump')];
    if (!narrow)
      texty.push(
        ...form.querySelectorAll(
          'h2, .sentence, .place-results:not([hidden]), .place-note, .time-mode, .rough:not([hidden]), .sex, .label-field, .confirm:not([hidden]), .actions > :not([hidden]), .keep:not([hidden]), .stays, .form-error',
        ),
      );
    textLines = texty
      .filter((el) => el.getClientRects().length > 0)
      .flatMap((el) => (el.matches('.control, .jump, .actions > *') ? [rel(el, 8)] : lineRects(el)));
  }

  /**
   * Where the lead column is too narrow to hold them clear of the sky, the time and daylight controls leave it:
   * on phones they sit right under the hills; at middle widths, after the readings, clear of the threads.
   */
  function placeControls(): void {
    const width = innerWidth;
    if (width >= 1100) {
      if (controls.parentElement !== lead) jump.before(controls);
    } else if (width < 860) {
      if (controls.nextElementSibling !== readingsList) readingsList.before(controls);
    } else if (readingsList.nextElementSibling !== controls) readingsList.after(controls);
  }

  function layout(): void {
    const narrow = innerWidth < 860;
    horizon = narrow
      ? clamp(innerHeight * 0.7, innerHeight < 500 ? 330 : 540, 640)
      : clamp(innerHeight * 0.69, 520, 760);
    placeControls();
    reserveProseRoom();
    hero.style.setProperty('--horizon', `${Math.round(horizon)}px`);
    renderer.resize(stage.clientWidth, stage.clientHeight, horizon);
    measureText();
    buildThreads();
    if (lastInfo) {
      placeLabels(lastInfo);
      drawThreads(lastInfo);
    }
  }

  let formChanged = 0;
  const partAroundForm = (): void => {
    cancelAnimationFrame(formChanged);
    formChanged = requestAnimationFrame(() => {
      measureText();
      if (lastInfo) placeLabels(lastInfo);
      renderer.redraw();
    });
  };

  // ---- move through time

  function setOffset(ms: number): void {
    offset = ms;
    scrubOut.value = offsetWords(ms);
    nowButton.hidden = Math.abs(ms) < 60_000;
    showNow();
  }

  scrub.addEventListener('input', () => {
    setOffset(scrubOffsetMs(Number(scrub.value)));
  });
  scrub.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      scrub.value = '0';
      setOffset(0);
    }
  });
  nowButton.addEventListener('click', () => {
    scrub.value = '0';
    setOffset(0);
    scrub.focus();
  });

  /** Two words lift the daylight away or let it back, easing the sky between the two. */
  let lifted = false;
  let liftShown = 0;
  let liftFrame = 0;
  lift.addEventListener('click', () => {
    lifted = !lifted;
    lift.setAttribute('aria-pressed', String(lifted));
    lift.textContent = lifted ? 'Let the day back' : 'Lift it';
    cancelAnimationFrame(liftFrame);
    const from = liftShown;
    const to = lifted ? 1 : 0;
    const t0 = performance.now();
    const step = (now: number): void => {
      const u = reducedMotion ? 1 : clamp((now - t0) / 1200);
      liftShown = from + (to - from) * easeOut(u);
      renderer.setLift(liftShown);
      if (u < 1) liftFrame = requestAnimationFrame(step);
      else writeNowProse();
    };
    liftFrame = requestAnimationFrame(step);
  });

  // ---- the rewind

  function animate(ms: number, step: (u: number) => void): Promise<void> {
    return new Promise((resolve) => {
      const t0 = performance.now();
      const tick = (t: number): void => {
        const u = clamp((t - t0) / ms);
        step(u);
        if (u < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  /** The birth's own clock: offsetSeconds is the birthplace's offset at target, local mean time included. */
  async function rewind(target: Date, birthPlace: Place, timeKnown: boolean, offsetSeconds: number): Promise<void> {
    mode = 'rewinding';
    hero.classList.add('is-born');
    go.disabled = true;
    error.textContent = '';
    renderer.resetPan();
    renderer.clearSigil();
    renderer.setNatal(null);
    const span = moment.getTime() - target.getTime();
    const settleHours = 6;
    const settleFrom = new Date(target.getTime() - settleHours * 3_600_000);
    const day = document.createTextNode('');
    const detail = document.createElement('small');
    clock.replaceChildren(day, detail);
    const showClock = (d: Date): void => {
      day.data = shortDate(d, birthPlace.timeZone);
      detail.textContent = `${clockTime(d, birthPlace.timeZone)} · ${birthPlace.name}`;
    };

    if (!reducedMotion) {
      hero.classList.add('is-rewinding');
      renderer.setTrails(true);
      await animate(6200, (u) => {
        const sim = new Date(target.getTime() + span * (1 - u) ** 3);
        moment = sim;
        renderer.setSkyFade(u < 0.12 ? 1 - (u / 0.12) * 0.55 : 0.45);
        renderer.setMoment(sim, birthPlace, settleFrom);
        showClock(sim);
      });
      await animate(1500, (u) => {
        const e = easeOut(u);
        renderer.setSkyFade(0.45 + 0.55 * e);
        renderer.setMoment(target, birthPlace, new Date(settleFrom.getTime() + settleHours * 3_600_000 * e));
      });
      renderer.setTrails(false);
    }

    moment = target;
    place = birthPlace;
    facts = factsFor(target, birthPlace.lon);
    renderer.setSkyFade(1);
    renderer.setMoment(target, birthPlace);
    renderer.formSigil(facts.bodies.map((b) => b.lon));
    mode = 'born';
    hero.classList.remove('is-rewinding');
    title.textContent = 'The sky when you arrived.';
    const daylight = (lastInfo?.sunAltitude ?? -90) > -8 ? ' It was daytime.' : '';
    const unknown = timeKnown
      ? ''
      : ' Without an exact birth time this is the sky at the middle of the possible times, so your Moon may sit one mansion off.';
    const stated = new Date(target.getTime() + offsetSeconds * 1000);
    prose.textContent = `${birthPlace.name}, ${longDate(stated, 'UTC')}, at ${clockTime(stated, 'UTC')}.${daylight}${unknown}`;
    writeReadings(readingsBorn(facts));
    writeDetails(facts, true);
    applySeason();
    updateLiftControl();
    formTitle.textContent = "That's your sky.";
    goLabel.textContent = 'Read it again';
    back.hidden = false;
    go.disabled = false;
    title.setAttribute('tabindex', '-1');
    title.focus({ preventScroll: false });
    layout();
  }

  form.addEventListener('yuhd:birth', (event) => {
    if (mode === 'rewinding') return;
    const confirmed = (event as CustomEvent<BirthConfirmed>).detail;
    const { details, resolved } = confirmed;
    const at = new Date(Math.round((resolved.start.utcMs + resolved.end.utcMs) / 2));
    const birthPlace: Place = {
      name: details.place.name,
      lat: details.place.lat,
      lon: details.place.lon,
      timeZone: details.place.timeZone,
    };
    scrub.value = '0';
    offset = 0;
    rewind(at, birthPlace, details.time.kind === 'exact', offsetAt(details.place, at.getTime())).catch((e: unknown) => {
      mode = 'born';
      go.disabled = false;
      hero.classList.remove('is-rewinding', 'is-born');
      error.textContent = 'Something went wrong while turning the sky. Please try again.';
      console.error(e);
    });
    const editing = editingId;
    profilesReady
      .then((profiles) => profiles.save(confirmed, editing))
      .then(showKept)
      .catch((e: unknown) => {
        keptRow.hidden = true;
        error.textContent = 'This browser is not letting the page keep anything. Your sky was not saved.';
        console.error(e);
      });
  });

  /** The kept row names the profile this confirmation saved, and the rings come from it. */
  function showKept(profile: Profile): void {
    if (editingId) {
      editingId = null;
      history.replaceState(null, '', location.pathname + location.search);
    }
    keptRowId = profile.id;
    kept = keptSkyOf(profile);
    natal = bodies(new Date(kept.at));
    keptText.textContent = keeps ? KEPT : NOT_KEPT;
    profilesLink.hidden = !keeps;
    keptRow.hidden = false;
    writeEvents();
  }

  back.addEventListener('click', () => {
    mode = 'now';
    hero.classList.remove('is-born');
    title.replaceChildren('One sky,', document.createElement('br'), 'three readings.');
    formTitle.textContent = 'Now read yours.';
    goLabel.textContent = 'Read my sky';
    back.hidden = true;
    keptRow.hidden = true;
    renderer.clearSigil();
    renderer.setNatal(natal);
    showNow();
    layout();
  });

  must<HTMLButtonElement>(form, '[data-forget]').addEventListener('click', () => {
    const id = keptRowId;
    if (!id) return;
    profilesReady
      .then((profiles) => profiles.forget(id))
      .then(() => {
        keptRowId = null;
        kept = null;
        natal = null;
        renderer.setNatal(null);
        keptRow.hidden = true;
        writeEvents();
      })
      .catch((e: unknown) => {
        error.textContent = 'Something went wrong. Try again.';
        console.error(e);
      });
  });

  // ---- profiles kept on this device

  /** One store for the page: when the browser refuses IndexedDB, the fallback lasts only as long as this page. */
  async function openProfiles(): Promise<HomeProfiles> {
    const store = await openProfileStore();
    keeps = store.persistent;
    try {
      await migrateKeptSky(store);
    } catch (e) {
      console.warn('yuhd: the sky an older version of this page kept could not be moved into a profile', e);
    }
    return homeProfiles(store);
  }

  /** The active profile's bodies return as dashed rings on today's arc. */
  async function showActive(): Promise<void> {
    const active = await (await profilesReady).active();
    kept = active ? keptSkyOf(active) : null;
    natal = kept ? bodies(new Date(kept.at)) : null;
    if (mode === 'now') renderer.setNatal(natal);
    writeEvents();
  }

  async function editFromHash(): Promise<void> {
    const id = editIdFromHash(location.hash);
    const editing = id ? await (await profilesReady).get(id) : undefined;
    if (!editing) return;
    editingId = editing.id;
    prefillBirthForm(form, { details: editing.details, sex: editing.sex, label: editing.label });
    bringFormIntoView();
    must<HTMLInputElement>(form, '#born-date').focus({ preventScroll: true });
  }

  /** On phones the form sits below the readings; on a desktop it is already in view and the page stays put. */
  function bringFormIntoView(): void {
    if (form.getBoundingClientRect().bottom > innerHeight) form.scrollIntoView({ block: 'start' });
  }

  function showForgotten(): void {
    notice.textContent = FORGOTTEN;
    history.replaceState(null, '', location.pathname + location.search);
    bringFormIntoView();
  }

  async function startProfiles(): Promise<void> {
    onProfilesChange((change) => {
      if (change.type === 'forgotten') location.reload();
      else showActive().catch((e: unknown) => console.error('yuhd: the kept sky could not be shown', e));
    });
    await showActive();
    await editFromHash();
  }

  // ---- hover a reading: light what it reads, and draw the sky the way it does

  readingEls.forEach((el, i) => {
    const hover = HOVER[el.dataset['tradition'] ?? ''];
    const on = (): void => {
      if (!hover) return;
      renderer.setFocus(hover.body);
      renderer.setLore(hover.lore);
      threadPaths[i]?.classList.add('is-on');
    };
    const off = (): void => {
      renderer.setFocus(null);
      renderer.setLore(null);
      threadPaths[i]?.classList.remove('is-on');
    };
    el.addEventListener('pointerenter', on);
    el.addEventListener('pointerleave', off);
    el.addEventListener('focusin', on);
    el.addEventListener('focusout', off);
  });

  hero.querySelector('.jump')?.addEventListener('click', (e) => {
    e.preventDefault();
    form.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    must<HTMLInputElement>(form, '#born-date').focus({ preventScroll: true });
  });

  let drag: { id: number; x: number } | null = null;
  stage.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('a, button, input, label, form, output')) return;
    drag = { id: e.pointerId, x: e.clientX };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    renderer.panBy(e.clientX - drag.x);
    drag.x = e.clientX;
  });
  const hint = hero.querySelector<HTMLElement>('[data-drag-hint]');
  const endDrag = (): void => {
    if (drag) hint?.classList.add('is-done');
    drag = null;
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  if (matchMedia('(hover: hover)').matches) {
    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      renderer.setPointer({ x: e.clientX - r.left, y: e.clientY - r.top });
    });
    stage.addEventListener('pointerleave', () => renderer.setPointer(null));
  }

  // ---- keep it alive, and quiet when hidden

  let timer = 0;
  const tick = (): void => {
    writeEvents();
    if (mode !== 'now' || fixedAt) return;
    showNow();
  };
  const wake = (): void => {
    if (document.hidden) {
      renderer.stop();
      clearInterval(timer);
    } else {
      renderer.start();
      tick();
      timer = window.setInterval(tick, 20_000);
    }
  };
  document.addEventListener('visibilitychange', wake);

  new ResizeObserver(() => layout()).observe(document.documentElement);
  new MutationObserver(partAroundForm).observe(form, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['hidden', 'aria-expanded'],
  });
  showNow();
  layout();
  wake();
  updateLiftControl();
  if (location.hash === '#forgotten') showForgotten();
  startProfiles().catch((e: unknown) => console.error('yuhd: profiles on this device could not be read', e));
}
