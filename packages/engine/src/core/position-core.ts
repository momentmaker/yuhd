import { norm360 } from './angles.ts';
import type { LoadedEphemerisFile } from './ephemeris-files.ts';
import { EngineError } from './errors.ts';
import {
  BODY_ID,
  FULL_PRECISION_END_JD,
  FULL_PRECISION_START_JD,
  SEFLG_EQUATORIAL,
  SEFLG_MOSEPH,
  SEFLG_SIDEREAL,
  SEFLG_SPEED,
  SEFLG_SWIEPH,
  SIDEREAL_MODE,
} from './swiss-constants.ts';
import { isoFromJd, momentFromUnixMs } from './time.ts';
import type { PositionCore, SwissBackend, Zodiac } from './types.ts';

export const EPHE_DIR = '/ephe';

const dayOfJd = (jdUt: number): string => isoFromJd(momentFromUnixMs(0), jdUt).slice(0, 10);
export const FULL_PRECISION_WINDOW = `${dayOfJd(FULL_PRECISION_START_JD)} to ${dayOfJd(FULL_PRECISION_END_JD - 1)} UT`;

export function isFullPrecision(jdUt: number): boolean {
  return jdUt >= FULL_PRECISION_START_JD && jdUt < FULL_PRECISION_END_JD;
}

function sourceOf(retflag: number, jdUt: number, call: string, warning: string): 'swiss' | 'moshier' {
  if ((retflag & SEFLG_MOSEPH) === 0) return 'swiss';
  if (isFullPrecision(jdUt)) {
    throw new EngineError(
      'ephemeris-load-failed',
      `${call} fell back to Moshier inside the full-precision window ${FULL_PRECISION_WINDOW}: ${warning}`,
      {
        jdUt,
      },
    );
  }
  return 'moshier';
}

export function createPositionCore(backend: SwissBackend, files: readonly LoadedEphemerisFile[]): PositionCore {
  for (const file of files) backend.writeFile(`${EPHE_DIR}/${file.file}`, file.data);
  backend.setEphePath(EPHE_DIR);

  const siderealFlag = (zodiac: Zodiac): number => {
    if (zodiac.kind === 'tropical') return 0;
    backend.setSidMode(SIDEREAL_MODE[zodiac.ayanamsa]);
    return SEFLG_SIDEREAL;
  };

  return {
    swissVersion: () => backend.version(),
    toJulian: (utc) => backend.utcToJd(utc),
    deltaTSeconds: (jdUt) => backend.deltaTDays(jdUt, SEFLG_SWIEPH) * 86_400,
    position(jdUt, body, zodiac) {
      const flags = SEFLG_SWIEPH | SEFLG_SPEED | siderealFlag(zodiac);
      const { xx, retflag, error } = backend.calcUt(jdUt, BODY_ID[body], flags);
      if (retflag < 0) throw new EngineError('swiss-error', `swe_calc_ut(${body}) failed: ${error}`, { jdUt, body });
      return { lon: xx[0], lat: xx[1], speed: xx[3], source: sourceOf(retflag, jdUt, `swe_calc_ut(${body})`, error) };
    },
    equatorial(jdUt, body) {
      const { xx, retflag, error } = backend.calcUt(jdUt, BODY_ID[body], SEFLG_SWIEPH | SEFLG_SPEED | SEFLG_EQUATORIAL);
      if (retflag < 0) throw new EngineError('swiss-error', `swe_calc_ut(${body}) failed: ${error}`, { jdUt, body });
      sourceOf(retflag, jdUt, `swe_calc_ut(${body})`, error);
      return { ra: xx[0], dec: xx[1] };
    },
    ayanamsa(jdUt, mode) {
      backend.setSidMode(SIDEREAL_MODE[mode]);
      const result = backend.ayanamsaExUt(jdUt, SEFLG_SWIEPH);
      if (result.retflag < 0) {
        throw new EngineError('swiss-error', `swe_get_ayanamsa_ex_ut failed: ${result.error}`, { jdUt });
      }
      sourceOf(result.retflag, jdUt, 'swe_get_ayanamsa_ex_ut', result.error);
      return result.value;
    },
    ascendant(jdUt, lat, lon, zodiac) {
      const result = backend.housesEx(jdUt, siderealFlag(zodiac), lat, lon);
      if (result.retflag < 0) throw new EngineError('swiss-error', 'swe_houses_ex failed', { jdUt, lat, lon });
      return { asc: result.asc, mc: result.mc };
    },
    sunCrossing: (targetLon, jdUtFrom) => backend.solcrossUt(norm360(targetLon), jdUtFrom, SEFLG_SWIEPH),
    siderealTimeHours: (jdUt) => backend.sidtimeHours(jdUt),
    equationOfTimeMinutes: (jdUt) => backend.timeEquDays(jdUt) * 1440,
  };
}
