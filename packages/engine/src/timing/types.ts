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
  /** Entered moving backward, as Jupiter re-enters a sign it has just left. */
  retrograde: boolean;
  houseFromLagna: number | null;
  houseFromMoon: number | null;
};
/** Jupiter or Saturn on the exact sidereal place of a natal point, every pass of a retrograde loop; a return when the point is the body itself. */
export type Contact = { body: 'jupiter' | 'saturn'; point: Graha | 'lagna'; hitsUtc: string[] };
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
  retrograde: { jupiter: boolean; saturn: boolean };
  changes: TimingChange[];
  ingresses: Ingress[];
  contacts: Contact[];
  turningPoints: TurningPoint[];
};
