import { EARTH_BODIES, extractCitations } from '@yuhd/engine/ids';
import { WHAT_THIS_IS, type WhatKind } from '../../content/what-this-is.ts';
import { GRAHA_NAMES, isKey, nakshatraName, SIGN_NAMES } from '../chart/names.ts';
import type { PlaceSlot } from '../earth/belonging.ts';
import type { EarthBody } from '../earth/strong-lines.ts';

export type Tradition = 'hd' | 'jy' | 'bz' | 'sky';

/** The name a tradition goes by on the page. */
export const TRADITION_NAMES: Readonly<Record<Tradition, string>> = {
  hd: 'Human Design',
  jy: 'Jyotish',
  bz: 'BaZi',
  sky: 'The sky',
};

/** One line of the prompt's charts that names a tag: the fact before its tags, and what the prompt adds after them. */
export type PromptFact = {
  /** The line's place in the prompt: tags on one line name one row of the chart. */
  line: number;
  /** The heading it sits under, such as "Jyotish: the birth chart (D1)". */
  section: string;
  fact: string;
  detail: string | null;
};

const HD_KINDS: Readonly<Record<string, WhatKind>> = {
  type: 'hd-type',
  authority: 'hd-authority',
  profile: 'hd-profile',
  definition: 'hd-definition',
  center: 'hd-center',
  channel: 'hd-channel',
  cross: 'hd-cross',
  gate: 'hd-activation',
  personality: 'hd-activation',
  design: 'hd-activation',
};

const SKY_KINDS: Readonly<Record<string, WhatKind>> = {
  strong: 'sky-strong',
  near: 'sky-near',
  overhead: 'sky-overhead',
};

const BZ_KINDS: Readonly<Record<string, WhatKind>> = {
  pillar: 'bz-pillar',
  'day-master': 'bz-day-master',
  strength: 'bz-strength',
  element: 'bz-balance',
  favorable: 'bz-favorable',
  direction: 'bz-direction',
  clash: 'bz-clash',
  luck: 'bz-luck',
  annual: 'bz-annual',
  'ten-god': 'bz-ten-god',
  hidden: 'bz-hidden',
};

/** Whether a word is a tradition's short name, as a mark's `data-tradition` carries it. */
export function isTradition(name: string): name is Tradition {
  return Object.hasOwn(TRADITION_NAMES, name);
}

/** The tradition a tag belongs to: Human Design, Jyotish or BaZi by its prefix; the sky's own facts otherwise. */
export function traditionOf(id: string): Tradition {
  const prefix = id.split(':')[0];
  return prefix === 'hd' || prefix === 'jy' || prefix === 'bz' ? prefix : 'sky';
}

/** Every tag on a fact line of the prompt (a line starting "- "), with the lines that carry it, in the prompt's order. */
export function promptFacts(prompt: string): ReadonlyMap<string, readonly PromptFact[]> {
  const facts = new Map<string, PromptFact[]>();
  let section = '';
  prompt.split('\n').forEach((text, line) => {
    if (text.startsWith('### ')) section = text.slice(4).trim();
    else if (text.startsWith('## ')) section = '';
    if (!text.startsWith('- ')) return;
    const tags = extractCitations(text);
    const first = tags[0];
    const last = tags.at(-1);
    if (!first || !last) return;
    const after = text.slice(last.end).trim();
    const fact: PromptFact = { line, section, fact: text.slice(2, first.start).trim(), detail: after || null };
    for (const { id } of tags) {
      const list = facts.get(id) ?? [];
      if (!list.some((f) => f.line === line)) list.push(fact);
      facts.set(id, list);
    }
  });
  return facts;
}

function kindOf(id: string): WhatKind | null {
  const parts = id.split(':');
  const [system, field = '', next = ''] = parts;
  if (system === 'hd') return HD_KINDS[field] ?? null;
  if (system === 'bz') return BZ_KINDS[field] ?? null;
  if (system === 'sky') return SKY_KINDS[field] ?? 'sky-turning';
  if (system !== 'jy') return null;
  if (field === 'dasha') return parts.length === 3 ? 'jy-maha' : parts.length === 4 ? 'jy-antar' : 'jy-pratyantar';
  if (field === 'house') return 'jy-lord';
  if (field === 'rising-at') return 'jy-rising-at';
  if (field === 'transit') return 'jy-transit';
  if (field === 'contact') return 'jy-contact';
  if (next === 'd9' || next === 'd10') return 'jy-varga';
  return field === 'lagna' ? 'jy-ascendant' : 'jy-graha';
}

/** What a cited fact is, in one plain line chosen by the kind its ID names; null for an ID yuhd never writes. */
export function whatThisIs(id: string): string | null {
  const kind = kindOf(id);
  return kind ? WHAT_THIS_IS[kind] : null;
}

/**
 * Where a found tag's placement stands today: lit on the chart page, in the chart with no row there to light, read
 * differently since, or a passed moment of the sky.
 */
export type Place = 'link' | 'here' | 'changed' | 'past';

/**
 * Where a cited placement stands in the chart as it is now (spec §3.5), given today's IDs and the ones the chart page
 * can light: only those get a link, so "See it on the chart" never opens a chart with nothing lit. A transit, a contact,
 * a year pillar, a turning point and an antar or pratyantar dasha were the sky of their time, so a missing one is past;
 * any other missing placement means the chart now reads it differently, as after a convention change. The birth sky
 * over the Earth is drawn beside the reading from its own birth, so nothing is said of today's chart.
 */
export function placeNow(id: string, here: ReadonlySet<string>, lit: ReadonlySet<string>): Place {
  if (lit.has(id)) return 'link';
  if (here.has(id) || isOfTheEarth(id)) return 'here';
  const parts = id.split(':');
  const [system, field] = parts;
  const ofTheYear =
    system === 'sky' ||
    (system === 'bz' && field === 'annual') ||
    (system === 'jy' && (field === 'transit' || field === 'contact' || (field === 'dasha' && parts.length > 3)));
  return ofTheYear ? 'past' : 'changed';
}

/** What a tag names on the globe of "Where you belong": a body's line, or the sky from one of the visitor's places. */
export type OnGlobe = { kind: 'line'; body: EarthBody } | { kind: 'place'; slot: PlaceSlot };
const PLACE_SLOTS: readonly PlaceSlot[] = ['born', 'home', 'one', 'two', 'three'];

export function onGlobe(id: string): OnGlobe | null {
  const [system, field, first, second] = id.split(':');
  const body = EARTH_BODIES.find((name) => name === (field === 'near' ? second : first));
  const slot = PLACE_SLOTS.find((name) => name === first);
  if (system === 'sky' && field && Object.hasOwn(SKY_KINDS, field) && body) return { kind: 'line', body };
  return system === 'jy' && field === 'rising-at' && slot ? { kind: 'place', slot } : null;
}

/** Whether a tag is one of the birth sky over the Earth, which the reading's own globe shows. */
const isOfTheEarth = (id: string): boolean => onGlobe(id) !== null || id.startsWith('bz:direction:');

/** Where today's chart prompt's line numbers start, so its rows never share a number with a reading's own prompt. */
const CHART_LINES = 1_000_000;
/** Where the lines naming placements no prompt names start, each a row of its own. */
const NAMED_LINES = 2_000_000;

const grahaName = (key: string | undefined): string | null =>
  key !== undefined && isKey(GRAHA_NAMES, key) ? GRAHA_NAMES[key] : null;

/**
 * A placement no prompt line names, in words: an antar or pratyantar dasha other than the current ones, a slow
 * planet's transit of another sign, a gate's line, a nakshatra without its pada, a later Saturn return. A reading may
 * cite one, since its ID is the chart's; null for any other ID, rather than a guess.
 */
export function labelOf(id: string): string | null {
  const [system, field, ...rest] = id.split(':');
  if (system === 'jy' && field === 'dasha' && (rest.length === 2 || rest.length === 3)) {
    const [maha, antar, pratyantar] = rest.map(grahaName);
    if (!maha || !antar || (rest.length === 3 && !pratyantar)) return null;
    return pratyantar
      ? `Pratyantar dasha: ${pratyantar}, in ${maha} and ${antar}`
      : `Antar dasha: ${antar}, in ${maha}'s maha dasha`;
  }
  if (system === 'jy' && field === 'transit' && rest.length === 2) {
    const [graha, sign = ''] = rest;
    const name = grahaName(graha);
    return name && isKey(SIGN_NAMES, sign) ? `${name}'s transit of ${SIGN_NAMES[sign]}` : null;
  }
  if (system === 'jy' && rest.length === 2 && rest[0] === 'nakshatra' && rest[1]) {
    const who = field === 'lagna' ? 'Ascendant' : grahaName(field);
    return who ? `${who} in ${nakshatraName(rest[1])}` : null;
  }
  if (system === 'hd' && field === 'gate' && rest.length === 1) {
    const [, gate, line] = /^(\d{1,2})\.([1-6])$/.exec(rest[0] ?? '') ?? [];
    return gate && line ? `Gate ${gate}, line ${line}` : null;
  }
  if (system === 'sky' && field === 'saturn-return' && rest.length === 1 && /^\d+$/.test(rest[0] ?? '')) {
    return `Saturn return ${rest[0]}`;
  }
  return null;
}

/**
 * The facts behind a reading's tags (spec §3.5): as its own prompt gave them, as today's chart prompt gives them for
 * any tag its own lacks, and in words from the ID for a cited placement neither prompt names. The prompts' lines are
 * numbered apart, so a row of one is never taken for a row of another when a mark names each row once.
 */
export function readingFacts(
  own: string | null,
  chart: string,
  cited: Iterable<string> = [],
): ReadonlyMap<string, readonly PromptFact[]> {
  const today = [...promptFacts(chart)].map(
    ([id, facts]) => [id, facts.map((fact) => ({ ...fact, line: fact.line + CHART_LINES }))] as const,
  );
  const facts = new Map<string, readonly PromptFact[]>([...today, ...promptFacts(own ?? '')]);
  let line = NAMED_LINES;
  for (const id of cited) {
    const label = facts.has(id) ? null : labelOf(id);
    if (label) facts.set(id, [{ line: line++, section: '', fact: label, detail: null }]);
  }
  return facts;
}
