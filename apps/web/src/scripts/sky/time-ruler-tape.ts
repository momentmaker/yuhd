import type { Place } from './places';
import {
  DAY_MS,
  dayLabel,
  daylight,
  type LocalDay,
  localDayKey,
  localDays,
  type Moment,
  type Span,
} from './time-ruler';

const NS = 'http://www.w3.org/2000/svg';
/** Where the day bands stand and the ticks hang from, in the tape's 56px. */
const BASELINE = 30;
/** Days of calendar worked out past what shows, so a drag rarely has to work out more. */
const CALENDAR_MARGIN_DAYS = 4;
/** The tape fades out over this much at each end, so no label is cut off mid-word at the gutter. */
const FADE_PX = 36;

type Attrs = Record<string, string | number>;

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs, parent: Element): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent.appendChild(el);
  return el;
}

/** A 1px line falls on a pixel's center. */
const crisp = (x: number): number => Math.round(x) + 0.5;

/** Where the tape stands: the place whose days it marks, the instant it is drawn from, and its zero day's word. */
export interface TapeFrame {
  place: Place;
  origin: number;
  zeroWord: string;
}

/**
 * The ruler's tape: day bands, midnight and six-hour ticks, day labels and moments, drawn once in time
 * coordinates and slid under a fixed needle, so a drag moves one transform instead of redrawing.
 */
export class RulerTape {
  private readonly slide: SVGGElement;
  private readonly daysLayer: SVGGElement;
  private readonly momentsLayer: SVGGElement;
  private readonly needle: SVGLineElement;
  private readonly needleDot: SVGCircleElement;
  private readonly fadeStops: SVGStopElement[];
  private readonly drawn = new Map<number, SVGGElement>();
  private readonly bands = new Map<number, Span[]>();
  private calendar: LocalDay[] = [];
  private moments: readonly Moment[] = [];
  private width = 0;
  private pxPerDay = 170;
  private zeroKey = Number.NaN;

  constructor(
    svg: SVGSVGElement,
    private frame: TapeFrame,
  ) {
    const defs = svgEl('defs', {}, svg);
    const fade = svgEl('linearGradient', { id: 'ruler-fade' }, defs);
    this.fadeStops = [0, 1, 1, 0].map((opacity) =>
      svgEl('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': opacity }, fade),
    );
    const mask = svgEl(
      'mask',
      { id: 'ruler-fade-mask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: '100%', height: '100%' },
      defs,
    );
    svgEl('rect', { width: '100%', height: '100%', fill: 'url(#ruler-fade)' }, mask);
    const faded = svgEl('g', { mask: 'url(#ruler-fade-mask)' }, svg);
    svgEl('line', { class: 'tape-base', x1: 0, x2: '100%', y1: BASELINE + 0.5, y2: BASELINE + 0.5 }, faded);
    this.slide = svgEl('g', {}, faded);
    this.daysLayer = svgEl('g', {}, this.slide);
    this.momentsLayer = svgEl('g', {}, this.slide);
    this.needle = svgEl('line', { class: 'tape-needle', y1: 0, y2: BASELINE + 10, 'data-ruler-needle': '' }, svg);
    this.needleDot = svgEl('circle', { class: 'tape-needle-dot', cy: BASELINE - 24, r: 3 }, svg);
  }

  setMoments(moments: readonly Moment[]): void {
    this.moments = moments;
    this.drawMoments();
  }

  /** Another place or zero: its days, daylight and moments are worked out afresh. */
  setFrame(frame: TapeFrame): void {
    this.frame = frame;
    this.zeroKey = Number.NaN;
    this.calendar = [];
    this.bands.clear();
    this.clearDays();
    this.setMoments([]);
  }

  /** A new width or scale; a new scale redraws everything at it. */
  resize(width: number, pxPerDay: number): void {
    this.width = width;
    const edge = width > 0 ? Math.min(0.25, FADE_PX / width) : 0;
    for (const [i, offset] of [0, edge, 1 - edge, 1].entries())
      this.fadeStops[i]?.setAttribute('offset', String(offset));
    if (pxPerDay === this.pxPerDay) return;
    this.pxPerDay = pxPerDay;
    this.clearDays();
    this.drawMoments();
  }

  /** Slide the tape so `shown` sits under the needle; `zero` is the instant the ruler's offsets count from. */
  draw(shown: number, needleX: number, zero: number): void {
    const zeroKey = localDayKey(zero, this.frame.place.timeZone);
    if (zeroKey !== this.zeroKey) {
      this.zeroKey = zeroKey;
      this.clearDays();
    }
    const from = shown - (needleX / this.pxPerDay + 1) * DAY_MS;
    const to = shown + ((this.width - needleX) / this.pxPerDay + 1) * DAY_MS;
    for (const day of this.daysOver(from, to)) {
      if (!this.drawn.has(day.key)) this.drawn.set(day.key, this.drawDay(day));
    }
    const shift = Math.round(needleX) - Math.round(this.x(shown));
    this.slide.setAttribute('transform', `translate(${shift} 0)`);
    const x = crisp(needleX);
    this.needle.setAttribute('x1', String(x));
    this.needle.setAttribute('x2', String(x));
    this.needleDot.setAttribute('cx', String(x));
  }

  private x(ms: number): number {
    return ((ms - this.frame.origin) / DAY_MS) * this.pxPerDay;
  }

  private daysOver(from: number, to: number): LocalDay[] {
    const first = this.calendar[0];
    const last = this.calendar.at(-1);
    if (!first || !last || from < first.start || to > last.end) {
      const margin = CALENDAR_MARGIN_DAYS * DAY_MS;
      this.calendar = localDays(from - margin, to + margin, this.frame.place.timeZone);
    }
    return this.calendar.filter((d) => d.end > from && d.start < to);
  }

  private clearDays(): void {
    this.daysLayer.replaceChildren();
    this.drawn.clear();
  }

  private drawDay(day: LocalDay): SVGGElement {
    const g = svgEl('g', {}, this.daysLayer);
    let bands = this.bands.get(day.key);
    if (!bands) {
      bands = daylight(day, this.frame.place.lat, this.frame.place.lon);
      this.bands.set(day.key, bands);
    }
    for (const band of bands) {
      const left = this.x(band.start);
      svgEl('rect', { class: 'tape-band', x: left, y: BASELINE - 6, width: this.x(band.end) - left, height: 6 }, g);
    }
    const midnight = crisp(this.x(day.start));
    svgEl('line', { class: 'tape-midnight', x1: midnight, x2: midnight, y1: BASELINE, y2: BASELINE + 9 }, g);
    for (const quarter of day.quarters) {
      const x = crisp(this.x(quarter));
      svgEl('line', { class: 'tape-quarter', x1: x, x2: x, y1: BASELINE, y2: BASELINE + 4 }, g);
    }
    const label = svgEl('text', { class: 'tape-label', x: midnight + 3.5, y: BASELINE + 22 }, g);
    label.textContent = dayLabel(day, this.zeroKey, this.frame.zeroWord);
    if (day.key === this.zeroKey) label.classList.add('is-zero');
    return g;
  }

  private drawMoments(): void {
    this.momentsLayer.replaceChildren();
    for (const m of this.moments) {
      const x = crisp(this.x(m.at));
      svgEl('line', { class: 'tape-stem', x1: x, x2: x, y1: BASELINE - 14, y2: BASELINE }, this.momentsLayer);
      svgEl('circle', { class: 'tape-moment', cx: x, cy: BASELINE - 17, r: 2.8, 'data-at': m.at }, this.momentsLayer);
    }
  }
}
