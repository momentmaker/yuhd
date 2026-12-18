import { type BAZI_ELEMENTS, BRANCHES, STEMS, type TEN_GODS } from '../ids/vocab.ts';

export { BAZI_ELEMENTS, BRANCHES, STEMS, TEN_GODS } from '../ids/vocab.ts';

export type Stem = (typeof STEMS)[number];
export type Branch = (typeof BRANCHES)[number];
export type BaziElement = (typeof BAZI_ELEMENTS)[number];
export type TenGod = (typeof TEN_GODS)[number];
export type Polarity = 'yang' | 'yin';
export type StemBranch = { stem: Stem; branch: Branch };

export function stemBranchId(sb: StemBranch): string {
  return `${sb.stem}-${sb.branch}`;
}

export function sixtyIndex(sb: StemBranch): number {
  const stem = STEMS.indexOf(sb.stem);
  const branch = BRANCHES.indexOf(sb.branch);
  for (let i = stem; i < 60; i += 10) if (i % 12 === branch) return i;
  throw new Error(`${stemBranchId(sb)} is not in the sixty cycle`);
}
