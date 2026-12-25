import { EngineError, type EngineErrorCode, messageOf } from '../core/errors.ts';
import type { Body, Zodiac } from '../core/types.ts';
import type { GeoPoint } from '../earth/earth.ts';
import type { BirthInput, ChartEnvelope, ConventionsOverride } from '../envelope/types.ts';

export type Request =
  | { id: number; type: 'init' }
  | { id: number; type: 'chart'; input: BirthInput; conventions?: ConventionsOverride }
  | { id: number; type: 'sensitivity'; input: BirthInput; conventions?: ConventionsOverride }
  | { id: number; type: 'timing'; envelope: ChartEnvelope; asOfUtc: string; horizonYears?: number }
  | { id: number; type: 'positions'; utc: string; bodies: Body[]; zodiac: Zodiac }
  | { id: number; type: 'earth'; input: BirthInput; places: GeoPoint[]; conventions?: ConventionsOverride };
export type EngineErrorPayload = { code: EngineErrorCode; message: string; detail?: unknown };
export type Response = { id: number; ok: true; result: unknown } | { id: number; ok: false; error: EngineErrorPayload };

export function toErrorPayload(error: unknown): EngineErrorPayload {
  if (error instanceof EngineError) return { code: error.code, message: error.message, detail: error.detail };
  return { code: 'internal', message: messageOf(error) };
}
