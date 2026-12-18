import { type ChartEnvelope, type ConventionsOverride, DEFAULT_CONVENTIONS } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { conventionChoices, conventionsLine, DEFAULTS, withChoice } from './conventions.ts';
import exactJson from './fixtures/exact.json';

const exact = exactJson as unknown as ChartEnvelope;

describe('conventions', () => {
  it('lists every switchable convention with its current value', () => {
    const choices = conventionChoices(exact);
    expect(choices.map((c) => `${c.system}.${c.field}`)).toEqual([
      'jyotish.ayanamsa',
      'jyotish.node',
      'jyotish.dashaYearDays',
      'humanDesign.node',
      'bazi.dayRollover',
      'bazi.luckStart',
    ]);
    expect(choices.every((c) => c.isDefault)).toBe(true);
  });

  it('keeps only fields that differ from the defaults', () => {
    const changed = withChoice({}, 'jyotish', 'node', 'true');
    expect(changed).toEqual({ jyotish: { node: 'true' } });
    expect(withChoice(changed, 'jyotish', 'node', 'mean')).toEqual({});
  });

  it('says the conventions in one line, and when they changed', () => {
    expect(conventionsLine(exact, {})).toBe(
      `Lahiri ayanamsa · Jyotish mean node · sidereal-year dashas · Human Design true node · BaZi day from 23:00 · engine ${exact.engine.version} (${exact.engine.commit.slice(0, 7)})`,
    );
    expect(conventionsLine(exact, { humanDesign: { node: 'mean' } })).toMatch(/· changed from default$/);
  });

  it('does not call an empty override a change', () => {
    expect(conventionsLine(exact, { jyotish: {} })).not.toMatch(/changed from default/);
    expect(conventionsLine(exact, { jyotish: { node: undefined } } as unknown as ConventionsOverride)).not.toMatch(
      /changed from default/,
    );
  });

  it('matches the engine defaults and offers every default as an option', () => {
    expect(DEFAULTS.jyotish).toEqual(DEFAULT_CONVENTIONS.jyotish);
    expect(DEFAULTS.humanDesign).toEqual(DEFAULT_CONVENTIONS.humanDesign);
    expect(DEFAULTS.bazi).toEqual(DEFAULT_CONVENTIONS.bazi);
    for (const choice of conventionChoices(exact)) {
      expect(
        choice.options.map((o) => o.value),
        `${choice.system}.${choice.field}`,
      ).toContain(DEFAULTS[choice.system][choice.field as never]);
    }
  });

  it('fails fast when the envelope lacks a convention', () => {
    const broken = { ...exact, conventions: { ...exact.conventions, bazi: {} } } as unknown as ChartEnvelope;
    expect(() => conventionChoices(broken)).toThrow(/Missing convention bazi\.dayRollover/);
    const noSystem = { ...exact, conventions: {} } as unknown as ChartEnvelope;
    expect(() => conventionChoices(noSystem)).toThrow(/Missing convention/);
  });
});
