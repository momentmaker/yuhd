import { describe, expect, it } from 'vitest';
import { ownKeyChoice } from './choice.ts';

describe('ownKeyChoice', () => {
  it('reads back the provider and model last chosen', () => {
    expect(ownKeyChoice({ preset: 'anthropic', model: 'claude-opus-5-5' })).toEqual({
      preset: 'anthropic',
      model: 'claude-opus-5-5',
    });
  });

  it('reads as none a provider the presets no longer have, a missing model, or anything else', () => {
    expect([
      ownKeyChoice({ preset: 'elsewhere', model: 'm' }),
      ownKeyChoice({ preset: 'anthropic', model: '' }),
      ownKeyChoice({ preset: 'anthropic' }),
      ownKeyChoice('anthropic'),
      ownKeyChoice(undefined),
    ]).toEqual([null, null, null, null, null]);
  });
});
