import { EngineError } from '../../src/core/errors.ts';

export function errorCodeOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof EngineError) return error.code;
    throw error;
  }
  return undefined;
}

export function errorFieldOf(run: () => unknown): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof EngineError) return (error.detail as { field?: string } | undefined)?.field;
    throw error;
  }
  return undefined;
}
