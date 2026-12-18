import { loadRuntime } from '../../src/core/runtime.ts';
import type { Runtime } from '../../src/core/types.ts';

let shared: Promise<Runtime> | undefined;

export function sharedRuntime(): Promise<Runtime> {
  shared ??= loadRuntime();
  return shared;
}
