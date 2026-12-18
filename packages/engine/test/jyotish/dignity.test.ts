import { describe, expect, it } from 'vitest';
import { dignityOf, MOOLATRIKONA, NATURAL_ENEMIES, NATURAL_FRIENDS } from '../../src/jyotish/dignity.ts';
import { type PlanetGraha, SIGNS } from '../../src/jyotish/tables.ts';
import tables from '../fixtures/pyjhora-tables.json';

const PLANETS: readonly PlanetGraha[] = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
const codeName = new Map(Object.entries(tables.strengthCodes).map(([name, code]) => [code, name]));

describe('tables against PyJHora 5.0.6', () => {
  it('uses the same moolatrikona ranges', () => {
    for (const p of PLANETS) {
      const { sign, from, to } = MOOLATRIKONA[p];
      expect([sign, from, to]).toEqual(tables.moolatrikona[p]);
    }
  });

  it('uses the same natural friends and enemies', () => {
    for (const p of PLANETS) {
      expect([...NATURAL_FRIENDS[p]].sort()).toEqual([...tables.friends[p]].sort());
      expect([...NATURAL_ENEMIES[p]].sort()).toEqual([...tables.enemies[p]].sort());
    }
  });

  it('differs from the sign table only in three known cells', () => {
    const disagreements: string[] = [];
    for (const p of PLANETS) {
      tables.houseStrengths[p].forEach((code, sign) => {
        const theirs = codeName.get(code);
        const ours = dignityOf(p, sign * 30 + 25);
        if (theirs !== ours) disagreements.push(`${p}:${SIGNS[sign]}:${theirs}->${ours}`);
      });
    }
    expect(disagreements).toEqual([
      'sun:cancer:neutral->friend',
      'mercury:virgo:own->exalted',
      'venus:sagittarius:friend->neutral',
    ]);
  });
});

describe('dignity rules', () => {
  it.each([
    ['sun', 4 * 30 + 10, 'moolatrikona'],
    ['sun', 4 * 30 + 25, 'own'],
    ['mars', 5, 'moolatrikona'],
    ['mars', 15, 'own'],
    ['moon', 30 + 10, 'exalted'],
    ['jupiter', 9 * 30 + 5, 'debilitated'],
    ['jupiter', 5 * 30 + 5, 'enemy'],
    ['sun', 2 * 30 + 5, 'neutral'],
  ] as const)('%s at %s degrees is %s', (graha, lon, dignity) => {
    expect(dignityOf(graha, lon)).toBe(dignity);
  });

  it('gives Rahu and Ketu no dignity in v1', () => {
    expect([dignityOf('rahu', 45), dignityOf('ketu', 225)]).toEqual([null, null]);
  });
});
