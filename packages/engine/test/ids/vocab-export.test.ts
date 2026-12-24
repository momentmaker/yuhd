// packages/engine/src/ids/vocab-export.test.ts
import { describe, expect, it } from 'vitest';
import { GRAHAS, HD_CHANNELS, NAKSHATRAS, SIGNS } from '../../src/ids/index.ts';

describe('the vocabulary @yuhd/engine/ids gives the site', () => {
  it('lists the signs, nakshatras, grahas and the 36 channels', () => {
    expect([SIGNS.length, NAKSHATRAS.length, GRAHAS.length, HD_CHANNELS.length]).toEqual([12, 27, 9, 36]);
  });
});
