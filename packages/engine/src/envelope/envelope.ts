import { computeBazi } from '../bazi/bazi.ts';
import { FULL_PRECISION_WINDOW, isFullPrecision } from '../core/position-core.ts';
import type { PositionCore, Runtime } from '../core/types.ts';
import { computeHumanDesign, designMoment } from '../hd/human-design.ts';
import { computeJyotish } from '../jyotish/jyotish.ts';
import { ENGINE_VERSION } from '../version.ts';
import { resolveConventions } from './conventions.ts';
import { birthInputOf, type KnownInput, type ValidatedInput, validateInput } from './input.ts';
import type { BirthInput, ChartEnvelope, Charts, Conventions, Warning, WarningCode } from './types.ts';
import { computeWindowedCharts } from './windowed.ts';

const HIGH_LATITUDE_DEG = 66;
const MESSAGES: Readonly<Record<WarningCode, string>> = {
  'moshier-ephemeris': `Some positions fall outside ${FULL_PRECISION_WINDOW}, so they come from the Moshier analytic ephemeris (within about 2 arcseconds) instead of the DE441 files.`,
  'high-latitude': 'Above 66° latitude the ascendant moves erratically; treat the ascendant and houses with care.',
  'luck-pillars-omitted': 'Sex was not given, so BaZi luck pillars are omitted. They are never assumed.',
  'time-unknown':
    'The birth time is unknown. The ascendant, houses and hour pillar are missing; other findings are kept only where they hold for at least 90% of the time window.',
};

export function engineInfo(runtime: Runtime): ChartEnvelope['engine'] {
  return {
    version: ENGINE_VERSION,
    commit: typeof __YUHD_ENGINE_COMMIT__ === 'string' ? __YUHD_ENGINE_COMMIT__ : 'unbuilt',
    swiss: { ...runtime.swiss, ephemeris: runtime.swiss.ephemeris.map((e) => ({ ...e })) },
  };
}

export function warningsFor(core: PositionCore, input: ValidatedInput): Warning[] {
  const earliest = input.kind === 'known' ? input.moment : input.start;
  const latest = input.kind === 'known' ? input.moment : input.end;
  const active: Record<WarningCode, boolean> = {
    'moshier-ephemeris': !isFullPrecision(designMoment(core, earliest).jdUt) || !isFullPrecision(latest.jdUt),
    'high-latitude': Math.abs(input.lat) > HIGH_LATITUDE_DEG,
    'luck-pillars-omitted': input.sex === null,
    'time-unknown': input.kind === 'window',
  };
  return (Object.keys(MESSAGES) as WarningCode[])
    .filter((code) => active[code])
    .map((code) => ({ code, message: MESSAGES[code] }));
}

function knownCharts(core: PositionCore, input: KnownInput, conventions: Conventions): Charts {
  return {
    humanDesign: computeHumanDesign(core, input.moment, { node: conventions.humanDesign.node }),
    jyotish: computeJyotish(core, input.moment, { lat: input.lat, lon: input.lon }, conventions.jyotish),
    bazi: computeBazi(core, input.moment, {
      lon: input.lon,
      sex: input.sex,
      withHour: true,
      conventions: conventions.bazi,
    }),
  };
}

export function buildChart(
  runtime: Runtime,
  input: BirthInput,
  conventions?: unknown,
  options: { now?: () => Date } = {},
): ChartEnvelope {
  const resolved = resolveConventions(conventions);
  const validated = validateInput(runtime.core, input);
  const windowed = validated.kind === 'window' ? computeWindowedCharts(runtime.core, validated, resolved) : null;
  const charts = validated.kind === 'known' ? knownCharts(runtime.core, validated, resolved) : (windowed as Charts);
  return {
    schema: 1,
    engine: engineInfo(runtime),
    computedAt: (options.now ?? (() => new Date()))().toISOString(),
    input: birthInputOf(validated),
    conventions: resolved,
    warnings: warningsFor(runtime.core, validated),
    jyotish: charts.jyotish,
    humanDesign: charts.humanDesign,
    bazi: charts.bazi,
    sensitivity: null,
    windowVariation: windowed ? windowed.variation : null,
  };
}
