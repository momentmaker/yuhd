import { assembleBazi } from '../bazi/bazi.ts';
import { computeLuck, type LuckPillars } from '../bazi/luck.ts';
import { BRANCHES, STEMS, type StemBranch } from '../bazi/names.ts';
import { pillarIdsAt } from '../bazi/pillars.ts';
import { isoFromJd, isoFromUnixMs, type Moment, shiftMoment } from '../core/time.ts';
import type { PositionCore } from '../core/types.ts';
import { ANGLE_INDEX, activationsFor, chartFromActivations, designMoment } from '../hd/human-design.ts';
import type { CrossAngle, HumanDesignChart } from '../hd/types.ts';
import { INCARNATION_CROSSES } from '../hd/vendor/incarnation-crosses.ts';
import { CHANNELS } from '../hd/vendor/mechanics.ts';
import { DIGNITIES, HD_AUTHORITIES, HD_DEFINITIONS, HD_TYPES } from '../ids/vocab.ts';
import {
  dashasOut,
  type GrahaPlacement,
  grahaLongitude,
  grahaPlacements,
  type JyotishChart,
  type MahaOut,
} from '../jyotish/jyotish.ts';
import { NAKSHATRAS, SIGNS } from '../jyotish/tables.ts';
import { vimshottari } from '../jyotish/vimshottari.ts';
import { type Segment, summarizeSegments, sweepFacts, WINDOW_STEP_SECONDS } from '../sensitivity/window.ts';
import type { WindowInput } from './input.ts';
import type { Charts, Conventions, WindowVariation } from './types.ts';
import { baziFacts, channelFact, type Facts, humanDesignFacts, jyotishFacts } from './window-facts.ts';

export type WindowedCharts = Charts & { variation: WindowVariation };
type Kept = (key: string) => string | null;

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  if (value === null || value === 'null') return null;
  if (!(allowed as readonly string[]).includes(value)) throw new Error(`unexpected fact value ${value}`);
  return value as T;
}

function stemBranchOf(value: string | null): StemBranch | null {
  if (value === null || value === 'null') return null;
  const [stem, branch] = value.split('-');
  return { stem: oneOf(stem, STEMS) as StemBranch['stem'], branch: oneOf(branch, BRANCHES) as StemBranch['branch'] };
}

function region(segments: readonly Segment[] | undefined, value: string): { from: number; to: number } {
  const matching = (segments ?? []).filter((s) => s.value === value);
  return { from: Math.min(...matching.map((s) => s.from)), to: Math.max(...matching.map((s) => s.to)) };
}

function numberOrNull(value: string | null): number | null {
  return value === null ? null : Number(value);
}

function applyHd(c: HumanDesignChart, kept: Kept): HumanDesignChart {
  const profile = kept('hd.profile');
  const cross = kept('hd.cross');
  const crossOf = (value: string): HumanDesignChart['cross'] => {
    const [angle, gates] = value.split(':') as [CrossAngle, string];
    const four = gates.split('-').map(Number) as [number, number, number, number];
    return { angle, gates: four, name: INCARNATION_CROSSES[four[0]][ANGLE_INDEX[angle]] };
  };
  return {
    designUtc: null,
    activations: c.activations.map((a) => {
      const gate = numberOrNull(kept(`hd.${a.side}.${a.body}.gate`));
      const line = numberOrNull(kept(`hd.${a.side}.${a.body}.line`));
      return { ...a, lon: gate === a.gate && line === a.line ? a.lon : null, gate, line };
    }),
    type: oneOf(kept('hd.type'), HD_TYPES),
    authority: oneOf(kept('hd.authority'), HD_AUTHORITIES),
    profile:
      profile === null ? null : { personality: Number(profile.split('-')[0]), design: Number(profile.split('-')[1]) },
    definition: oneOf(kept('hd.definition'), HD_DEFINITIONS),
    centers: c.centers.map(({ center }) => ({
      center,
      state: oneOf(kept(`hd.center.${center}`), ['defined', 'open']),
    })),
    channels: CHANNELS.filter((channel) => kept(channelFact(channel)) === 'present').map(
      ([lo, hi]): [number, number] => [lo, hi],
    ),
    cross: cross === null ? null : crossOf(cross),
  };
}

function applyJyotish(
  grahas: readonly GrahaPlacement[],
  ayanamsaDeg: number,
  kept: Kept,
  dashas: MahaOut[] | null,
): JyotishChart {
  return {
    ayanamsaDeg,
    lagna: null,
    houseLords: null,
    dashas,
    grahas: grahas.map((g) => {
      const sign = oneOf(kept(`jy.${g.graha}.sign`), SIGNS);
      const nakshatra = oneOf(kept(`jy.${g.graha}.nakshatra`), NAKSHATRAS);
      const padaText = kept(`jy.${g.graha}.pada`);
      const pada = padaText === null ? null : Number(padaText);
      const d9 = oneOf(kept(`jy.${g.graha}.d9`), SIGNS);
      const retrograde = kept(`jy.${g.graha}.retrograde`);
      const d10 = oneOf(kept(`jy.${g.graha}.d10`), SIGNS);
      const dignity = oneOf(kept(`jy.${g.graha}.dignity`), DIGNITIES);
      const consistent =
        sign === g.sign &&
        nakshatra === g.nakshatra &&
        pada === g.pada &&
        d9 === g.d9 &&
        d10 === g.d10 &&
        dignity === g.dignity;
      return {
        ...g,
        lon: consistent ? g.lon : null,
        degree: consistent ? g.degree : null,
        sign,
        nakshatra,
        pada,
        house: null,
        d9,
        vargottama: sign !== null && d9 !== null ? sign === d9 : null,
        d10,
        dignity,
        retrograde: retrograde === null ? null : retrograde === 'true',
      };
    }),
  };
}

function rangeOf(a: string, b: string): { earliestUtc: string; latestUtc: string } {
  return Date.parse(a) <= Date.parse(b) ? { earliestUtc: a, latestUtc: b } : { earliestUtc: b, latestUtc: a };
}

export function computeWindowedCharts(
  core: PositionCore,
  input: WindowInput,
  conventions: Conventions,
): WindowedCharts {
  const at = (offset: number): Moment => shiftMoment(input.start, offset);
  const humanDesignAt = (m: Moment): HumanDesignChart =>
    chartFromActivations(activationsFor(core, m, designMoment(core, m), conventions.humanDesign.node), null);
  const grahasAt = (m: Moment): GrahaPlacement[] => grahaPlacements(core, m.jdUt, conventions.jyotish, null);
  const sweepLayer = (factsAt: (m: Moment) => Facts) =>
    sweepFacts((t) => factsAt(at(t)), input.durationSeconds, WINDOW_STEP_SECONDS);
  const segments = new Map([
    ...sweepLayer((m) => humanDesignFacts(humanDesignAt(m))),
    ...sweepLayer((m) => jyotishFacts(grahasAt(m))),
    ...sweepLayer((m) => baziFacts(pillarIdsAt(core, m, input.lon, conventions.bazi.dayRollover))),
  ]);
  const isoAt = (offset: number): string => isoFromUnixMs(at(offset).unixMs);
  const summaries = new Map(
    [...segments].map(([key, list]) => [
      key,
      summarizeSegments(list, input.durationSeconds, conventions.fixed.unknownTimeKeepShare, isoAt),
    ]),
  );
  const kept: Kept = (key) => summaries.get(key)?.kept ?? null;
  const midOffset = input.durationSeconds / 2;
  const representative = (span: { from: number; to: number }): number =>
    midOffset >= span.from && midOffset < span.to ? midOffset : (span.from + span.to) / 2;

  const moonNakshatra = kept('jy.moon.nakshatra');
  let dashas: MahaOut[] | null = null;
  if (moonNakshatra !== null) {
    const span = region(segments.get('jy.moon.nakshatra'), moonNakshatra);
    const mahasAt = (offset: number) => {
      const m = at(offset);
      return vimshottari(
        m.jdUt,
        grahaLongitude(core, m.jdUt, 'moon', conventions.jyotish).lon,
        conventions.jyotish.dashaYearDays,
      );
    };
    const iso = (jd: number): string => isoFromJd(input.start, jd);
    const early = mahasAt(span.from);
    const late = mahasAt(Math.max(span.from, span.to - 1));
    dashas = dashasOut(input.start, mahasAt(representative(span))).map((maha, i) => ({
      ...maha,
      startRange: rangeOf(iso(early[i].startJd), iso(late[i].startJd)),
      antars: maha.antars.map((antar, j) => ({
        ...antar,
        startRange: rangeOf(iso(early[i].antars[j].startJd), iso(late[i].antars[j].startJd)),
      })),
    }));
  }

  const yearPillar = kept('bz.year');
  const monthPillar = kept('bz.month');
  let luck: LuckPillars | null = null;
  if (input.sex !== null && monthPillar !== null) {
    const span = region(segments.get('bz.month'), monthPillar);
    const sex = input.sex;
    const luckAt = (offset: number): LuckPillars => computeLuck(at(offset), sex, conventions.bazi.luckStart);
    const early = luckAt(span.from);
    const late = luckAt(Math.max(span.from, span.to - 1));
    const main = luckAt(representative(span));
    luck = {
      ...main,
      pillars: main.pillars.map((p, i) => ({
        ...p,
        startRange: rangeOf(early.pillars[i].startUtc, late.pillars[i].startUtc),
      })),
    };
  }

  const assembled = assembleBazi(
    {
      year: stemBranchOf(yearPillar),
      month: stemBranchOf(monthPillar),
      day: stemBranchOf(kept('bz.day')),
      hour: null,
    },
    { termClockUtc8: null, trueSolar: null },
    luck,
  );
  const bazi = { ...assembled, balance: monthPillar === null ? null : assembled.balance };
  const variation = Object.fromEntries([...summaries].filter(([, v]) => v.values.length > 1));
  return {
    humanDesign: applyHd(humanDesignAt(input.mid), kept),
    jyotish: applyJyotish(
      grahasAt(input.mid),
      core.ayanamsa(input.mid.jdUt, conventions.jyotish.ayanamsa),
      kept,
      dashas,
    ),
    bazi,
    variation,
  };
}
