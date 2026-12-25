import type { ChartEnvelope } from '@yuhd/engine';
import { centerOf } from '../chart/bodygraph-geometry.ts';
import {
  AUTHORITY_NAMES,
  CENTER_NAMES,
  type Center,
  type HdAuthority,
  isKey,
  type PillarName,
  SIGN_ORDER,
  type Sign,
} from '../chart/names.ts';
import type { BookPage } from './book.ts';
import type { ReadingRequest, TickId } from './menu.ts';

/**
 * The figure drawn from the chart that opens a page (the comps' decision 2). `charts` is the three traditions' own
 * charts, lit where the page's tags fall; on page one they are the reading's key, their names led by their marks.
 */
export type Frontis =
  | { kind: 'charts'; key: boolean }
  | { kind: 'channels' }
  | { kind: 'chapter' }
  | { kind: 'year' }
  | { kind: 'question'; text: string }
  /** The Earth as it was at the birth, for "Where you belong". */
  | { kind: 'earth' }
  | { kind: 'then' };

/** What the prompt asked to be written, section by section: the core, each question in turn, then their own question. */
type Part = 'core' | TickId | 'question';

function figureFor(part: Part | undefined, request: ReadingRequest | null, envelope: ChartEnvelope): Frontis {
  // A figure with nothing to draw gives way to the three charts: no defined channel, or no dashas and no luck pillars.
  if (part === 'gifts' && (envelope.humanDesign.channels ?? []).length > 0) return { kind: 'channels' };
  if (
    part === 'chapter' &&
    ((envelope.jyotish.dashas ?? []).length > 0 || (envelope.bazi.luck?.pillars ?? []).length > 0)
  ) {
    return { kind: 'chapter' };
  }
  if (part === 'year') return { kind: 'year' };
  if (part === 'belong') return { kind: 'earth' };
  if (part === 'question' && request) return { kind: 'question', text: request.question.trim() };
  return { kind: 'charts', key: false };
}

/**
 * One figure for each page and one for "Then and now". The sections answer the prompt's parts in its order (`prompt.ts`
 * asks for them so), so when there are as many titled sections as parts, the nth titled page is the nth part. Words
 * before the first section open the book with the key, which is never shown twice. When the sections don't match the
 * parts (a model that split one or added one), or a reading was pasted with no prompt, every other page gets the three
 * charts: no question's figure lands on another's page.
 */
export function frontispieces(
  pages: readonly BookPage[],
  request: ReadingRequest | null,
  envelope: ChartEnvelope,
): Frontis[] {
  const parts: Part[] = request
    ? ['core', ...request.ticks, ...(request.question.trim() ? ['question' as const] : [])]
    : [];
  // Order says which section answers what only when there are as many titled sections as the prompt asked for.
  const matched = request !== null && pages.filter((page) => page.title !== null).length === parts.length;
  let titled = 0;
  const nextPart = (): Part | undefined => {
    const part = matched ? parts[titled] : titled === 0 ? 'core' : undefined;
    titled += 1;
    return part;
  };
  let keyed = false;
  const figures = pages.map((page): Frontis => {
    const part = page.title === null ? 'core' : nextPart();
    if (part === 'core' && !keyed) {
      keyed = true;
      return { kind: 'charts', key: true };
    }
    return figureFor(part === 'core' ? undefined : part, request, envelope);
  });
  return [...figures, { kind: 'then' }];
}

/** The parts of the three charts a page's tags fall on: the bodygraph's centers and channels, signs, pillars. */
export type ChartLight = {
  centers: ReadonlySet<Center>;
  /** As `lo-hi`, the way the IDs name them. */
  channels: ReadonlySet<string>;
  signs: ReadonlySet<Sign>;
  pillars: ReadonlySet<PillarName>;
};

/** Where an authority is felt, for the authorities that have a center of their own. */
const AUTHORITY_CENTERS: Readonly<Partial<Record<HdAuthority, Center>>> = {
  emotional: 'solar-plexus',
  sacral: 'sacral',
  splenic: 'spleen',
  'ego-manifested': 'heart',
  'ego-projected': 'heart',
  'self-projected': 'g',
};
const PILLAR_NAMES: readonly PillarName[] = ['year', 'month', 'day', 'hour'];
const isPillar = (name: string): name is PillarName => PILLAR_NAMES.some((p) => p === name);
/** The center a gate sits in; none for a number that is no gate. */
function centerAt(text: string): Center | null {
  const gate = Number.parseInt(text, 10);
  return gate >= 1 && gate <= 64 ? centerOf(gate) : null;
}

/** The parts of the charts some found tags fall on (the comps' decision 2: a figure "drawn from the chart"). */
export function chartLight(ids: readonly string[], envelope: ChartEnvelope): ChartLight {
  const centers = new Set<Center>();
  const channels = new Set<string>();
  const signs = new Set<Sign>();
  const pillars = new Set<PillarName>();
  const signOf = (graha: string): Sign | null => envelope.jyotish.grahas.find((g) => g.graha === graha)?.sign ?? null;
  const lagna = envelope.jyotish.lagna?.sign ?? null;
  const houseSign = (house: number): Sign | null =>
    lagna === null ? null : (SIGN_ORDER[(SIGN_ORDER.indexOf(lagna) + house - 1) % 12] ?? null);
  const light = <T>(set: Set<T>, value: T | null | undefined): void => {
    if (value !== null && value !== undefined) set.add(value);
  };
  for (const id of ids) {
    const [system, field = '', third = '', fourth = ''] = id.split(':');
    if (system === 'hd') {
      if (field === 'center' && isKey(CENTER_NAMES, third)) light(centers, third);
      else if (field === 'channel') {
        const [lo = '', hi = ''] = third.split('-');
        channels.add(third);
        light(centers, centerAt(lo));
        light(centers, centerAt(hi));
      } else if (field === 'gate') light(centers, centerAt(third));
      else if (field === 'personality' || field === 'design') light(centers, centerAt(fourth));
      else if (field === 'authority' && isKey(AUTHORITY_NAMES, third)) light(centers, AUTHORITY_CENTERS[third]);
    } else if (system === 'jy') {
      if (field === 'lagna' && (third === 'sign' || third === 'nakshatra')) light(signs, lagna);
      else if (field === 'house') light(signs, houseSign(Number.parseInt(third, 10)));
      else if (['sign', 'house', 'dignity', 'nakshatra', 'retrograde', 'vargottama'].includes(third)) {
        light(signs, signOf(field));
      }
    } else if (system === 'bz') {
      if ((field === 'pillar' || field === 'ten-god' || field === 'hidden') && isPillar(third)) pillars.add(third);
      else if (field === 'day-master') pillars.add('day');
      else if (field === 'clash') for (const name of third.split('-')) if (isPillar(name)) pillars.add(name);
    }
  }
  return { centers, channels, signs, pillars };
}
