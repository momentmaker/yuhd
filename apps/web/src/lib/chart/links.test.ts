import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { chartFacts } from './facts.ts';
import exactJson from './fixtures/exact.json';
import { bodyLinks } from './links.ts';

const exact = exactJson as unknown as ChartEnvelope;

describe('bodyLinks', () => {
  const links = bodyLinks(exact);
  const sun = links.find((link) => link.body === 'sun');

  it('links the Sun to both HD Suns, the Jyotish Sun and the month pillar its solar term sets', () => {
    expect(sun?.factKeys).toEqual({
      humanDesign: ['hd.personality.sun', 'hd.design.sun'],
      jyotish: ['jy.sun', 'jy.d9.sun', 'jy.d10.sun'],
      bazi: ['bz.month'],
    });
  });

  it('maps the nodes to Rahu and Ketu, and leaves outer planets out of Jyotish', () => {
    expect(links.find((link) => link.body === 'north-node')?.factKeys.jyotish).toEqual([
      'jy.rahu',
      'jy.d9.rahu',
      'jy.d10.rahu',
    ]);
    expect(links.find((link) => link.body === 'uranus')?.factKeys.jyotish).toEqual([]);
  });

  it('only points at facts that exist', () => {
    const keys = new Set(chartFacts(exact).flatMap((group) => group.facts.map((fact) => fact.key)));
    const pointed = links.flatMap((link) => [
      ...link.factKeys.humanDesign,
      ...link.factKeys.jyotish,
      ...link.factKeys.bazi,
    ]);
    expect(pointed.filter((key) => !keys.has(key))).toEqual([]);
  });

  it('draws the Sun, Moon and planets in the birth sky, not the nodes or Earth', () => {
    expect(links.filter((link) => link.inBirthSky).map((link) => link.body)).toEqual([
      'sun',
      'moon',
      'mercury',
      'venus',
      'mars',
      'jupiter',
      'saturn',
      'uranus',
      'neptune',
      'pluto',
    ]);
  });
});
