import { defaultFetcher, type FileFetcher, loadEphemerisFiles } from './ephemeris-files.ts';
import { EngineError } from './errors.ts';
import { createOwnBackend } from './own-backend.ts';
import { createPositionCore } from './position-core.ts';
import { BODY_ID, J2000_JD, SEFLG_SPEED, SEFLG_SWIEPH } from './swiss-constants.ts';
import type { Runtime, SwissBackend } from './types.ts';

export type RuntimeOptions = {
  fetchFile?: FileFetcher;
  backend?: (fetchFile: FileFetcher) => Promise<SwissBackend>;
};

export async function loadRuntime(options: RuntimeOptions = {}): Promise<Runtime> {
  const fetchFile = options.fetchFile ?? defaultFetcher;
  const createBackend = options.backend ?? createOwnBackend;
  const [backend, files] = await Promise.all([createBackend(fetchFile), loadEphemerisFiles(fetchFile)]);

  const version = backend.version();
  if (version !== backend.expectedSwissVersion) {
    throw new EngineError(
      'wasm-load-failed',
      `expected Swiss Ephemeris ${backend.expectedSwissVersion}, module reports ${version}`,
    );
  }
  const core = createPositionCore(backend, files);
  const canary = backend.calcUt(J2000_JD, BODY_ID.sun, SEFLG_SWIEPH | SEFLG_SPEED);
  if (canary.retflag < 0 || (canary.retflag & SEFLG_SWIEPH) === 0) {
    throw new EngineError(
      'ephemeris-load-failed',
      `canary position did not use the DE441 files (retflag ${canary.retflag}): ${canary.error}`,
    );
  }
  return {
    core,
    swiss: {
      version,
      wasmSha256: backend.wasmSha256,
      ephemeris: files.map(({ file, header, sha256 }) => ({ file, header, sha256 })),
    },
  };
}
