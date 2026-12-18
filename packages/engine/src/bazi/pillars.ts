import { EarthBranch, HeavenStem, type SixtyCycle, YinYang } from 'tyme4ts';
import type { Moment } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';
import { PILLARS } from '../ids/vocab.ts';
import { termClock, trueSolarClock } from './clocks.ts';
import {
  BAZI_ELEMENTS,
  type BaziElement,
  BRANCHES,
  type Branch,
  type Polarity,
  STEMS,
  type Stem,
  type StemBranch,
  TEN_GODS,
  type TenGod,
} from './names.ts';
import { type DayRollover, eightCharAt } from './tyme.ts';

export type PillarName = (typeof PILLARS)[number];
export const PILLAR_NAMES: readonly PillarName[] = PILLARS;
export type HiddenStem = { stem: Stem; element: BaziElement; tenGod: TenGod | null };
export type Pillar = {
  stem: Stem;
  branch: Branch;
  element: BaziElement;
  polarity: Polarity;
  branchElement: BaziElement;
  tenGod: TenGod | null;
  hidden: HiddenStem[];
};
export type PillarIds = Record<PillarName, StemBranch>;

function idsOf(cycle: SixtyCycle): StemBranch {
  return { stem: STEMS[cycle.getHeavenStem().getIndex()], branch: BRANCHES[cycle.getEarthBranch().getIndex()] };
}

export function pillarIdsAt(core: PositionCore, moment: Moment, lonDeg: number, rollover: DayRollover): PillarIds {
  const term = eightCharAt(termClock(moment), rollover);
  const solar = eightCharAt(trueSolarClock(core, moment, lonDeg), rollover);
  return {
    year: idsOf(term.getYear()),
    month: idsOf(term.getMonth()),
    day: idsOf(solar.getDay()),
    hour: idsOf(solar.getHour()),
  };
}

export function pillarOf(ids: StemBranch, dayMaster: Stem | null, isDayPillar: boolean): Pillar {
  const stem = HeavenStem.fromIndex(STEMS.indexOf(ids.stem));
  const branch = EarthBranch.fromIndex(BRANCHES.indexOf(ids.branch));
  const master = dayMaster === null ? null : HeavenStem.fromIndex(STEMS.indexOf(dayMaster));
  const tenGodOf = (target: HeavenStem): TenGod | null =>
    master ? TEN_GODS[master.getTenStar(target).getIndex()] : null;
  const hidden = [...branch.getHideHeavenStems()]
    .sort((a, b) => b.getType() - a.getType())
    .map((h) => {
      const s = h.getHeavenStem();
      return { stem: STEMS[s.getIndex()], element: BAZI_ELEMENTS[s.getElement().getIndex()], tenGod: tenGodOf(s) };
    });
  return {
    stem: ids.stem,
    branch: ids.branch,
    element: BAZI_ELEMENTS[stem.getElement().getIndex()],
    polarity: stem.getYinYang() === YinYang.YANG ? 'yang' : 'yin',
    branchElement: BAZI_ELEMENTS[branch.getElement().getIndex()],
    tenGod: isDayPillar ? null : tenGodOf(stem),
    hidden,
  };
}

export function clashesOf(ids: Partial<Record<PillarName, StemBranch | null>>): [PillarName, PillarName][] {
  const present = PILLAR_NAMES.filter((name) => ids[name]);
  const clashes: [PillarName, PillarName][] = [];
  present.forEach((a, i) => {
    for (const b of present.slice(i + 1)) {
      const branchA = BRANCHES.indexOf((ids[a] as StemBranch).branch);
      const branchB = BRANCHES.indexOf((ids[b] as StemBranch).branch);
      if ((branchA + 6) % 12 === branchB) clashes.push([a, b]);
    }
  });
  return clashes;
}
