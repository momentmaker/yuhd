import { wheelPoint } from '../components/wheel-geometry';
import { offsetAt } from '../lib/birth/resolve';
import { chartHref } from '../lib/chart/chart-link';
import { onProfilesChange } from '../lib/storage/device';
import { migrateKeptSky } from '../lib/storage/migrate-kept-sky';
import { openProfileStore, type Profile } from '../lib/storage/profiles';
import { type Answers, momentLine, type SkyAsked } from './answered-sky';
import { type BirthConfirmed, prefillBirthForm } from './birth-form';
import { editIdFromHash, type HomeProfiles, homeProfiles, keptSkyOf } from './home-profile';
import { type Body, type BodyName, bodies } from './sky/astro';
import { type SkyEvent, upcomingEvents } from './sky/calendar';
import { clockTime, shortDate, timeIn } from './sky/clock-words';
import type { KeptSky } from './sky/kept-sky';
import { findCity, type Place, placeForTimeZone } from './sky/places';
import { seasonTint } from './sky/season';
import { type FrameInfo, type Lore, type Point, type Rect, SkyRenderer } from './sky/sky-renderer';
import {
  arrivalTitle,
  arrivalValueText,
  atZero,
  clampOffset,
  DAY_MS,
  HOUR_MS,
  MINUTE_MS,
  type Moment,
  momentDate,
  momentNear,
  momentsAround,
  offsetWords,
  plainMomentDate,
  SCRUB_DAYS,
  sliderValueText,
  snapTarget,
  stepMoment,
  sunAltitude,
} from './sky/time-ruler';
import { RulerTape } from './sky/time-ruler-tape';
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
import { type Step, standAt, sunHeight } from './sky/travel';
import { skyAnswers } from './sky-answers';
import { skyBand } from './sky-band';

/** Tonight, the sky the birth sentence asks for so far, the way to a confirmed birth, and the birth itself. */
type Mode = 'now' | 'asked' | 'rewinding' | 'born';

/** A confirmed birth on show: the ruler moves through time around it, at its birthplace. */
interface BirthView {
  at: number;
  place: Place;
  timeKnown: boolean;
  /** The birthplace's offset from UTC at the birth, in seconds, local mean time included: the birth's own clock. */
  offsetSeconds: number;
  facts: MomentFacts;
  daytime: boolean;
}

const HOVER: Record<string, { body: BodyName; lore: Lore }> = {
  jyotish: { body: 'Moon', lore: 'jyotish' },
  'human-design': { body: 'Sun', lore: 'human-design' },
  bazi: { body: 'Sun', lore: 'bazi' },
};
const ARC_NAME = "the Sun's path";
const ARC_SCALES = '27\u00a0nakshatras · 64\u00a0gates · 24\u00a0solar\u00a0terms';
/** On a phone the three scales take two lines, broken between whole scales. */
const ARC_SCALES_NARROW = '27\u00a0nakshatras · 64\u00a0gates\n24\u00a0solar\u00a0terms';
/** The ruler's scale: a day is wider where the screen is. */
const PX_PER_DAY_WIDE = 170;
const PX_PER_DAY_NARROW = 118;
const EASE_MS = 500;
const EVENT_EASE_MS = 700;
/** With the Sun this high, in degrees, the sky has begun to turn blue: it is daytime for the page. */
const DAY_ALTITUDE = -8;
/** The longest weekday and month names together, to keep room for a moved date; at noon, so in nearly every zone. */
const LONGEST_DAY = new Date(Date.UTC(2026, 8, 30, 12));
/** The offsets whose titles take the most words, one for each unit a title counts in. */
const LONGEST_ARRIVALS = [-59 * MINUTE_MS, -23 * HOUR_MS, -SCRUB_DAYS * DAY_MS];
const KEPT = 'Kept on this device.';
const NOT_KEPT = "This window can't keep your sky. It's gone when you close it.";
const FORGOTTEN = 'Everything this site kept on this device is gone.';

const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
const easeOut = (t: number): number => 1 - (1 - clamp(t)) ** 3;
/** Names in the sky stay this far from the form, in pixels, so none reads as the start of its sentence. */
const NAME_FROM_FORM = 48;
/** Labels keep a word's width of air between them sideways, so two names never read as one line. */
const LABEL_GAP = 10;
const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.right + LABEL_GAP && a.right + LABEL_GAP > b.left && a.top < b.bottom && a.bottom > b.top;

/** Phones and small tablets: the same test as the stylesheet's max-width: 860px. */
const isNarrow = (): boolean => matchMedia('(max-width: 860px)').matches;

function must<T extends Element>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Home page is missing ${selector}`);
  return el;
}

const longDate = (date: Date, tz: string): string =>
  timeIn(date, tz, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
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

/** Where the ruler's words sit, in hero pixels, measured once per layout so no frame has to read the page. */
interface RulerGeometry {
  ruler: Rect;
  label: Rect;
  now: Rect;
  moment: Rect;
  tape: Rect;
  hint: Rect | null;
  /** Each reading's top-left corner, where its thread starts. */
  corners: Point[];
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
  // The mark writes itself in CSS, which cannot see ?still.
  if (reducedMotion) must<SVGElement>(document, '.top .brand svg').removeAttribute('data-writes');
  const stage = must<HTMLElement>(hero, '[data-stage]');
  const labels = must<HTMLElement>(hero, '[data-labels]');
  const title = must<HTMLElement>(hero, '[data-title]');
  const prose = must<HTMLElement>(hero, '[data-prose]');
  const clock = must<HTMLElement>(hero, '[data-clock]');
  const askedLine = must<HTMLElement>(hero, '[data-asked]');
  const threads = must<SVGSVGElement>(hero, '[data-threads]');
  const readingsList = must<HTMLElement>(hero, '[data-readings]');
  const lead = must<HTMLElement>(hero, '.lead');
  const sigilCaption = must<HTMLElement>(hero, '[data-sigil-caption]');
  const liftControl = must<HTMLElement>(hero, '[data-lift-control]');
  const lift = must<HTMLButtonElement>(hero, '[data-lift]');
  const hint = must<HTMLElement>(hero, '[data-drag-hint]');
  const ruler = must<HTMLElement>(hero, '[data-ruler]');
  const rulerLabel = must<HTMLElement>(ruler, '.ruler-label');
  const rulerNow = must<HTMLElement>(ruler, '.ruler-now');
  const rulerOut = must<HTMLElement>(ruler, '[data-ruler-out]');
  const nowButton = must<HTMLButtonElement>(ruler, '[data-now]');
  const momentRow = must<HTMLElement>(ruler, '.ruler-moment');
  const momentBody = must<HTMLElement>(ruler, '[data-ruler-moment]');
  const momentDateEl = must<HTMLElement>(ruler, '[data-ruler-moment-date]');
  const momentTextEl = must<HTMLElement>(ruler, '[data-ruler-moment-text]');
  const rulerTape = must<HTMLElement>(ruler, '[data-ruler-tape]');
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
  const chartsLink = must<HTMLAnchorElement>(form, '[data-charts-link]');
  const forYouCharts = must<HTMLAnchorElement>(forYou, '[data-for-you-charts]');
  const readingEls = [...readingsList.querySelectorAll<HTMLElement>('.reading')];

  let mode: Mode = 'now';
  /** Watches the lead's words so the sky parts around new lines; layout's own measuring changes are not news to it. */
  let leadWords: MutationObserver | null = null;
  let birth: BirthView | null = null;
  let markShown = false;
  let place = homePlace;
  let offset = 0;
  let moment = baseNow();
  let facts = factsFor(moment, place.lon);
  let kept: KeptSky | null = null;
  let natal: Body[] | null = null;
  let keeps = true;
  let editingId: string | null = null;
  let keptRowId: string | null = null;
  let activeProfile: Profile | null = null;
  const profilesReady = openProfiles();
  let textBoxes: Rect[] = [];
  let textLines: Rect[] = [];
  let horizon = 620;
  /** The lowest a sky label may sit: above the far ridge, which rises up to about 52px over the horizon. */
  const skyFloor = (): number => horizon - 56;
  let lastInfo: FrameInfo | null = null;
  let threadPaths: SVGPathElement[] = [];
  let pulses: SVGCircleElement[] = [];
  let meridianDown: SVGPathElement | null = null;
  let moments: Moment[] = [];
  let geometry: RulerGeometry | null = null;
  let wide = true;
  let pxPerDay = PX_PER_DAY_WIDE;
  /** The needle's x within the ruler: the meridian's on wide screens, the ruler's middle on narrow ones. */
  let needleX = 0;
  let underNeedle: Moment | null = null;
  const tape = new RulerTape(must<SVGSVGElement>(rulerTape, 'svg'), {
    place: homePlace,
    origin: baseNow().getTime(),
    zeroWord: 'today',
  });

  const renderer = new SkyRenderer(must<HTMLCanvasElement>(stage, '[data-sky]'), {
    reducedMotion,
    hills: must<HTMLCanvasElement>(stage, '[data-hills]'),
    onFrame: (info) => {
      lastInfo = info;
      if (placeNeedle(info.meridianFoot.x)) requestRulerDraw();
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
    const [said, more] = nowProse(when);
    if (prose.textContent !== said + more.textContent) prose.replaceChildren(said, more);
  }

  /** The line under a birth's title: the birthplace and the shown moment on the birth's own clock. */
  function birthLine(b: BirthView, stated: Date): string {
    return `${b.place.name}, ${longDate(stated, 'UTC')}, at ${clockTime(stated, 'UTC')}.`;
  }

  /** At the birth itself the line also says whether it was day and how sure the time is. */
  function birthProse(b: BirthView, shownAt: number): string {
    const line = birthLine(b, new Date(shownAt + b.offsetSeconds * 1000));
    if (!atZero(shownAt - b.at)) return line;
    const daylight = b.daytime ? ' It was daytime.' : '';
    const unknown = b.timeKnown
      ? ''
      : ' Without an exact birth time this is the sky at the middle of the possible times, so your Moon may sit one mansion off.';
    return `${line}${daylight}${unknown}`;
  }

  /**
   * Keep an element as tall as the longest of its wordings, so moving through time never moves what sits under it
   * (the daylight words under the prose, the prose under a birth's title). No wordings, no reserve.
   */
  function reserveRoom(el: HTMLElement, wordings: Array<Array<Node | string>>): void {
    el.style.minHeight = '';
    if (!wordings.length) return;
    const shown = [...el.childNodes];
    let room = 0;
    for (const words of wordings) {
      el.replaceChildren(...words);
      room = Math.max(room, el.getBoundingClientRect().height);
    }
    el.replaceChildren(...shown);
    el.style.minHeight = `${Math.ceil(room)}px`;
  }

  function reserveLeadRoom(): void {
    const proseWordings = birth
      ? [[birthProse(birth, birth.at)], [birthLine(birth, LONGEST_DAY)]]
      : [nowProse(`on ${shortDate(LONGEST_DAY, homePlace.timeZone)} at 23:59`)];
    reserveRoom(prose, proseWordings);
    reserveRoom(title, birth ? LONGEST_ARRIVALS.map((ms) => [arrivalTitle(ms)]) : []);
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

  /** Each event is a button that moves the ruler to it, so the list only lists what the ruler can reach. */
  function eventItem(e: SkyEvent): HTMLLIElement {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'event';
    button.dataset['at'] = String(e.at.getTime());
    const when = document.createElement('time');
    when.dateTime = e.at.toISOString();
    const what = document.createElement('span');
    what.className = 'event-text';
    what.textContent = eventSentence(e);
    button.append(when, what);
    li.append(button);
    return li;
  }

  /** A tick rewrites only the times while the events stay the same, so a focused event keeps its focus. */
  let eventsShown = '';
  function writeEvents(): void {
    const from = baseNow();
    const list = upcomingEvents(from, SCRUB_DAYS).slice(0, 6);
    const shown = list.map((e) => e.at.getTime()).join();
    if (shown !== eventsShown) {
      eventsShown = shown;
      events.replaceChildren(...list.map(eventItem));
    }
    list.forEach((e, i) => {
      const when = events.children[i]?.querySelector('time');
      if (when) when.textContent = whenFrom(from, e.at, homePlace.timeZone);
    });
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
      forYouCharts.hidden = !keeps || !activeProfile;
      if (activeProfile) forYouCharts.setAttribute('href', chartHref(activeProfile, keeps));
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

  /**
   * The instant the ruler's offsets count from, and the place the sky is seen from: now at home in the live sky, the
   * birth at its birthplace around a birth.
   */
  function rulerZero(): { at: number; place: Place } {
    return birth ? { at: birth.at, place: birth.place } : { at: baseNow().getTime(), place: homePlace };
  }

  /** The moment the sky shows: the ruler's zero, plus any time the visitor has moved it. */
  function shownMoment(): { at: Date; place: Place } {
    const zero = rulerZero();
    return { at: new Date(zero.at + offset), place: zero.place };
  }

  /** Redraw the sky and the words for the shown moment. */
  function showMoment(): void {
    const shown = shownMoment();
    moment = shown.at;
    place = shown.place;
    facts = factsFor(moment, place.lon);
    renderer.setMoment(moment, place);
    if (birth) writeBirthWords(birth);
    else writeNowWords();
    applySeason();
    updateLiftControl();
  }

  function writeNowWords(): void {
    writeReadings(readingsNow(facts));
    writeDetails(facts, false);
    writeNowProse();
  }

  /** At the birth itself, its own words and mark; anywhere around it, that moment read the way the live sky is. */
  function writeBirthWords(b: BirthView): void {
    const arrived = atZero(offset);
    writeText(title, arrivalTitle(offset));
    writeText(prose, birthProse(b, moment.getTime()));
    writeReadings(arrived ? readingsBorn(b.facts) : readingsNow(facts));
    writeDetails(arrived ? b.facts : facts, arrived);
    showMark(arrived);
  }

  /** Words are rewritten only when they change, so the lead is measured again only then. */
  function writeText(el: HTMLElement, text: string): void {
    if (el.textContent !== text) el.textContent = text;
  }

  /** The birth mark stands only at the birth: moving away clears it, coming back gathers it again. */
  function showMark(on: boolean): void {
    if (on === markShown) return;
    markShown = on;
    if (on && birth) renderer.formSigil(birth.facts.bodies.map((body) => body.lon));
    else renderer.clearSigil();
  }

  function updateLiftControl(): void {
    const day = (lastInfo?.sunAltitude ?? -90) > DAY_ALTITUDE;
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

    /** The Sun's and the Moon's discs, which no name but their own may cover. */
    const discs = [info.sun, ...info.bodies]
      .filter((b) => (b.name === 'Sun' || b.name === 'Moon') && b.alt > -0.5)
      .map(({ name, x, y }) => ({ name, left: x - 20, top: y - 20, right: x + 20, bottom: y + 20 }));
    const onDisc = (r: Rect, own?: BodyName): boolean => discs.some((d) => d.name !== own && overlaps(d, r));

    // The mark's caption has a fixed place under the mark, so the tags find theirs around it.
    if (info.sigil) {
      const { x, y, size } = info.sigil;
      const w = sigilCaption.offsetWidth;
      const h = sigilCaption.offsetHeight;
      const top = y + size * 0.32;
      sigilCaption.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${top.toFixed(1)}px)`;
      sigilCaption.style.opacity = String(info.sigil.alpha);
      keep({ left: x - w / 2, top, right: x + w / 2, bottom: top + h }, 'sigil-caption');
    } else {
      sigilCaption.style.opacity = '0';
    }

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
          if (used.some((u) => overlaps(u, r)) || onDisc(r, b.name)) continue;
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
        isNarrow() ? '' : `gate ${facts.sun.gate}.${facts.sun.line} · ${facts.solarTerm}`,
      );
      const x = clamp(info.sun.x, Number(el.dataset['w']) + 16, width - 16);
      const h = Number(el.dataset['h']);
      const rows = isNarrow() ? [skyFloor() - h - 4, skyFloor() - 2 * h - 12] : [horizon - h - 10, horizon + 30];
      const free = rows.find((row) => {
        const r = put(el, x, row, show, true);
        return !used.some((u) => overlaps(u, r));
      });
      if (free !== undefined) keep(put(el, x, free, show, true), 'sun');
    }

    if (info.sigil) {
      const { x, y, size } = info.sigil;
      used.push({ left: x - size * 0.5, top: y - size * 0.5, right: x + size * 0.5, bottom: y + size * 0.5 });
    }

    if (info.arcPoints.length && mode !== 'rewinding') {
      const el = label('arc', 'arc-label', ARC_NAME, isNarrow() ? ARC_SCALES_NARROW : ARC_SCALES);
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
            if ([...textLines, ...pass.blockers].some((u) => overlaps(u, pad)) || onDisc(pad)) continue;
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
    meridianDown = null;
    if (isNarrow()) return;
    const ns = 'http://www.w3.org/2000/svg';
    meridianDown = document.createElementNS(ns, 'path');
    meridianDown.setAttribute('class', 'meridian-down');
    threads.appendChild(meridianDown);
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

  /**
   * The meridian carried down from the horizon to the needle, broken wherever it would cross the ruler's words:
   * its label, its readout, the drag hint and the moment under the needle.
   */
  function meridianDownPath(x: number, g: RulerGeometry): string {
    const gaps: Array<[number, number]> = [];
    for (const box of [g.label, g.now, g.hint]) {
      if (box && x > box.left - 8 && x < box.right + 8) gaps.push([box.top - 6, box.bottom + 6]);
    }
    if (underNeedle) gaps.push([g.moment.top - 8, g.moment.bottom]);
    gaps.sort((a, b) => a[0] - b[0]);
    let y = horizon;
    let d = '';
    for (const [top, bottom] of gaps) {
      if (top > y) d += `M ${x} ${y.toFixed(1)} V ${top.toFixed(1)} `;
      y = Math.max(y, bottom);
    }
    if (g.tape.top > y) d += `M ${x} ${y.toFixed(1)} V ${g.tape.top.toFixed(1)}`;
    return d.trim();
  }

  /** Every thread runs from its reading up to the needle's base, under the ruler's day labels. */
  function drawThreads(info: FrameInfo): void {
    const g = geometry;
    if (!threadPaths.length || !g) return;
    const x = g.ruler.left + Math.round(needleX) + 0.5;
    const foot: Point = { x, y: g.tape.bottom + 12 };
    const grow = easeOut((info.intro - 0.62) / 0.3);
    const t = performance.now() / 9600;
    if (meridianDown) {
      meridianDown.setAttribute('d', meridianDownPath(x, g));
      meridianDown.setAttribute('opacity', String(grow));
    }
    threadPaths.forEach((path, i) => {
      const corner = g.corners[i];
      if (!corner) return;
      const { x: x0, y: y0 } = corner;
      const rise = (y0 - foot.y) * 0.8;
      const d = `M ${x0.toFixed(1)} ${y0.toFixed(1)} C ${x0.toFixed(1)} ${(y0 - rise).toFixed(1)}, ${foot.x.toFixed(1)} ${(foot.y + rise).toFixed(1)}, ${foot.x.toFixed(1)} ${foot.y.toFixed(1)}`;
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
    const narrow = isNarrow();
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
    if (!narrow) {
      const asking = rel(form);
      textBoxes.push({ ...asking, left: asking.left - NAME_FROM_FORM });
    }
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
    const texty = [title, ...(isAside() ? [] : [prose]), ...lead.querySelectorAll('.lift-line:not([hidden]), .jump')];
    if (!narrow)
      texty.push(
        ...form.querySelectorAll(
          'h2, .sentence, .place-results:not([hidden]), .place-note, .confirm:not([hidden]), .actions > :not([hidden]), .keep:not([hidden]), .stays, .form-error',
        ),
      );
    textLines = texty
      .filter((el) => el.getClientRects().length > 0)
      .flatMap((el) => (el.matches('.jump, .actions > *') ? [rel(el, 8)] : lineRects(el)));
  }

  /** The daylight words sit in the lead under the prose; on phones, right after the ruler. */
  function placeLiftWords(): void {
    if (!isNarrow()) {
      if (liftControl.previousElementSibling !== prose) prose.after(liftControl);
    } else if (ruler.nextElementSibling !== liftControl) ruler.after(liftControl);
  }

  function measureRuler(): void {
    const heroBox = hero.getBoundingClientRect();
    const rel = (el: Element): Rect => {
      const r = el.getBoundingClientRect();
      return {
        left: r.left - heroBox.left,
        top: r.top - heroBox.top,
        right: r.right - heroBox.left,
        bottom: r.bottom - heroBox.top,
      };
    };
    geometry = {
      ruler: rel(ruler),
      label: rel(rulerLabel),
      now: rel(rulerNow),
      moment: rel(momentRow),
      tape: rel(rulerTape),
      hint: hint.getClientRects().length > 0 ? rel(hint) : null,
      corners: readingEls.map((el) => {
        const r = rel(el);
        return { x: r.left, y: r.top };
      }),
    };
    wide = !isNarrow();
    pxPerDay = wide ? PX_PER_DAY_WIDE : PX_PER_DAY_NARROW;
    tape.resize(geometry.ruler.right - geometry.ruler.left, pxPerDay);
    momentWidths.clear();
  }

  function layout(): void {
    const narrow = isNarrow();
    horizon = narrow
      ? clamp(innerHeight * 0.7, innerHeight < 500 ? 330 : 540, 640)
      : clamp(innerHeight * 0.64, 520, 760);
    placeLiftWords();
    reserveLeadRoom();
    leadWords?.takeRecords();
    hero.style.setProperty('--horizon', `${Math.round(horizon)}px`);
    renderer.resize(stage.clientWidth, stage.clientHeight, horizon);
    measureText();
    measureRuler();
    buildThreads();
    if (lastInfo) {
      placeNeedle(lastInfo.meridianFoot.x);
      placeLabels(lastInfo);
      drawThreads(lastInfo);
    }
    requestRulerDraw();
  }

  /** When the form or the lead change their words, the sky parts around the new lines, once per frame at most. */
  let textChanged = 0;
  const partAroundText = (): void => {
    cancelAnimationFrame(textChanged);
    textChanged = requestAnimationFrame(() => {
      measureText();
      if (lastInfo) placeLabels(lastInfo);
      renderer.redraw();
    });
  };

  // ---- move through time: the ruler of moments

  /** The one way time moves: the sky, its words and the ruler all follow. */
  function setOffset(ms: number): void {
    offset = clampOffset(ms);
    showOffset();
    showMoment();
  }

  function showOffset(): void {
    rulerOut.textContent = offsetWords(offset, birth ? 'born' : 'now');
    nowButton.classList.toggle('is-shown', !atZero(offset));
    if (!easing) writeSliderValue();
    requestRulerDraw();
  }

  function writeSliderValue(): void {
    const near = momentNear(moments, rulerZero().at + offset);
    rulerTape.setAttribute('aria-valuenow', String(Math.round(offset / MINUTE_MS)));
    rulerTape.setAttribute('aria-valuetext', birth ? arrivalValueText(offset, near) : sliderValueText(offset, near));
  }

  function placeNeedle(meridianX: number): boolean {
    if (!geometry) return false;
    const width = geometry.ruler.right - geometry.ruler.left;
    const x = wide ? clamp(meridianX - geometry.ruler.left, 0, width) : width / 2;
    if (x === needleX) return false;
    needleX = x;
    return true;
  }

  let rulerFrame = 0;
  /** Redraws wait for the next frame, so a burst of moves draws the tape once. */
  function requestRulerDraw(): void {
    if (!rulerFrame) rulerFrame = requestAnimationFrame(drawRuler);
  }

  function drawRuler(): void {
    rulerFrame = 0;
    if (!geometry) return;
    const zero = rulerZero().at;
    const shown = zero + offset;
    tape.draw(shown, needleX, zero);
    showMomentUnderNeedle(momentNear(moments, shown), zero);
    if (lastInfo) drawThreads(lastInfo);
  }

  /** A moment's date: from now in the live sky; plainly, in the birthplace's time, around a birth. */
  function momentDateWords(at: number, zero: number): string {
    return birth ? plainMomentDate(at, birth.place.timeZone) : momentDate(at, zero, homePlace.timeZone);
  }

  /** Each moment's width is read once per layout, the first time it comes under the needle. */
  const momentWidths = new Map<number, number>();
  function showMomentUnderNeedle(near: Moment | null, zero: number): void {
    if (near !== underNeedle) {
      underNeedle = near;
      momentDateEl.textContent = near ? momentDateWords(near.at, zero) : '';
      momentTextEl.textContent = near?.sentence ?? '';
    }
    if (!near || !geometry) return;
    let w = momentWidths.get(near.at);
    if (w === undefined) {
      w = momentBody.offsetWidth;
      momentWidths.set(near.at, w);
    }
    const width = geometry.ruler.right - geometry.ruler.left;
    const left = clamp(needleX - w / 2, 0, Math.max(0, width - w));
    momentBody.style.transform = `translateX(${left.toFixed(1)}px)`;
  }

  let easing = 0;
  function stopEasing(): void {
    if (!easing) return;
    cancelAnimationFrame(easing);
    easing = 0;
    writeSliderValue();
  }

  /** Glide to an offset; the slider's value is spoken once, on arrival. */
  function easeTo(target: number, ms: number): void {
    stopEasing();
    const to = clampOffset(target);
    if (reducedMotion) {
      setOffset(to);
      return;
    }
    const from = offset;
    const t0 = performance.now();
    const step = (t: number): void => {
      const u = clamp((t - t0) / ms);
      if (u >= 1) {
        easing = 0;
        setOffset(to);
        return;
      }
      setOffset(from + (to - from) * easeOut(u));
      easing = requestAnimationFrame(step);
    };
    easing = requestAnimationFrame(step);
  }

  function computeMoments(): void {
    moments = momentsAround(rulerZero().at, SCRUB_DAYS, eventSentence);
    tape.setMoments(moments);
    writeSliderValue();
    requestRulerDraw();
  }

  /** Stand the ruler around its zero: its days, daylight and moments, and the way back to it. */
  function frameRuler(): void {
    const zero = rulerZero();
    tape.setFrame({ place: zero.place, origin: zero.at, zeroWord: birth ? 'born' : 'today' });
    nowButton.textContent = birth ? 'Back to your arrival' : 'Back to now';
    momentWidths.clear();
    computeMoments();
  }

  let tapeDrag: { id: number; x: number; from: number } | null = null;
  rulerTape.addEventListener('pointerdown', (e) => {
    if (mode === 'rewinding' || e.button !== 0) return;
    stopEasing();
    tapeDrag = { id: e.pointerId, x: e.clientX, from: offset };
    rulerTape.setPointerCapture(e.pointerId);
    rulerTape.classList.add('is-dragging');
  });
  rulerTape.addEventListener('pointermove', (e) => {
    if (!tapeDrag || tapeDrag.id !== e.pointerId) return;
    setOffset(tapeDrag.from - ((e.clientX - tapeDrag.x) / pxPerDay) * DAY_MS);
  });
  /** Let go close to a moment and the ruler settles on it; anywhere else, time stays where it was left. */
  const releaseTape = (e: PointerEvent, settle: boolean): void => {
    if (!tapeDrag || tapeDrag.id !== e.pointerId) return;
    tapeDrag = null;
    rulerTape.classList.remove('is-dragging');
    if (!settle) return;
    const zero = rulerZero().at;
    const target = snapTarget(moments, zero + offset, pxPerDay);
    if (target) easeTo(target.at - zero, EASE_MS);
  };
  rulerTape.addEventListener('pointerup', (e) => releaseTape(e, true));
  rulerTape.addEventListener('pointercancel', (e) => releaseTape(e, false));

  rulerTape.addEventListener('keydown', (e) => {
    if (mode === 'rewinding') return;
    const zero = rulerZero().at;
    let to = offset;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      to = offset + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? DAY_MS : HOUR_MS);
    } else if (e.key === 'PageUp' || e.key === 'PageDown') {
      const next = stepMoment(moments, zero + offset, e.key === 'PageUp' ? 1 : -1);
      if (next) to = next.at - zero;
    } else if (e.key === 'Home' || e.key === 'Escape') {
      to = 0;
    } else {
      return;
    }
    e.preventDefault();
    stopEasing();
    setOffset(to);
  });

  nowButton.addEventListener('click', () => {
    rulerTape.focus({ preventScroll: true });
    easeTo(0, EASE_MS);
  });

  /**
   * An event in the list moves the ruler to it, bringing the sky back into view first if it has scrolled away. The
   * list is about the present, so a birth on show gives way to tonight first.
   */
  events.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLButtonElement>('button[data-at]');
    if (!button || mode === 'rewinding') return;
    if (mode !== 'now') showTonight();
    easeTo(Number(button.dataset['at']) - baseNow().getTime(), EVENT_EASE_MS);
    const box = ruler.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) {
      ruler.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth', block: 'end' });
    }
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

  /** The years run back from the sky on show to the birth. */
  async function rewind(target: Date, birthPlace: Place): Promise<void> {
    hero.classList.add('is-rewinding');
    const span = moment.getTime() - target.getTime();
    const settleHours = 6;
    const settleFrom = new Date(target.getTime() - settleHours * HOUR_MS);
    const day = document.createTextNode('');
    const detail = document.createElement('small');
    clock.replaceChildren(day, detail);
    renderer.setTrails(true);
    const lightFrom = standAt(moment.getTime(), place).sunAlt;
    const lightTo = sunHeight(target.getTime(), birthPlace, settleFrom.getTime());
    await animate(6200, (u) => {
      renderer.holdDaylight(lightFrom + (lightTo - lightFrom) * easeOut(u));
      const sim = new Date(target.getTime() + span * (1 - u) ** 3);
      moment = sim;
      renderer.setSkyFade(u < 0.12 ? 1 - (u / 0.12) * 0.55 : 0.45);
      renderer.setMoment(sim, birthPlace, settleFrom);
      day.data = shortDate(sim, birthPlace.timeZone);
      detail.textContent = `${clockTime(sim, birthPlace.timeZone)} · ${birthPlace.name}`;
    });
    renderer.holdDaylight(null);
    await animate(1500, (u) => {
      const e = easeOut(u);
      renderer.setSkyFade(0.45 + 0.55 * e);
      renderer.setMoment(target, birthPlace, new Date(settleFrom.getTime() + settleHours * HOUR_MS * e));
    });
    renderer.setTrails(false);
  }

  /** A confirmed birth: the sky goes there, by whatever way is left, and the page becomes the birth's. */
  async function arrive(b: BirthView): Promise<void> {
    const followed = mode === 'asked';
    const confirmed = asked;
    mode = 'rewinding';
    hero.classList.add('is-born');
    go.disabled = true;
    error.textContent = '';
    renderer.resetPan();
    showMark(false);
    renderer.setNatal(null);
    if (isNarrow()) await band.arrive(b.at, b.place);
    else if (followed) await sky.arrive(b.at, b.place);
    else if (!reducedMotion) await rewind(new Date(b.at), b.place);

    birth = b;
    mode = 'born';
    renderer.setSkyFade(1);
    hero.classList.remove('is-rewinding', 'is-asked', 'is-turning');
    frameRuler();
    showOffset();
    showMoment();
    formTitle.textContent = "That's your sky.";
    goLabel.textContent = 'Read it again';
    back.hidden = false;
    go.disabled = false;
    title.setAttribute('tabindex', '-1');
    title.focus({ preventScroll: false });
    layout();
    if (asked !== confirmed) follow();
  }

  form.addEventListener('yuhd:birth', (event) => {
    if (mode === 'rewinding') return;
    const confirmed = (event as CustomEvent<BirthConfirmed>).detail;
    const { details, resolved } = confirmed;
    const at = Math.round((resolved.start.utcMs + resolved.end.utcMs) / 2);
    const { name, lat, lon, timeZone } = details.place;
    stopEasing();
    offset = 0;
    showOffset();
    arrive({
      at,
      place: { name, lat, lon, timeZone },
      timeKnown: details.time.kind === 'exact',
      offsetSeconds: offsetAt(details.place, at),
      facts: factsFor(new Date(at), lon),
      daytime: sunAltitude(at, lat, lon) > DAY_ALTITUDE,
    }).catch((e: unknown) => {
      mode = 'born';
      go.disabled = false;
      hero.classList.remove('is-rewinding', 'is-asked', 'is-turning', 'is-born');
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

  // ---- the sky answers the birth sentence

  let asked: Answers | null = null;
  const tonight = (): SkyAsked => ({ at: baseNow().getTime(), place: homePlace });
  const sky = skyAnswers({
    tonight,
    now: Date.now,
    shown: () => ({ at: moment.getTime(), place }),
    show: showAsked,
    still: reducedMotion,
  });
  const band = skyBand(form, { tonight, still: reducedMotion, onView: runSkies });

  form.addEventListener('yuhd:answers', (event) => {
    asked = (event as CustomEvent<Answers>).detail;
    if (mode !== 'rewinding') follow();
  });

  /** The sky in view goes to what the sentence says, or back to tonight when it no longer says enough. */
  function follow(): void {
    if (!asked) return;
    if (isNarrow()) band.follow(asked);
    else if (sky.follow(asked)) writeText(askedLine, momentLine({ at: moment.getTime(), place }, asked));
    else if (isAside()) goHome();
  }

  /** The readings, the ruler and their threads tell of one moment; they step aside while the sky is on its way. */
  function isAside(): boolean {
    return hero.classList.contains('is-asked');
  }

  function stepAside(): void {
    stopEasing();
    leaveBirth();
    mode = 'asked';
    hero.classList.add('is-asked');
    back.hidden = false;
    renderer.setNatal(null);
    renderer.setFocus(null);
    renderer.setLore(null);
  }

  function showAsked(step: Step, moving: boolean): void {
    if (!isAside()) stepAside();
    moment = new Date(step.at);
    place = step.place;
    hero.classList.toggle('is-turning', moving);
    renderer.setSkyFade(step.light);
    renderer.setTrails(moving);
    renderer.holdDaylight(moving ? step.sunAlt : null);
    renderer.setMoment(moment, place, new Date(step.turnedTo));
    writeText(askedLine, momentLine({ at: step.at, place }, asked));
    if (moving) return;
    facts = factsFor(moment, place.lon);
    applySeason();
    updateLiftControl();
    partAroundText();
  }

  /** The kept row names the profile this confirmation saved, and the rings come from it. */
  function showKept(profile: Profile): void {
    if (editingId) {
      editingId = null;
      history.replaceState(null, '', location.pathname + location.search);
    }
    keptRowId = profile.id;
    activeProfile = profile;
    chartsLink.setAttribute('href', chartHref(profile, keeps));
    kept = keptSkyOf(profile);
    natal = bodies(new Date(kept.at));
    keptText.textContent = keeps ? KEPT : NOT_KEPT;
    profilesLink.hidden = !keeps;
    keptRow.hidden = false;
    writeEvents();
  }

  /** The page stops telling of a birth; what the sky shows next is the caller's to say. */
  function leaveBirth(): void {
    if (!birth) return;
    birth = null;
    hero.classList.remove('is-born');
    title.replaceChildren('One sky,', document.createElement('br'), 'three readings.');
    title.style.minHeight = '';
    formTitle.textContent = 'Now read yours.';
    goLabel.textContent = 'Read my sky';
    keptRow.hidden = true;
    showMark(false);
  }

  /** The live sky over home, with the ruler at now and its moments around now. */
  function showTonight(): void {
    stopEasing();
    sky.stop();
    leaveBirth();
    mode = 'now';
    offset = 0;
    hero.classList.remove('is-asked', 'is-turning');
    back.hidden = true;
    renderer.setSkyFade(1);
    renderer.setTrails(false);
    renderer.holdDaylight(null);
    renderer.setNatal(natal);
    frameRuler();
    showOffset();
    showMoment();
    layout();
  }

  /** Back to tonight the way the sky came, unless a new answer turns it elsewhere first; on a phone only the form's sky is seen to go. */
  async function returnToTonight(): Promise<void> {
    asked = null;
    if (isNarrow()) {
      showTonight();
      await band.returnToTonight();
      return;
    }
    const { at, place: home } = tonight();
    if (await sky.arrive(at, home)) showTonight();
  }

  function goHome(): void {
    returnToTonight().catch((e: unknown) => console.error('yuhd: the sky could not go back to tonight', e));
  }

  back.addEventListener('click', () => {
    if (mode !== 'rewinding') goHome();
  });

  must<HTMLButtonElement>(form, '[data-forget]').addEventListener('click', () => {
    const id = keptRowId;
    if (!id) return;
    profilesReady
      .then((profiles) => profiles.forget(id))
      .then(() => {
        keptRowId = null;
        activeProfile = null;
        chartsLink.removeAttribute('href');
        forYouCharts.removeAttribute('href');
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
    activeProfile = active;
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
    // A date field takes the middle of the screen when it gets focus, preventScroll or not; the glide comes after it.
    must<HTMLInputElement>(form, '#born-date').focus({ preventScroll: true });
    form.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: isNarrow() ? 'start' : 'center' });
  });

  let drag: { id: number; x: number } | null = null;
  stage.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('a, button, input, label, form, output')) return;
    drag = { id: e.pointerId, x: e.clientX };
  });
  const endDrag = (): void => {
    if (drag) hint.classList.add('is-done');
    drag = null;
  };
  stage.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    // A button let go off the sky sends no pointerup here; the next move with no button held ends the drag.
    if (e.buttons === 0) {
      endDrag();
      return;
    }
    renderer.panBy(e.clientX - drag.x);
    drag.x = e.clientX;
  });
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

  /** One sky draws at a time: the form's while it is on the screen, else the page's; none in a hidden tab. */
  function runSkies(): void {
    band.run(!document.hidden);
    if (document.hidden || band.inView()) renderer.stop();
    else renderer.start();
  }

  let timer = 0;
  /** The present moves on; a moved time stays the moment it was left at. */
  const tick = (): void => {
    writeEvents();
    if (mode !== 'now' || fixedAt) return;
    if (offset === 0) showMoment();
    else setOffset(moment.getTime() - baseNow().getTime());
    requestRulerDraw();
  };
  const wake = (): void => {
    runSkies();
    if (document.hidden) {
      clearInterval(timer);
    } else {
      tick();
      timer = window.setInterval(tick, 20_000);
    }
  };
  document.addEventListener('visibilitychange', wake);

  let narrow = isNarrow();
  new ResizeObserver(() => {
    const was = narrow;
    narrow = isNarrow();
    if (mode === 'asked' && narrow) showTonight();
    else layout();
    // The sentence stays; whichever sky is now in view takes it up.
    if (was !== narrow && mode === 'now') follow();
  }).observe(document.documentElement);
  const inBand = (change: MutationRecord): boolean => (change.target as Element).closest?.('[data-band]') != null;
  new MutationObserver((changes) => {
    if (!changes.every(inBand)) partAroundText();
  }).observe(form, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['hidden', 'aria-expanded'],
  });
  leadWords = new MutationObserver(partAroundText);
  leadWords.observe(lead, { subtree: true, childList: true, characterData: true });
  const reach = String((SCRUB_DAYS * DAY_MS) / MINUTE_MS);
  rulerTape.setAttribute('aria-valuemin', `-${reach}`);
  rulerTape.setAttribute('aria-valuemax', reach);
  showMoment();
  layout();
  wake();
  updateLiftControl();
  if ('requestIdleCallback' in window) requestIdleCallback(computeMoments, { timeout: 1200 });
  else setTimeout(computeMoments, 200);
  if (location.hash === '#forgotten') showForgotten();
  startProfiles().catch((e: unknown) => console.error('yuhd: profiles on this device could not be read', e));
}
