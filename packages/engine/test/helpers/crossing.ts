import type { Moment } from '../../src/core/time.ts';
import type { PositionCore } from '../../src/core/types.ts';
import { momentFromUtc } from '../../src/envelope/input.ts';

export function momentOf(core: PositionCore, utc: string): Moment {
  return momentFromUtc(core, utc, 'utc');
}
