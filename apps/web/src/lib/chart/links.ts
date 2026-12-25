import type { ChartEnvelope } from '@yuhd/engine';
import { chartFacts } from './facts.ts';
import { type Graha, HD_BODY_NAMES } from './names.ts';

export type BodyLinks = {
  body: SkyBody;
  label: string;
  factKeys: { humanDesign: string[]; jyotish: string[]; bazi: string[] };
  inBirthSky: boolean;
};

/** Every body the page can light, in the order the body row lists them. */
export const SKY_BODIES = [
  'sun',
  'moon',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'north-node',
  'south-node',
  'earth',
] as const;
export type SkyBody = (typeof SKY_BODIES)[number];

export const GRAHA_OF: Readonly<Partial<Record<SkyBody, Graha>>> = {
  sun: 'sun',
  moon: 'moon',
  mercury: 'mercury',
  venus: 'venus',
  mars: 'mars',
  jupiter: 'jupiter',
  saturn: 'saturn',
  'north-node': 'rahu',
  'south-node': 'ketu',
};

/**
 * The body a citation ID is about, for the chart page to select (spec §3.5): a graha's placement, a Human Design
 * activation, a dasha's lord, a transit's or a contact's planet. Null for anything else.
 */
export function bodyOfId(id: string): SkyBody | null {
  const parts = id.split(':');
  const [system, field = '', third = ''] = parts;
  const ofGraha = (name: string): SkyBody | null => SKY_BODIES.find((b) => GRAHA_OF[b] === name) ?? null;
  if (system === 'hd' && (field === 'personality' || field === 'design')) {
    return SKY_BODIES.find((b) => b === third) ?? null;
  }
  if (system === 'sky' && (field === 'strong' || field === 'near' || field === 'overhead')) {
    return SKY_BODIES.find((b) => b === parts.at(-1)) ?? null;
  }
  if (system !== 'jy' || field === 'house' || field === 'lagna') return null;
  if (field === 'dasha') return ofGraha(parts.at(-1) ?? '');
  return ofGraha(field === 'transit' || field === 'contact' ? third : field);
}

export function bodyOfGraha(graha: Graha): SkyBody {
  const body = SKY_BODIES.find((b) => GRAHA_OF[b] === graha);
  if (!body) throw new Error(`No sky body for the graha ${graha}`);
  return body;
}

const NOT_IN_SKY: ReadonlySet<SkyBody> = new Set(['north-node', 'south-node', 'earth']);

/** For each body, the facts it lights in each tradition: selecting one lights it everywhere it appears. */
export function bodyLinks(envelope: ChartEnvelope): BodyLinks[] {
  const keys = new Set(chartFacts(envelope).flatMap((group) => group.facts.map((fact) => fact.key)));
  const present = (list: string[]): string[] => list.filter((key) => keys.has(key));
  return SKY_BODIES.map((body) => {
    const graha = GRAHA_OF[body];
    return {
      body,
      label: HD_BODY_NAMES[body],
      factKeys: {
        humanDesign: present([`hd.personality.${body}`, `hd.design.${body}`]),
        jyotish: graha ? present([`jy.${graha}`, `jy.d9.${graha}`, `jy.d10.${graha}`]) : [],
        bazi: body === 'sun' ? present(['bz.month']) : [],
      },
      inBirthSky: !NOT_IN_SKY.has(body),
    };
  });
}
