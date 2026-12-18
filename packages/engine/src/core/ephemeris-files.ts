import { EngineError, messageOf } from './errors.ts';

export type EphemerisFileName = 'sepl_18.se1' | 'semo_18.se1';
export type EphemerisFileSpec = { file: EphemerisFileName; bytes: number; sha256: string };
export type LoadedEphemerisFile = EphemerisFileSpec & { header: string; data: Uint8Array };
export type FileFetcher = (url: URL) => Promise<Uint8Array<ArrayBuffer>>;

export const EPHEMERIS_FILES: readonly EphemerisFileSpec[] = [
  { file: 'sepl_18.se1', bytes: 864_591, sha256: '9f057b316b1890a7f9340d0bf92db96edbab4939dbcc54762b62f6a70a059eb0' },
  { file: 'semo_18.se1', bytes: 1_304_771, sha256: '1ca07bd67c24374d77226180c20a4f9996cba013697894810518e7eb582ca4f7' },
];

const EPHEMERIS_URLS: Record<EphemerisFileName, URL> = {
  'sepl_18.se1': new URL('../../ephe/sepl_18.se1', import.meta.url),
  'semo_18.se1': new URL('../../ephe/semo_18.se1', import.meta.url),
};

export async function sha256Hex(
  data: Uint8Array<ArrayBuffer>,
  failure: 'wasm-load-failed' | 'ephemeris-load-failed',
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new EngineError(
      failure,
      'crypto.subtle is unavailable, so the engine cannot verify its files: run it in a secure context (HTTPS, or localhost in development)',
    );
  }
  const digest = await subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function readHeader(data: Uint8Array): string {
  const text = new TextDecoder('latin1').decode(data.subarray(0, 512));
  return text.split('\r\n')[2] ?? '';
}

export async function verifyEphemerisFile(
  spec: EphemerisFileSpec,
  data: Uint8Array<ArrayBuffer>,
): Promise<LoadedEphemerisFile> {
  const actual = await sha256Hex(data, 'ephemeris-load-failed');
  if (data.byteLength !== spec.bytes || actual !== spec.sha256) {
    throw new EngineError(
      'ephemeris-load-failed',
      `${spec.file}: expected ${spec.bytes} bytes with SHA-256 ${spec.sha256}, got ${data.byteLength} bytes with ${actual}`,
    );
  }
  return { ...spec, header: readHeader(data), data };
}

export async function defaultFetcher(url: URL): Promise<Uint8Array<ArrayBuffer>> {
  if (url.protocol === 'file:') {
    const { readFile } = await import(/* @vite-ignore */ 'node:fs/promises');
    try {
      return new Uint8Array(await readFile(url));
    } catch (error) {
      throw new EngineError('ephemeris-load-failed', `${url.href}: ${messageOf(error)}`);
    }
  }
  let response: Response;
  try {
    response = await fetch(url);
  } catch (error) {
    throw new EngineError('ephemeris-load-failed', `${url.href}: ${messageOf(error)}`);
  }
  if (!response.ok) throw new EngineError('ephemeris-load-failed', `${url.href}: HTTP ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

export async function loadEphemerisFiles(fetchFile: FileFetcher = defaultFetcher): Promise<LoadedEphemerisFile[]> {
  return Promise.all(
    EPHEMERIS_FILES.map(async (spec) => verifyEphemerisFile(spec, await fetchFile(EPHEMERIS_URLS[spec.file]))),
  );
}
