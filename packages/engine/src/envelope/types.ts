import type { BaziChart, BaziConventions } from '../bazi/bazi.ts';
import type { HumanDesignChart } from '../hd/types.ts';
import type { JyotishChart, JyotishConventions } from '../jyotish/jyotish.ts';

export type Sex = 'male' | 'female';
export type BirthInput = {
  time: { known: true; utc: string } | { known: false; windowStartUtc: string; windowEndUtc: string };
  lat: number;
  lon: number;
  sex: Sex | null;
};
export type Conventions = {
  jyotish: JyotishConventions;
  humanDesign: { node: 'true' | 'mean' };
  bazi: BaziConventions;
  fixed: {
    pre1972: 'ut1';
    houses: 'whole-sign';
    vargas: 'parashara';
    designArcDeg: 88;
    baziClocks: 'utc8-terms+true-solar';
    baziBalance: 'yuhd-simple-1';
    unknownTimeKeepShare: 0.9;
  };
};
export type ConventionsOverride = {
  jyotish?: Partial<JyotishConventions>;
  humanDesign?: Partial<Conventions['humanDesign']>;
  bazi?: Partial<BaziConventions>;
};
export type WarningCode = 'moshier-ephemeris' | 'high-latitude' | 'luck-pillars-omitted' | 'time-unknown';
export type Warning = { code: WarningCode; message: string };
export type Charts = { humanDesign: HumanDesignChart; jyotish: JyotishChart; bazi: BaziChart };

export type SensitivityKey =
  | 'hd-type'
  | 'hd-authority'
  | 'hd-profile'
  | 'ascendant-sign'
  | 'moon-nakshatra'
  | 'bz-hour'
  | 'bz-day'
  | 'bz-month'
  | 'bz-year';
export type SensitivityEntry = {
  value: string;
  holdsBeforeSeconds: number | null;
  holdsAfterSeconds: number | null;
  before: string | null;
  after: string | null;
};
export type Sensitivity = Record<SensitivityKey, SensitivityEntry>;

export type ValueShare = { value: string; share: number; ranges: { fromUtc: string; toUtc: string }[] };
export type FactVariation = { kept: string | null; share: number | null; values: ValueShare[] };
export type WindowVariation = Record<string, FactVariation>;

export type ChartEnvelope = {
  schema: 1;
  engine: {
    version: string;
    commit: string;
    swiss: { version: string; wasmSha256: string; ephemeris: { file: string; header: string; sha256: string }[] };
  };
  computedAt: string;
  input: BirthInput;
  conventions: Conventions;
  warnings: Warning[];
  jyotish: JyotishChart;
  humanDesign: HumanDesignChart;
  bazi: BaziChart;
  sensitivity: Sensitivity | null;
  windowVariation: WindowVariation | null;
};
