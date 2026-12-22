import { annualPillar, lichunUnixMs } from '../bazi/annual.ts';
import { angularDifference } from '../core/angles.ts';
import { invalid, isRecord } from '../core/errors.ts';
import { isoFromJd, isoFromUnixMs, type Moment } from '../core/time.ts';
import { type Runtime, TROPICAL } from '../core/types.ts';
import { validateSwitchableConventions } from '../envelope/conventions.ts';
import { momentFromUtc, validateInput } from '../envelope/input.ts';
import type { ChartEnvelope } from '../envelope/types.ts';
import { grahaLongitude } from '../jyotish/jyotish.ts';
import { signIndex, wholeSignHouse } from '../jyotish/placements.ts';
import { type Graha, SIGNS, type Sign } from '../jyotish/tables.ts';
import { subPeriods } from '../jyotish/vimshottari.ts';
import { findAngleCrossings, findValueChanges } from './changes.ts';
import type { Contact, Dated, Ingress, TimingChange, TimingReport, TurningPoint } from './types.ts';

export const LIFETIME_YEARS = 120;
const YEAR_DAYS = 365.2425;
const SATURN_PERIOD_YEARS = 29.457;

function contains(period: Dated, ms: number): boolean {
  return Date.parse(period.startUtc) <= ms && ms < Date.parse(period.endUtc);
}

function ageYears(birthMs: number, asOfMs: number): number {
  const b = new Date(birthMs);
  const a = new Date(asOfMs);
  const before =
    a.getUTCMonth() < b.getUTCMonth() || (a.getUTCMonth() === b.getUTCMonth() && a.getUTCDate() < b.getUTCDate());
  return a.getUTCFullYear() - b.getUTCFullYear() - (before ? 1 : 0);
}

export function timing(runtime: Runtime, envelope: ChartEnvelope, asOfUtc: string, horizonYears = 1): TimingReport {
  if (!(Number.isFinite(horizonYears) && horizonYears > 0 && horizonYears <= LIFETIME_YEARS)) {
    throw invalid('horizonYears', `must be more than 0 and at most ${LIFETIME_YEARS}`);
  }
  if (!isRecord(envelope)) throw invalid('envelope', 'must be a chart envelope object');
  if (envelope.schema !== 1) throw invalid('envelope.schema', 'must be 1; this engine reads chart envelope v1');
  validateSwitchableConventions(envelope.conventions, 'envelope.conventions');
  const { core } = runtime;
  const asOf = momentFromUtc(core, asOfUtc, 'asOfUtc');
  const input = validateInput(core, envelope.input);
  const birth: Moment = input.kind === 'known' ? input.moment : input.mid;
  const earliest = input.kind === 'known' ? input.moment : input.start;
  if (asOf.unixMs < earliest.unixMs) throw invalid('asOfUtc', 'must not be before birth');
  const endMs = asOf.unixMs + horizonYears * YEAR_DAYS * 86_400_000;
  const endJd = asOf.jdUt + horizonYears * YEAR_DAYS;
  const iso = (jd: number): string => isoFromJd(asOf, jd);
  const birthIso = (jd: number): string => isoFromJd(birth, jd);
  const within = (atUtc: string): boolean => Date.parse(atUtc) > asOf.unixMs && Date.parse(atUtc) <= endMs;
  const changes: TimingChange[] = [];

  let dasha: TimingReport['current']['dasha'] = null;
  for (const maha of envelope.jyotish.dashas ?? []) {
    if (within(maha.startUtc)) changes.push({ kind: 'maha', lords: [maha.lord], atUtc: maha.startUtc });
    for (const antar of maha.antars) {
      if (within(antar.startUtc))
        changes.push({ kind: 'antar', lords: [maha.lord, antar.lord], atUtc: antar.startUtc });
      const antarMs = { lord: antar.lord, startJd: Date.parse(antar.startUtc), endJd: Date.parse(antar.endUtc) };
      if (antarMs.endJd <= asOf.unixMs || antarMs.startJd > endMs) continue;
      for (const p of subPeriods(antarMs)) {
        const period = { startUtc: isoFromUnixMs(p.startJd), endUtc: isoFromUnixMs(p.endJd) };
        if (within(period.startUtc))
          changes.push({ kind: 'pratyantar', lords: [maha.lord, antar.lord, p.lord], atUtc: period.startUtc });
        if (contains(period, asOf.unixMs)) {
          dasha = {
            maha: maha.lord,
            antar: antar.lord,
            pratyantar: p.lord,
            mahaPeriod: { startUtc: maha.startUtc, endUtc: maha.endUtc },
            antarPeriod: { startUtc: antar.startUtc, endUtc: antar.endUtc },
            pratyantarPeriod: period,
          };
        }
      }
    }
  }

  const luckPillars = envelope.bazi.luck?.pillars ?? [];
  const currentLuck = luckPillars.find((p) => contains(p, asOf.unixMs));
  for (const p of luckPillars)
    if (within(p.startUtc)) changes.push({ kind: 'luck', stem: p.stem, branch: p.branch, atUtc: p.startUtc });

  const calendarYear = new Date(asOf.unixMs).getUTCFullYear();
  const annualYear = asOf.unixMs >= lichunUnixMs(calendarYear) ? calendarYear : calendarYear - 1;
  const annual = {
    year: annualYear,
    ...annualPillar(annualYear),
    startUtc: isoFromUnixMs(lichunUnixMs(annualYear)),
    endUtc: isoFromUnixMs(lichunUnixMs(annualYear + 1)),
  };
  if (within(annual.endUtc))
    changes.push({ kind: 'annual', year: annualYear + 1, ...annualPillar(annualYear + 1), atUtc: annual.endUtc });

  const lagnaSign = envelope.jyotish.lagna ? SIGNS.indexOf(envelope.jyotish.lagna.sign) : null;
  const moonSign = envelope.jyotish.grahas.find((g) => g.graha === 'moon')?.sign ?? null;
  const siderealAt = (body: 'jupiter' | 'saturn', jd: number): { lon: number; speed: number } =>
    grahaLongitude(core, jd, body, envelope.conventions.jyotish);
  const signAt =
    (body: 'jupiter' | 'saturn') =>
    (jd: number): string =>
      SIGNS[signIndex(siderealAt(body, jd).lon)];
  const ingresses: Ingress[] = (['jupiter', 'saturn'] as const).flatMap((body) =>
    findValueChanges(signAt(body), asOf.jdUt, endJd, 1).map(({ jd, value }) => {
      const sign = SIGNS.indexOf(value as Sign);
      return {
        body,
        sign: value as Sign,
        atUtc: iso(jd),
        retrograde: siderealAt(body, jd).speed < 0,
        houseFromLagna: lagnaSign === null ? null : wholeSignHouse(sign, lagnaSign),
        houseFromMoon: moonSign === null ? null : wholeSignHouse(sign, SIGNS.indexOf(moonSign)),
      };
    }),
  );

  // A birth-time range moves the Sun, the Moon and the ascendant too far to date a contact; only the returns hold.
  const lagnaLord = envelope.jyotish.houseLords?.find((h) => h.house === 1)?.lord ?? null;
  const natalTargets = (body: 'jupiter' | 'saturn'): { point: Contact['point']; lon: number }[] => {
    const at = (graha: Graha): { point: Graha; lon: number } => ({
      point: graha,
      lon: grahaLongitude(core, birth.jdUt, graha, envelope.conventions.jyotish).lon,
    });
    const lagna = envelope.jyotish.lagna;
    if (input.kind !== 'known') return [at(body)];
    const grahas = new Set<Graha>(['sun', 'moon', ...(lagna && lagnaLord ? [lagnaLord] : []), body]);
    return [...(lagna ? [{ point: 'lagna' as const, lon: lagna.lon }] : []), ...[...grahas].map(at)];
  };
  const contacts: Contact[] = (['jupiter', 'saturn'] as const)
    .flatMap((body) =>
      natalTargets(body).map(({ point, lon }): Contact => {
        const hits = findAngleCrossings((jd) => angularDifference(siderealAt(body, jd).lon, lon), asOf.jdUt, endJd, 2);
        return { body, point, hitsUtc: hits.map(iso).filter(within) };
      }),
    )
    .filter((c) => c.hitsUtc.length > 0)
    .sort((a, b) => a.hitsUtc[0].localeCompare(b.hitsUtc[0]));

  const lifeEnd = birth.jdUt + LIFETIME_YEARS * YEAR_DAYS;
  const tropical = (body: 'saturn' | 'uranus', jd: number): number => core.position(jd, body, TROPICAL).lon;
  const natalSaturn = tropical('saturn', birth.jdUt);
  const natalUranus = tropical('uranus', birth.jdUt);
  const saturnHits = findAngleCrossings(
    (jd) => angularDifference(tropical('saturn', jd), natalSaturn),
    birth.jdUt + YEAR_DAYS,
    lifeEnd,
    5,
  );
  const returns = new Map<number, string[]>();
  for (const jd of saturnHits) {
    const n = Math.round((jd - birth.jdUt) / YEAR_DAYS / SATURN_PERIOD_YEARS);
    returns.set(n, [...(returns.get(n) ?? []), birthIso(jd)]);
  }
  const oppositionHits = findAngleCrossings(
    (jd) => angularDifference(tropical('uranus', jd), natalUranus + 180),
    birth.jdUt,
    lifeEnd,
    10,
  );
  const turningPoints: TurningPoint[] = [
    ...(envelope.jyotish.dashas ?? [])
      .filter((m) => Date.parse(m.startUtc) > birth.unixMs)
      .map((m): TurningPoint => ({ kind: 'maha', lord: m.lord, atUtc: m.startUtc })),
    ...luckPillars.map((p): TurningPoint => ({ kind: 'luck', stem: p.stem, branch: p.branch, atUtc: p.startUtc })),
    ...[...returns].map(([n, hitsUtc]): TurningPoint => ({ kind: 'saturn-return', n, hitsUtc })),
    ...(oppositionHits.length > 0
      ? [{ kind: 'uranus-opposition', hitsUtc: oppositionHits.map(birthIso) } as TurningPoint]
      : []),
  ];

  return {
    kind: 'timing',
    asOfUtc,
    horizonYears,
    ageYears: ageYears(birth.unixMs, asOf.unixMs),
    current: {
      dasha,
      luck: currentLuck
        ? {
            stem: currentLuck.stem,
            branch: currentLuck.branch,
            startUtc: currentLuck.startUtc,
            endUtc: currentLuck.endUtc,
          }
        : null,
      annual,
    },
    transits: { jupiter: signAt('jupiter')(asOf.jdUt) as Sign, saturn: signAt('saturn')(asOf.jdUt) as Sign },
    retrograde: {
      jupiter: siderealAt('jupiter', asOf.jdUt).speed < 0,
      saturn: siderealAt('saturn', asOf.jdUt).speed < 0,
    },
    changes: changes.sort((a, b) => a.atUtc.localeCompare(b.atUtc)),
    ingresses: ingresses.sort((a, b) => a.atUtc.localeCompare(b.atUtc)),
    contacts,
    turningPoints,
  };
}
