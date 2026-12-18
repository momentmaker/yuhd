import { type ChartEnvelope, enumerateIds } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { chartFacts } from './facts.ts';
import exactJson from './fixtures/exact.json';
import windowJson from './fixtures/window.json';
import { HD_TYPE_NAMES } from './names.ts';

const exact = exactJson as unknown as ChartEnvelope;
const window = windowJson as unknown as ChartEnvelope;

describe('chartFacts', () => {
  it.each([
    ['exact', exact],
    ['window', window],
  ])('cites only IDs the engine enumerates for the %s chart', (_name, envelope) => {
    const allowed = new Set(enumerateIds(envelope));
    const ids = chartFacts(envelope).flatMap((group) => group.facts.flatMap((fact) => fact.ids));
    expect(ids.filter((id) => !allowed.has(id))).toEqual([]);
    expect(ids.length).toBeGreaterThan(60);
  });

  it('gives every fact a unique key', () => {
    const keys = chartFacts(exact).flatMap((group) => group.facts.map((fact) => fact.key));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('names the Human Design type and its strategy, with its sensitivity', () => {
    const type = chartFacts(exact)[0]?.facts.find((fact) => fact.key === 'hd.type');
    const raw = exact.humanDesign.type;
    expect(raw).not.toBeNull();
    expect(type).toMatchObject({ value: raw && HD_TYPE_NAMES[raw], ids: [`hd:type:${raw}`] });
    expect(type?.detail).toMatch(/^Strategy: /);
    expect(type?.holds).toMatch(/^Holds /);
  });

  it('never guesses on a window chart: missing values carry a variation or need a time', () => {
    const facts = chartFacts(window).flatMap((group) => group.facts);
    const missing = facts.filter((fact) => fact.value === null);
    expect(missing.length).toBeGreaterThan(0);
    for (const fact of missing)
      expect(fact.variation, fact.key).toMatch(/^(Depends on your birth time: |Needs an exact birth time\.|Not shown)/);
    expect(facts.find((fact) => fact.key === 'jy.ascendant')?.variation).toBe('Needs an exact birth time.');
    expect(facts.find((fact) => fact.key === 'bz.hour')?.variation).toBe('Needs an exact birth time.');
    expect(facts.every((fact) => fact.holds === null)).toBe(true);
  });

  it('shows varying window facts with their shares', () => {
    const facts = chartFacts(window).flatMap((group) => group.facts);
    const varying = facts.filter((fact) => fact.variation?.startsWith('Depends'));
    for (const fact of varying) expect(fact.variation).toMatch(/\(\d+%\)/);
  });

  it('lists the four pillars with Han characters', () => {
    const bazi = chartFacts(exact).find((group) => group.system === 'bazi');
    const pillars = bazi?.facts.filter((fact) => fact.kind === 'bz-pillar') ?? [];
    expect(pillars.map((fact) => fact.label)).toEqual(['Year pillar', 'Month pillar', 'Day pillar', 'Hour pillar']);
    for (const fact of pillars) expect(fact.value).toMatch(/^[一-鿿]{2} /);
  });
});
