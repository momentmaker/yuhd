import createSwissModule, { type SwissModule } from '../../wasm/swisseph.mjs';
import { type FileFetcher, sha256Hex } from './ephemeris-files.ts';
import { EngineError, messageOf } from './errors.ts';
import { SE_GREG_CAL } from './swiss-constants.ts';
import type { SwissBackend } from './types.ts';
import { SWISS_WASM_SHA256 } from './wasm-sha256.ts';

const SERR_BYTES = 256;
const WASM_URL = new URL('../../wasm/swisseph.wasm', import.meta.url);
const N = 'number' as const;

function backendFromModule(m: SwissModule, wasmSha256: string): SwissBackend {
  const withMemory = <T>(bytes: number, use: (pointer: number) => T): T => {
    const pointer = m._malloc(bytes);
    if (pointer === 0) throw new EngineError('internal', `Swiss heap allocation of ${bytes} bytes failed`);
    try {
      return use(pointer);
    } finally {
      m._free(pointer);
    }
  };
  const double = (pointer: number, index = 0): number => m.HEAPF64[(pointer >> 3) + index] as number;

  return {
    wasmSha256,
    expectedSwissVersion: '2.10.04',
    version: () =>
      withMemory(SERR_BYTES, (p) => {
        m.ccall('swe_version', N, [N], [p]);
        return m.UTF8ToString(p);
      }),
    writeFile(path, data) {
      const dir = path.slice(0, path.lastIndexOf('/'));
      if (!m.FS.analyzePath(dir).exists) m.FS.mkdir(dir);
      m.FS.writeFile(path, data);
    },
    setEphePath(path) {
      m.ccall('swe_set_ephe_path', null, ['string'], [path]);
    },
    utcToJd(t) {
      return withMemory(16 + SERR_BYTES, (p) => {
        const ret = m.ccall(
          'swe_utc_to_jd',
          N,
          [N, N, N, N, N, N, N, N, N],
          [t.year, t.month, t.day, t.hour, t.minute, t.second, SE_GREG_CAL, p, p + 16],
        ) as number;
        if (ret < 0) {
          throw new EngineError('invalid-input', `time.utc: Swiss rejected the date: ${m.UTF8ToString(p + 16)}`, {
            field: 'time.utc',
          });
        }
        return { jdTt: double(p, 0), jdUt: double(p, 1) };
      });
    },
    deltaTDays: (jdUt, flags) =>
      withMemory(SERR_BYTES, (serr) => m.ccall('swe_deltat_ex', N, [N, N, N], [jdUt, flags, serr]) as number),
    calcUt(jdUt, body, flags) {
      return withMemory(48 + SERR_BYTES, (p) => {
        const retflag = m.ccall('swe_calc_ut', N, [N, N, N, N, N], [jdUt, body, flags, p, p + 48]) as number;
        return { xx: Array.from({ length: 6 }, (_, i) => double(p, i)), retflag, error: m.UTF8ToString(p + 48) };
      });
    },
    setSidMode(mode) {
      m.ccall('swe_set_sid_mode', null, [N, N, N], [mode, 0, 0]);
    },
    ayanamsaExUt(jdUt, flags) {
      return withMemory(8 + SERR_BYTES, (p) => {
        const retflag = m.ccall('swe_get_ayanamsa_ex_ut', N, [N, N, N, N], [jdUt, flags, p, p + 8]) as number;
        return { value: double(p), retflag, error: m.UTF8ToString(p + 8) };
      });
    },
    housesEx(jdUt, flags, lat, lon) {
      return withMemory((13 + 10) * 8, (cusps) => {
        const ascmc = cusps + 13 * 8;
        const retflag = m.ccall(
          'swe_houses_ex',
          N,
          [N, N, N, N, N, N, N],
          [jdUt, flags, lat, lon, 'W'.charCodeAt(0), cusps, ascmc],
        ) as number;
        return { asc: double(ascmc, 0), mc: double(ascmc, 1), retflag };
      });
    },
    solcrossUt(targetLon, jdUt, flags) {
      return withMemory(SERR_BYTES, (serr) => {
        const jd = m.ccall('swe_solcross_ut', N, [N, N, N, N], [targetLon, jdUt, flags, serr]) as number;
        if (!(jd >= jdUt)) {
          throw new EngineError('swiss-error', `swe_solcross_ut failed: ${m.UTF8ToString(serr)}`, { targetLon, jdUt });
        }
        return jd;
      });
    },
    sidtimeHours: (jdUt) => m.ccall('swe_sidtime', N, [N], [jdUt]) as number,
    timeEquDays(jdUt) {
      return withMemory(8 + SERR_BYTES, (p) => {
        const ret = m.ccall('swe_time_equ', N, [N, N, N], [jdUt, p, p + 8]) as number;
        if (ret < 0) throw new EngineError('swiss-error', `swe_time_equ failed: ${m.UTF8ToString(p + 8)}`, { jdUt });
        return double(p);
      });
    },
  };
}

export async function instantiateSwiss(bytes: Uint8Array<ArrayBuffer>, wasmSha256: string): Promise<SwissBackend> {
  let compiled: WebAssembly.Module;
  try {
    compiled = await WebAssembly.compile(bytes);
  } catch (error) {
    throw new EngineError('wasm-load-failed', `swisseph.wasm does not compile: ${messageOf(error)}`);
  }
  let rejectInstantiation: (reason: unknown) => void = () => {};
  const instantiationFailed = new Promise<never>((_resolve, reject) => {
    rejectInstantiation = reject;
  });
  try {
    const module = await Promise.race([
      createSwissModule({
        instantiateWasm(imports, receive) {
          WebAssembly.instantiate(compiled, imports).then(receive).catch(rejectInstantiation);
          return {};
        },
      }),
      instantiationFailed,
    ]);
    return backendFromModule(module, wasmSha256);
  } catch (error) {
    throw new EngineError('wasm-load-failed', `swisseph.wasm failed to instantiate: ${messageOf(error)}`);
  }
}

export async function createOwnBackend(fetchFile: FileFetcher): Promise<SwissBackend> {
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = await fetchFile(WASM_URL);
  } catch (error) {
    throw new EngineError('wasm-load-failed', `${WASM_URL.href}: ${messageOf(error)}`);
  }
  const actual = await sha256Hex(bytes, 'wasm-load-failed');
  if (actual !== SWISS_WASM_SHA256) {
    throw new EngineError(
      'wasm-load-failed',
      `swisseph.wasm has SHA-256 ${actual}, the build expects ${SWISS_WASM_SHA256}`,
    );
  }
  return instantiateSwiss(bytes, actual);
}
