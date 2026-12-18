import { describe, expect, it } from 'vitest';
import { BRANCHES, STEMS, TEN_GODS } from '../../src/bazi/names.ts';
import { PILLAR_NAMES } from '../../src/bazi/pillars.ts';
import { buildChart } from '../../src/envelope/envelope.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { enumerateIds, extractCitations, isWellFormedId } from '../../src/ids/index.ts';
import * as vocab from '../../src/ids/vocab.ts';
import { GRAHAS, NAKSHATRAS, SIGNS } from '../../src/jyotish/tables.ts';
import { runtimeSpecifiers } from '../helpers/imports.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const gandhi: BirthInput = {
  time: { known: true, utc: '1869-10-02T02:33:26Z' },
  lat: 21.6422,
  lon: 69.6093,
  sex: 'male',
};
const ids = enumerateIds(buildChart(runtime, gandhi));

describe('grammar', () => {
  it.each([
    'hd:type:manifesting-generator',
    'hd:authority:ego-projected',
    'hd:profile:6-2',
    'hd:center:heart:open',
    'hd:channel:20-34',
    'hd:gate:34.2',
    'hd:design:moon:59.4',
    'hd:cross:lax:51-57-61-62',
    'jy:venus:d9:taurus',
    'jy:moon:nakshatra:ashlesha:4',
    'jy:saturn:house:8',
    'jy:house:10:lord:mars',
    'jy:jupiter:dignity:exalted',
    'jy:dasha:venus:saturn',
    'bz:pillar:day:jia-xu',
    'bz:day-master:jia',
    'bz:ten-god:month:shang-guan',
    'bz:favorable:water',
    'bz:clash:year-day',
    'bz:luck:jia-shen',
    'bz:annual:2027:ding-wei',
    'sky:saturn-return:2',
    'jy:transit:saturn:pisces',
  ])('accepts the spec example %s', (id) => {
    expect(isWellFormedId(id)).toBe(true);
  });

  it.each(['HD:gate:34', 'hd', 'xx:gate:34', 'hd:gate:34 2', 'hd::gate'])('rejects %s', (id) => {
    expect(isWellFormedId(id)).toBe(false);
  });

  it('extracts citations, trimming and lowercasing only', () => {
    expect(extractCitations('A gift ⟦ HD:Gate:34.2 ⟧ and ⟦jy:moon⟧.').map((c) => c.id)).toEqual([
      'hd:gate:34.2',
      'jy:moon',
    ]);
  });
});

describe('enumerateIds(envelope)', () => {
  it('produces only well-formed IDs', () => {
    expect(ids.filter((id) => !isWellFormedId(id))).toEqual([]);
  });

  it('covers placements, dashas and BaZi parts from the chart', () => {
    for (const id of [
      'jy:lagna:sign:libra',
      'jy:moon:nakshatra:ashlesha',
      'jy:dasha:mercury',
      'jy:dasha:mercury:saturn',
    ]) {
      expect(ids).toContain(id);
    }
    expect(ids.some((id) => id.startsWith('bz:day-master:'))).toBe(true);
    expect(ids.some((id) => id.startsWith('bz:luck:'))).toBe(true);
    expect(ids.filter((id) => id.startsWith('hd:personality:') || id.startsWith('hd:design:'))).toHaveLength(26);
  });

  it('gives null fields no IDs', () => {
    const noSex = enumerateIds(buildChart(runtime, { ...gandhi, sex: null }));
    expect(noSex.some((id) => id.startsWith('bz:luck:'))).toBe(false);
    const unknown = enumerateIds(
      buildChart(runtime, {
        ...gandhi,
        time: { known: false, windowStartUtc: '1869-10-02T00:00:00Z', windowEndUtc: '1869-10-03T00:00:00Z' },
      }),
    );
    expect(
      unknown.filter((id) => id.startsWith('jy:lagna:') || id.startsWith('bz:pillar:hour:') || id.includes(':house:')),
    ).toEqual([]);
  });
});

describe('src/ids imports no WASM', () => {
  const sources = import.meta.glob('../../src/ids/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<
    string,
    string
  >;

  it('imports and re-exports only from ids/ or with import type', () => {
    const offending = Object.entries(sources).flatMap(([file, text]) =>
      runtimeSpecifiers(text)
        .filter((specifier) => !/^\.\/[a-z-]+\.ts$/.test(specifier))
        .map((specifier) => `${file}: ${specifier}`),
    );
    expect(offending).toEqual([]);
  });

  it('shares its vocabularies with the engine tables', () => {
    expect(SIGNS).toBe(vocab.SIGNS);
    expect(NAKSHATRAS).toBe(vocab.NAKSHATRAS);
    expect(GRAHAS).toBe(vocab.GRAHAS);
    expect(STEMS).toBe(vocab.STEMS);
    expect(BRANCHES).toBe(vocab.BRANCHES);
    expect(TEN_GODS).toBe(vocab.TEN_GODS);
  });

  it('derives the pillar names from the shared list', () => {
    expect(PILLAR_NAMES).toEqual(vocab.PILLARS);
  });
});
