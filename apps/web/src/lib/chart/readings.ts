import type { ChartEnvelope } from '@yuhd/engine';
import { SOLAR_TERMS } from '../../scripts/sky/traditions.ts';
import { conventionChoices } from './conventions.ts';
import type { Fact } from './facts.ts';
import { type BodyLinks, GRAHA_OF } from './links.ts';
import { GRAHA_NAMES, nakshatraName } from './names.ts';
import { theBody } from './sky-view.ts';

export type ReadingPart = { kind: 'text' | 'strong' | 'han' | 'none'; text: string };
export type Reading = {
  tradition: 'Human Design' | 'Jyotish' | 'BaZi';
  parts: ReadingPart[];
  cites: string[];
  none: boolean;
};
export type ChartMetas = { humanDesign: string; jyotish: string; bazi: string };

const rev = (x: number): number => ((x % 360) + 360) % 360;
const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const valued = (fact: Fact | undefined): fact is Fact & { value: string } => Boolean(fact && fact.value !== null);

/** The solar term whose arrival began the BaZi month: the month-opening terms fall where the Sun reaches 15° + 30°·n. */
export function monthTermOf(sunLon: number): string {
  const term = SOLAR_TERMS[1 + 2 * Math.floor(rev(sunLon - 15) / 30)];
  if (!term) throw new Error(`No solar term at ${sunLon}`);
  return term;
}

export function readingsTitle(link: BodyLinks): string {
  return `${capitalize(theBody(link.body))}, read three ways`;
}

function gateLine(value: string): string {
  const match = /^(\d+)\.(\d+)$/.exec(value);
  return match ? `gate ${match[1]}, line ${match[2]}` : value;
}

function activationParts(fact: Fact | undefined, when: string): ReadingPart[] {
  if (!valued(fact)) return [{ kind: 'none', text: `${when}, the gate depends on your birth time` }];
  return [
    { kind: 'strong', text: gateLine(fact.value) },
    { kind: 'text', text: ` ${when}${fact.variation ? ', the line depending on your birth time' : ''}` },
  ];
}

function humanDesign(facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading {
  const personality = facts.get(`hd.personality.${link.body}`);
  const design = facts.get(`hd.design.${link.body}`);
  const [first, ...rest]: ReadingPart[] = [
    ...activationParts(personality, 'at your birth'),
    { kind: 'text', text: '; ' },
    ...activationParts(design, 'about three months before'),
    { kind: 'text', text: '.' },
  ];
  return {
    tradition: 'Human Design',
    parts: first ? [{ ...first, text: capitalize(first.text) }, ...rest] : rest,
    cites: [personality?.ids[0], design?.ids[0]].filter((id): id is string => id !== undefined),
    none: !valued(personality) && !valued(design),
  };
}

function jyotish(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading {
  const graha = GRAHA_OF[link.body];
  if (!graha) {
    const text =
      link.body === 'earth'
        ? 'Jyotish reads the sky from the Earth, so it has no Earth placement.'
        : `Jyotish reads the Sun, the Moon, five planets and the two nodes. ${capitalize(theBody(link.body))} is not among them.`;
    return { tradition: 'Jyotish', parts: [{ kind: 'none', text }], cites: [], none: true };
  }
  const prefix: ReadingPart[] =
    graha === 'rahu' || graha === 'ketu' ? [{ kind: 'text', text: `${GRAHA_NAMES[graha]}: ` }] : [];
  const fact = facts.get(`jy.${graha}`);
  if (!valued(fact)) {
    return {
      tradition: 'Jyotish',
      parts: [...prefix, { kind: 'none', text: fact?.variation ?? 'Its sign depends on your birth time.' }],
      cites: [],
      none: true,
    };
  }
  const placement = envelope.jyotish.grahas.find((g) => g.graha === graha);
  const nakshatra = placement?.nakshatra
    ? `${nakshatraName(placement.nakshatra)}${placement.pada === null ? '' : ` pada ${placement.pada}`}`
    : null;
  const d9 = facts.get(`jy.d9.${graha}`)?.value;
  const d10 = facts.get(`jy.d10.${graha}`)?.value;
  const parts: ReadingPart[] = [
    ...prefix,
    { kind: 'strong', text: fact.value },
    { kind: 'text', text: nakshatra ? `, ${nakshatra}.` : '.' },
  ];
  if (fact.variation) parts.push({ kind: 'text', text: ' ' }, { kind: 'none', text: fact.variation });
  if (d9 && d10) parts.push({ kind: 'text', text: ` ${d9} in the D9, ${d10} in the D10.` });
  return { tradition: 'Jyotish', parts, cites: fact.ids.slice(0, 1), none: false };
}

function bazi(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading {
  if (!link.factKeys.bazi.includes('bz.month')) {
    return {
      tradition: 'BaZi',
      parts: [
        {
          kind: 'none',
          text: 'BaZi reads no planets. Its pillars come from the calendar, and only the Sun’s solar terms set one of them.',
        },
      ],
      cites: [],
      none: true,
    };
  }
  const fact = facts.get('bz.month');
  if (!valued(fact)) {
    return {
      tradition: 'BaZi',
      parts: [{ kind: 'none', text: fact?.variation ?? 'The month pillar depends on your birth time.' }],
      cites: [],
      none: true,
    };
  }
  const [han = '', ...pinyin] = fact.value.split(' ');
  const sunLon =
    envelope.humanDesign.activations.find((a) => a.side === 'personality' && a.body === 'sun')?.lon ?? null;
  const parts: ReadingPart[] = [
    { kind: 'han', text: han },
    { kind: 'text', text: ' ' },
    { kind: 'strong', text: pinyin.join(' ') },
    { kind: 'text', text: ', the month pillar.' },
  ];
  if (sunLon !== null) {
    parts.push({ kind: 'text', text: ` Its month began when the Sun reached the solar term ${monthTermOf(sunLon)}.` });
  }
  return { tradition: 'BaZi', parts, cites: fact.ids.slice(0, 1), none: false };
}

export function readingsFor(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>, link: BodyLinks): Reading[] {
  return [humanDesign(facts, link), jyotish(envelope, facts, link), bazi(envelope, facts, link)];
}

/** The quiet line under each chart's title. */
export function chartMetas(envelope: ChartEnvelope, facts: ReadonlyMap<string, Fact>): ChartMetas {
  const top = ['hd.type', 'hd.authority', 'hd.profile'].map((key) => facts.get(key)?.value ?? null);
  const humanDesign = top.every((value) => value === null)
    ? 'type, authority and profile depend on your birth time'
    : top.map((value) => value ?? 'depends on your birth time').join(' · ');
  const ayanamsa = conventionChoices(envelope).find((choice) => choice.field === 'ayanamsa');
  const ayanamsaLabel = ayanamsa
    ? ayanamsa.options.find((option) => option.value === ayanamsa.current)?.label
    : undefined;
  const ayanamsaName = (ayanamsaLabel ?? envelope.conventions.jyotish.ayanamsa).toLowerCase();
  const ascendant = facts.get('jy.ascendant')?.value;
  const jyotishLine = ascendant
    ? `${ascendant.split(' · ')[0]} rising · ${ayanamsaName}`
    : `ascendant needs an exact time · ${ayanamsaName}`;
  const dayMaster = facts.get('bz.day-master')?.value;
  const strength = facts.get('bz.strength')?.value;
  const baziLine = dayMaster ? `day master ${dayMaster}${strength ? ` · ${strength}` : ''}` : '';
  return { humanDesign, jyotish: jyotishLine, bazi: baziLine };
}
