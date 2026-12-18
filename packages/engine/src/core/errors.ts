export type EngineErrorCode =
  'invalid-input' | 'wasm-load-failed' | 'ephemeris-load-failed' | 'swiss-error' | 'internal';

export class EngineError extends Error {
  readonly code: EngineErrorCode;
  readonly detail: unknown;

  constructor(code: EngineErrorCode, message: string, detail?: unknown) {
    super(message);
    this.name = 'EngineError';
    this.code = code;
    this.detail = detail;
  }
}

export function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function invalid(field: string, message: string): EngineError {
  return new EngineError('invalid-input', `${field}: ${message}`, { field });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
