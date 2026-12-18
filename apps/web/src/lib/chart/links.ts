import type { ChartEnvelope } from '@yuhd/engine';
import { chartFacts } from './facts.ts';
import { HD_BODY_NAMES } from './names.ts';

export type SkyBody =
  | 'sun'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto'
  | 'north-node'
  | 'south-node'
  | 'earth';
export type BodyLinks = {
  body: SkyBody;
  label: string;
  factKeys: { humanDesign: string[]; jyotish: string[]; bazi: string[] };
  inBirthSky: boolean;
};

const ORDER: readonly SkyBody[] = [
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
];
const GRAHA: Partial<Record<SkyBody, string>> = {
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
const NOT_IN_SKY: ReadonlySet<SkyBody> = new Set(['north-node', 'south-node', 'earth']);

/** For each body, the facts it lights in each tradition: selecting one lights it everywhere it appears. */
export function bodyLinks(envelope: ChartEnvelope): BodyLinks[] {
  const keys = new Set(chartFacts(envelope).flatMap((group) => group.facts.map((fact) => fact.key)));
  const present = (list: string[]): string[] => list.filter((key) => keys.has(key));
  return ORDER.map((body) => {
    const graha = GRAHA[body];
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
