import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { chartFacts } from './facts.ts';
import exactJson from './fixtures/exact.json';
import windowJson from './fixtures/window.json';
import { bodyLinks, bodyOfGraha, bodyOfId, SKY_BODIES } from './links.ts';

const exact = exactJson as unknown as ChartEnvelope;
const window = windowJson as unknown as ChartEnvelope;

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

describe('bodyLinks on a birth-time window', () => {
  const links = bodyLinks(window);

  it('only points at facts the window chart has', () => {
    const keys = new Set(chartFacts(window).flatMap((group) => group.facts.map((fact) => fact.key)));
    const pointed = links.flatMap((link) => [
      ...link.factKeys.humanDesign,
      ...link.factKeys.jyotish,
      ...link.factKeys.bazi,
    ]);
    expect(pointed.filter((key) => !keys.has(key))).toEqual([]);
  });

  it('still links the Moon everywhere when its nakshatra depends on the time, and the Sun to the month pillar', () => {
    expect(links.find((link) => link.body === 'moon')?.factKeys.jyotish).toEqual([
      'jy.moon',
      'jy.d9.moon',
      'jy.d10.moon',
    ]);
    expect(links.find((link) => link.body === 'sun')?.factKeys.bazi).toEqual(['bz.month']);
  });
});

describe('the body list', () => {
  it('is the one list the links follow, and maps grahas back to bodies', () => {
    expect(bodyLinks(exact).map((link) => link.body)).toEqual([...SKY_BODIES]);
    expect(bodyOfGraha('rahu')).toBe('north-node');
    expect(bodyOfGraha('ketu')).toBe('south-node');
    expect(bodyOfGraha('venus')).toBe('venus');
  });
});

describe('bodyOfId', () => {
  it("names the body a citation is about: a graha, an activation, a dasha's lord, a transit's or a contact's planet", () => {
    expect(
      [
        'jy:moon:house:9',
        'jy:rahu:house:5',
        'hd:design:saturn:54.4',
        'hd:personality:north-node:47.2',
        'jy:dasha:jupiter:mars',
        'jy:transit:saturn:aries',
        'jy:contact:jupiter:mercury',
        'sky:strong:mercury',
        'sky:near:one:venus',
        'sky:overhead:mars',
      ].map(bodyOfId),
    ).toEqual(['moon', 'north-node', 'saturn', 'north-node', 'mars', 'saturn', 'jupiter', 'mercury', 'venus', 'mars']);
  });

  it('names no body for a fact that is not about one', () => {
    expect(
      [
        'hd:type:manifestor',
        'jy:lagna:sign:virgo',
        'bz:pillar:day:geng-wu',
        'jy:house:10:lord:mercury',
        'sky:saturn-return:1',
        'jy:rising-at:one:aries',
        'bz:direction:east',
      ].map(bodyOfId),
    ).toEqual([null, null, null, null, null, null, null]);
  });
});
