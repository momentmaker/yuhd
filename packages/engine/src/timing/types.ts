import type { Branch, Stem, StemBranch } from '../bazi/names.ts';
import type { Graha, Sign } from '../jyotish/tables.ts';

export type Dated = { startUtc: string; endUtc: string };
export type TimingChange =
  | { kind: 'maha' | 'antar' | 'pratyantar'; lords: Graha[]; atUtc: string }
  | { kind: 'luck'; stem: Stem; branch: Branch; atUtc: string }
  | { kind: 'annual'; year: number; stem: Stem; branch: Branch; atUtc: string };
export type Ingress = {
  body: 'jupiter' | 'saturn';
  sign: Sign;
  atUtc: string;
  houseFromLagna: number | null;
  houseFromMoon: number | null;
};
export type TurningPoint =
  | { kind: 'maha'; lord: Graha; atUtc: string }
  | { kind: 'luck'; stem: Stem; branch: Branch; atUtc: string }
  | { kind: 'saturn-return'; n: number; hitsUtc: string[] }
  | { kind: 'uranus-opposition'; hitsUtc: string[] };
export type TimingReport = {
  kind: 'timing';
  asOfUtc: string;
  horizonYears: number;
  ageYears: number;
  current: {
    dasha: {
      maha: Graha;
      antar: Graha;
      pratyantar: Graha;
      mahaPeriod: Dated;
      antarPeriod: Dated;
      pratyantarPeriod: Dated;
    } | null;
    luck: (StemBranch & Dated) | null;
    annual: { year: number; stem: Stem; branch: Branch } & Dated;
  };
  transits: { jupiter: Sign; saturn: Sign };
  changes: TimingChange[];
  ingresses: Ingress[];
  turningPoints: TurningPoint[];
};
