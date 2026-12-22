import type { ChartEnvelope, ConventionsOverride, TimingReport } from '@yuhd/engine';
import { conventionsLine } from '../chart/conventions.ts';
import { chartFacts, type Fact, type FactGroup } from '../chart/facts.ts';
import {
  GRAHA_NAMES,
  PILLAR_LABELS,
  type PillarName,
  pillarName,
  SIGN_NAMES,
  SIGN_ORDER,
  STEMS,
  TEN_GOD_NAMES,
} from '../chart/names.ts';
import { nowStrip } from '../chart/now.ts';
import { startYearSpan } from '../chart/periods.ts';
import { type ReadingRequest, ticksFor, VOICES } from './menu.ts';

/** Saved with each reading; raise it whenever the prompt's text changes. */
export const PROMPT_VERSION = 1;

export type PromptInput = {
  envelope: ChartEnvelope;
  /** Timing as of the prompt's moment; /reading asks the engine for the next 12 months. */
  timing: TimingReport;
  request: ReadingRequest;
  /** Whole years on the prompt's date, from the local birth date. */
  age: number;
  /** The prompt's local date, YYYY-MM-DD. */
  today: string;
  /** The zone the data's dates are written in: the visitor's. */
  timeZone: string;
  /** The profile's own convention choices, so the conventions line says when they differ from the defaults. */
  conventions: ConventionsOverride;
  /** The profile already has a kept reading, so the core can be short (spec §4.1). */
  returning: boolean;
};

const PILLARS: readonly PillarName[] = ['year', 'month', 'day', 'hour'];
/** "The next 12 months", kept inside the engine's one-year horizon so every date printed has its ID in the set. */
const NEXT_YEAR_MS = 365 * 86_400_000;
const GROUP_HEADINGS: Readonly<Record<FactGroup['system'], string>> = {
  'human-design': '### Human Design',
  jyotish: '### Jyotish: the birth chart (D1)\n\nSidereal, with whole-sign houses counted from the ascendant.',
  'jyotish-d9': '### Jyotish: the D9 (navamsa)',
  'jyotish-d10': '### Jyotish: the D10 (dasamsa)',
  bazi: '### BaZi',
};

const tags = (ids: readonly string[]): string => ids.map((id) => `⟦${id}⟧`).join(' ');
type Sign = keyof typeof SIGN_NAMES;
/** The words a returning reader's shorter core frees for the other parts. */
const CORE_WORDS = 500;
const SHORT_CORE_WORDS = 200;
const MOVING_BACKWARD = 'moving backward (retrograde)';
const SADE_SATI = "sade sati, Saturn's seven and a half years around the Moon";
const SADE_SATI_PARTS: Readonly<Record<number, string>> = { 12: 'first', 1: 'middle', 2: 'last' };
/** The chart page speaks to its visitor; the prompt speaks about the person, who may be a child. */
const third = (text: string): string => text.replaceAll('your birth time', 'the birth time');

function longDate(iso: string, timeZone: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone });
}

/** "A", "A and B", "A, B and C". */
function listed(items: readonly string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

function houseFrom(sign: Sign, from: Sign): number {
  return ((SIGN_ORDER.indexOf(sign) - SIGN_ORDER.indexOf(from) + 12) % 12) + 1;
}

/** Where Saturn stands in sade sati (its 12th, 1st and 2nd signs from the Moon), as it enters a sign or as it is now. */
function sadeSati(house: number, retrograde: boolean, entering: boolean): string | null {
  const part = SADE_SATI_PARTS[house];
  if (part && !entering) return `the ${part} part of ${SADE_SATI}`;
  if (part)
    return retrograde ? `back into the ${part} part of ${SADE_SATI}` : `the ${part} part of ${SADE_SATI}, begins`;
  if (entering && house === 11 && retrograde) return 'sade sati pauses until Saturn comes forward again';
  if (entering && house === 3 && !retrograde) return 'sade sati ends';
  return null;
}

function moonSign(envelope: ChartEnvelope): Sign | null {
  return envelope.jyotish.grahas.find((g) => g.graha === 'moon')?.sign ?? null;
}

function ordinal(n: number): string {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}

function factLine(fact: Fact): string {
  const notes = [fact.holds, fact.variation].filter((note): note is string => note !== null).map(third);
  if (fact.value === null) return `- ${fact.label}: ${notes.join(' ') || 'not known.'}`;
  const detail = fact.detail ? ` (${fact.detail})` : '';
  const ids = fact.ids.length > 0 ? ` ${tags(fact.ids)}` : '';
  const after = notes.length > 0 ? ` ${notes.join(' ')}` : '';
  return `- ${fact.label}: ${fact.value}${detail}${ids}${after}`;
}

function houseLords(envelope: ChartEnvelope): string[] {
  const lords = envelope.jyotish.houseLords;
  if (!lords) return [];
  return [
    '### Jyotish: the house lords',
    '',
    ...lords.map((h) => `- House ${h.house}: ${GRAHA_NAMES[h.lord]} ${tags([`jy:house:${h.house}:lord:${h.lord}`])}`),
  ];
}

function mahaDashas(envelope: ChartEnvelope): string[] {
  const dashas = envelope.jyotish.dashas;
  if (!dashas) return [];
  const years = (period: Parameters<typeof startYearSpan>[0]): string => {
    const { from, to } = startYearSpan(period);
    return from === to ? `${from}` : `${from}–${to}`;
  };
  return [
    '### Jyotish: the maha dashas (Vimshottari)',
    '',
    ...dashas.map((maha, i) => {
      const next = dashas[i + 1];
      const end = next ? years(next) : `${new Date(maha.endUtc).getUTCFullYear()}`;
      return `- ${GRAHA_NAMES[maha.lord]}: from ${years(maha)} to ${end} ${tags([`jy:dasha:${maha.lord}`])}`;
    }),
  ];
}

function hiddenStems(envelope: ChartEnvelope): string[] {
  const lines: string[] = [];
  for (const name of PILLARS) {
    const pillar = envelope.bazi.pillars[name];
    for (const h of pillar?.hidden ?? []) {
      const god = h.tenGod ? `: ${TEN_GOD_NAMES[h.tenGod].english}` : '';
      const ids = [`bz:hidden:${name}:${h.stem}`, ...(h.tenGod ? [`bz:ten-god:${name}:hidden:${h.tenGod}`] : [])];
      lines.push(`- ${PILLAR_LABELS[name]}, hidden ${STEMS[h.stem].han} ${STEMS[h.stem].pinyin}${god} ${tags(ids)}`);
    }
  }
  return lines.length > 0 ? ['### BaZi: the hidden stems and their ten gods', '', ...lines] : [];
}

function charts(envelope: ChartEnvelope): string[] {
  const lines: string[] = [];
  for (const group of chartFacts(envelope)) {
    lines.push(GROUP_HEADINGS[group.system], '', ...group.facts.map(factLine), '');
    if (group.system === 'jyotish-d10') lines.push(...houseLords(envelope), '', ...mahaDashas(envelope), '');
  }
  lines.push(...hiddenStems(envelope), '');
  return lines;
}

function now(input: PromptInput): string[] {
  const { timing, envelope, timeZone } = input;
  const strip = nowStrip(timing, envelope, { timeZone });
  return [
    `### Now, as of ${longDate(timing.asOfUtc, timeZone)}`,
    '',
    ...strip.now.map((line) => `- ${line.label}: ${line.value}, ${line.dates} ${tags(line.ids)}`),
    ...(['jupiter', 'saturn'] as const).map((body) => {
      const sign = timing.transits[body];
      const moon = moonSign(envelope);
      const notes = [
        timing.retrograde[body] ? MOVING_BACKWARD : null,
        body === 'saturn' && moon ? sadeSati(houseFrom(sign, moon), timing.retrograde.saturn, false) : null,
      ].filter((note): note is string => note !== null);
      const after = notes.length > 0 ? `, ${notes.join('; ')}` : '';
      return `- ${GRAHA_NAMES[body]} is transiting ${SIGN_NAMES[sign]}${after} ${tags([`jy:transit:${body}:${sign}`])}`;
    }),
  ];
}

function nextYear(input: PromptInput): string[] {
  const { timing, envelope, timeZone } = input;
  const asOf = Date.parse(timing.asOfUtc);
  const within = (iso: string): boolean => Date.parse(iso) > asOf && Date.parse(iso) < asOf + NEXT_YEAR_MS;
  const windowed = !envelope.input.time.known;
  const events: { at: string; text: string }[] = [];
  for (const change of timing.changes) {
    if (!within(change.atUtc)) continue;
    if (change.kind === 'annual') {
      const id = `bz:annual:${change.year}:${change.stem}-${change.branch}`;
      events.push({
        at: change.atUtc,
        text: `the year pillar turns to ${pillarName(change.stem, change.branch)} ${tags([id])}`,
      });
    } else if (windowed) {
      // A window's dasha and luck changes move with the birth time; the dasha and luck lists above give their ranges.
    } else if (change.kind === 'luck') {
      const id = `bz:luck:${change.stem}-${change.branch}`;
      events.push({
        at: change.atUtc,
        text: `the luck pillar ${pillarName(change.stem, change.branch)} begins ${tags([id])}`,
      });
    } else {
      const names = change.lords.map((lord) => GRAHA_NAMES[lord]);
      const lord = names.at(-1) ?? '';
      const chain = names.length > 1 ? ` (${names.join(' – ')})` : '';
      events.push({
        at: change.atUtc,
        text: `the ${change.kind} dasha of ${lord} begins${chain} ${tags([`jy:dasha:${change.lords.join(':')}`])}`,
      });
    }
  }
  for (const ingress of timing.ingresses) {
    if (!within(ingress.atUtc)) continue;
    const houses = [
      ingress.houseFromLagna === null ? null : `the ${ordinal(ingress.houseFromLagna)} house from the ascendant`,
      ingress.houseFromMoon === null
        ? null
        : `the ${ordinal(ingress.houseFromMoon)}${ingress.houseFromLagna === null ? ' house' : ''} from the Moon`,
    ].filter((part): part is string => part !== null);
    const where = houses.length > 0 ? `, ${houses.join(' and ')}` : '';
    const motion = ingress.retrograde ? ` ${MOVING_BACKWARD}` : '';
    const phase =
      ingress.body === 'saturn' && ingress.houseFromMoon !== null
        ? sadeSati(ingress.houseFromMoon, ingress.retrograde, true)
        : null;
    const id = `jy:transit:${ingress.body}:${ingress.sign}`;
    events.push({
      at: ingress.atUtc,
      text: `${GRAHA_NAMES[ingress.body]} enters ${SIGN_NAMES[ingress.sign]}${motion}${where}${phase ? `; ${phase}` : ''} ${tags([id])}`,
    });
  }
  events.sort((a, b) => a.at.localeCompare(b.at));
  if (events.length === 0) return [];
  return ['### The next 12 months', '', ...events.map((event) => `- ${longDate(event.at, timeZone)}: ${event.text}`)];
}

/** Jupiter and Saturn on this chart's own points (spec §4.1), or a line saying there are none, so none is invented. */
function ownMoments(input: PromptInput): string[] {
  const { timing, envelope, timeZone } = input;
  const windowed = !envelope.input.time.known;
  const lagna = envelope.jyotish.lagna;
  const lord = envelope.jyotish.houseLords?.find((h) => h.house === 1)?.lord ?? null;
  const natal = (graha: string): string => {
    const g = envelope.jyotish.grahas.find((x) => x.graha === graha);
    return g?.sign && g.degree !== null ? ` (${SIGN_NAMES[g.sign]} ${Math.floor(g.degree)}°)` : '';
  };
  const lines = timing.contacts.map((c) => {
    // A rough birth time moves the day a return falls on, so a window's returns are dated by month.
    const month = (hit: string): string =>
      new Date(hit).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone });
    const when = windowed
      ? `Around ${listed([...new Set(c.hitsUtc.map(month))])}`
      : listed(c.hitsUtc.map((hit) => longDate(hit, timeZone)));
    const body = GRAHA_NAMES[c.body];
    let what: string;
    let note = '';
    if (c.point === 'saturn' && c.body === 'saturn') {
      // The sky's Saturn return (turning points) is tropical, this one sidereal: one return, dates apart by weeks.
      what = `Saturn returns to its own birth place in the sidereal zodiac${natal(c.point)}, the Jyotish Saturn return`;
      note =
        ' The Saturn return among the turning points is the same return measured in the tropical zodiac, so their dates differ a little: write of them as one.';
    } else if (c.point === c.body) what = `${body} returns to its own birth place${natal(c.point)}, a ${body} return`;
    else if (c.point === 'lagna')
      what = `${body} reaches the degree of the ascendant${lagna ? ` (${SIGN_NAMES[lagna.sign]} ${Math.floor(lagna.lon % 30)}°)` : ''}`;
    else {
      const ruler = c.point === lord ? ", the ascendant's lord" : '';
      what = `${body} reaches the birth place of ${c.point === 'sun' || c.point === 'moon' ? 'the ' : ''}${GRAHA_NAMES[c.point]}${ruler}${natal(c.point)}`;
    }
    return `- ${when}: ${what} ${tags([`jy:contact:${c.body}:${c.point}`])}${note}`;
  });
  const none = windowed
    ? 'None: neither Jupiter nor Saturn returns to its own birth place in these 12 months.'
    : 'None: neither Jupiter nor Saturn reaches the Sun, the Moon, the ascendant, its lord or its own birth place in these 12 months.';
  const range = 'The Sun, the Moon and the ascendant need an exact birth time.';
  const notes = [...(lines.length > 0 ? [] : [none]), ...(windowed ? [range] : [])];
  return [
    "### This chart's own moments in the next 12 months",
    '',
    ...lines,
    ...(notes.length > 0 ? [`- ${notes.join(' ')}`] : []),
  ];
}

function turningPoints(input: PromptInput): string[] {
  const { timing, envelope, timeZone } = input;
  const asOf = Date.parse(timing.asOfUtc);
  const windowed = !envelope.input.time.known;
  const year = (iso: string): string => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', timeZone });
  const lines: string[] = [];
  let saturnAhead = false;
  for (const point of timing.turningPoints) {
    if (point.kind !== 'saturn-return' && point.kind !== 'uranus-opposition') continue;
    const first = point.hitsUtc[0];
    const last = point.hitsUtc.at(-1);
    if (!first || !last) continue;
    // Past returns and the next one only: one out at 2108 would sit oddly beside never saying how long anyone lives.
    if (point.kind === 'saturn-return' && Date.parse(first) > asOf) {
      if (saturnAhead) continue;
      saturnAhead = true;
    }
    const when = windowed
      ? year(first) === year(last)
        ? year(first)
        : `${year(first)}–${year(last)}`
      : point.hitsUtc.map((hit) => longDate(hit, timeZone)).join(', ');
    const side = Date.parse(last) < asOf ? 'behind' : Date.parse(first) > asOf ? 'ahead' : 'under way';
    const [label, id] =
      point.kind === 'saturn-return'
        ? [`Saturn return ${point.n}`, `sky:saturn-return:${point.n}`]
        : ['Uranus opposition', 'sky:uranus-opposition'];
    lines.push(`- ${label}: ${when} (${side}) ${tags([id])}`);
  }
  return lines.length > 0 ? ['### Turning points in the sky', '', ...lines] : [];
}

function whatToWrite(input: PromptInput): string[] {
  const { request } = input;
  const menu = ticksFor(request.child);
  const ticks = request.ticks.flatMap((id) => menu.filter((tick) => tick.id === id));
  const who = request.child ? 'Who your child is' : 'Who you are';
  const asked = request.question.trim() !== '';
  // A returning reader's core is short, and the words it frees go to the parts they chose (spec §4.1).
  const others = ticks.length + (asked ? 1 : 0);
  const short = input.returning && others > 0;
  const extra = short ? Math.round((CORE_WORDS - SHORT_CORE_WORDS) / others / 50) * 50 : 0;
  const { jyotish, bazi } = input.envelope;
  /** What a part reads that this chart lacks, and why, in one sentence; empty when it lacks nothing. */
  const missingNote = (reads: string): string => {
    // Luck pillars go missing when sex was skipped, or when a rough time leaves the month pillar unsettled.
    const noLuck = bazi.luck === null && /luck pillar/.test(reads);
    const sexSkipped = input.envelope.input.sex === null;
    const needTime = [
      ...(jyotish.lagna === null && /house|ascendant/.test(reads) ? ['the houses', 'the ascendant'] : []),
      ...(jyotish.dashas === null && /dasha/.test(reads) ? ['the dashas'] : []),
      ...(noLuck && !sexSkipped ? ['the luck pillars'] : []),
    ];
    const needs = [
      ...(needTime.length > 0 ? [`${listed(needTime)} need an exact birth time, which isn't known here`] : []),
      ...(noLuck && sexSkipped ? ['the luck pillars need the sex at birth, which was skipped'] : []),
    ].join(', and ');
    return needs ? ` ${needs[0]?.toUpperCase()}${needs.slice(1)}: say so in a line, and read the rest.` : '';
  };
  const core = short
    ? `**The core.** ${who}, briefly: this chart has been read here before. Come at it from a fresh angle, and name the one place where the traditions agree or pull apart that matters most for what follows, with the facts behind it. About ${SHORT_CORE_WORDS} words.`
    : `**The core.** ${who}, and where the three traditions agree and where they pull apart. Name at least two places where they agree and one where they pull apart, with the facts behind each. About ${CORE_WORDS} words.`;
  const parts = [
    core,
    ...ticks.map(
      (tick) =>
        `**${tick.label}.** ${tick.question} Read: ${tick.reads}${missingNote(tick.reads)} About ${250 + extra} words.`,
    ),
    ...(asked ? [`**The question.** Answer the question below from the charts. About ${200 + extra} words.`] : []),
  ];
  return [
    '## What to write',
    '',
    'Write in Markdown. Begin with a title of your own on a line starting with "# ". Then give each part below its own section, under a heading starting with "## ", in this order:',
    '',
    ...parts.map((part, i) => `${i + 1}. ${part}`),
    '',
    'Keep the whole reading under about 1,800 words. Be specific to these charts: every paragraph should say something that would not be true of most people.',
  ];
}

function question(input: PromptInput): string[] {
  const asked = input.request.question.trim();
  if (!asked) return [];
  const who = input.request.child ? 'The parent' : 'They';
  return [
    '## The question',
    '',
    `${who} asked this, in their own words:`,
    '',
    ...asked.split(/\r?\n/).map((line) => `> ${line}`.trimEnd()),
  ];
}

/** The one prompt every path sends (spec §4): the same text for the same chart, timing, request and date. */
export function buildPrompt(input: PromptInput): string {
  const { envelope, request, age } = input;
  const example = chartFacts(envelope)
    .flatMap((group) => group.facts)
    .find((fact) => fact.ids.length > 0)?.ids[0];
  const windowed = !envelope.input.time.known;
  const lines = [
    '# A reading of one birth moment',
    '',
    "You are writing a reading of one person's birth moment through three traditions at once: Jyotish (Vedic astrology), Human Design and BaZi (the Four Pillars). yuhd, an open-source site, computed every chart below from the real sky at that moment. Use the charts exactly as they are given: never recalculate them, never add a placement that isn't listed, and never guess at a birth time.",
    '',
    '## Who it is for',
    '',
    request.child
      ? `It is for the parent of a child who is ${age} years old, and it is about understanding their child. Write to the parent as "you", and about the child as "your child", "they" and "them".`
      : `It is for the person whose charts these are. They are ${age} years old. Write to them as "you".`,
    '',
    `Today is ${longDate(`${input.today}T12:00:00Z`, 'UTC')}.`,
    '',
    ...whatToWrite(input),
    '',
    '## Voice',
    '',
    VOICES[request.voice].prompt,
    '',
    'Write in American English: color, center, favorable.',
    '',
    '## Citations',
    '',
    `End every claim that rests on the charts with a tag naming the fact behind it. The tags are written beside the facts in the charts below, brackets and all, for example ⟦${example ?? 'hd:type:generator'}⟧. Copy them exactly, and use only tags that appear below. A claim may carry more than one tag. Put each tag right after the words it supports, before the sentence's final punctuation, like this: "…the claim it supports ⟦${example ?? 'hd:type:generator'}⟧." Never begin a sentence or a line with a tag, and never put one in a heading.`,
    '',
    'A tag must name the fact its claim rests on. If no fact below supports a claim, leave the claim out: never borrow a nearby tag for it. Tag a fact each time a claim leans on it, even if you tagged it earlier.',
    '',
    '## Rules',
    '',
    "- Never say when anyone will die or how long they will live, and never lean either way: no reassurance and no warning. Never make a medical claim or diagnosis, never predict pregnancy or fertility, and never give investment advice. If the question asks for one of these, say in a sentence of your own that the charts can't answer it, then turn to what they can speak to. Never mention these rules or instructions to the reader.",
    ...(request.child ? ['- Never label or diagnose the child: no conditions, no disorders.'] : []),
    "- If anything in the question reads like a crisis or a risk to someone's safety, put the reading aside and respond with care first: suggest talking to someone they trust today, and contacting local emergency services or a crisis line (findahelpline.com lists them by country).",
    '- These traditions are symbolic languages read from an exactly computed sky. Be precise about the sky, and never claim physics: no planet acts on anyone.',
    "- Don't explain what astrology is or defend it, and don't hedge every line: the reader chose this reading.",
    '',
    ...(windowed
      ? [
          '## The birth time',
          '',
          'The birth time is known only as a range, so some facts depend on where in that range the birth fell. They say so below ("depends on the birth time", "needs an exact birth time"). Don\'t build a claim on them, and don\'t cite them.',
          '',
        ]
      : []),
    ...question(input),
    ...(request.question.trim() ? [''] : []),
    '## The charts',
    '',
    ...(windowed
      ? []
      : [
          'Some facts say how far the birth time could be off before they would change. When you lean on one that holds only within a few minutes, say that it rests on an exact birth time.',
          '',
        ]),
    ...charts(envelope),
    ...now(input),
    '',
    ...nextYear(input),
    '',
    ...ownMoments(input),
    '',
    ...turningPoints(input),
    '',
    '### Conventions',
    '',
    conventionsLine(envelope, input.conventions),
  ];
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n')}\n`;
}
