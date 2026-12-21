import { type ChartEnvelope, enumerateIds } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { chartFacts } from './facts.ts';
import exactJson from './fixtures/exact.json';
import windowJson from './fixtures/window.json';
import { DIGNITY_NAMES, HD_TYPE_NAMES, nakshatraName, nameIn } from './names.ts';

const exact = exactJson as unknown as ChartEnvelope;
const window = windowJson as unknown as ChartEnvelope;

const allFacts = (envelope: ChartEnvelope) => chartFacts(envelope).flatMap((group) => group.facts);
const byKey = (envelope: ChartEnvelope) => new Map(allFacts(envelope).map((fact) => [fact.key, fact] as const));
const GRAHAS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];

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

  it.each([
    ['exact', exact],
    ['window', window],
  ])('gives every %s fact that has a value at least one citation ID', (_name, envelope) => {
    expect(
      allFacts(envelope)
        .filter((fact) => fact.value !== null && fact.ids.length === 0)
        .map((f) => f.key),
    ).toEqual([]);
  });

  it('never shows a value the birth-time window did not keep', () => {
    const facts = byKey(window);
    const shown = (key: string): string => {
      const fact = facts.get(key);
      if (!fact) throw new Error(`no fact ${key}`);
      return `${fact.value ?? ''} · ${fact.detail ?? ''}`;
    };
    const dropped = Object.entries(window.windowVariation ?? {}).filter(([, v]) => v.kept === null);
    expect(dropped.length).toBeGreaterThan(10);
    for (const [key, variation] of dropped) {
      const values = variation.values.map((v) => v.value);
      const hd = /^hd\.(personality|design)\.([a-z-]+)\.(gate|line)$/.exec(key);
      const jy = /^jy\.([a-z]+)\.(sign|nakshatra|pada|d9|d10|dignity|retrograde)$/.exec(key);
      if (hd) {
        const value = facts.get(`hd.${hd[1]}.${hd[2]}`)?.value;
        if (hd[3] === 'gate') expect(value, key).toBeNull();
        else expect(value ?? '', key).not.toMatch(/\.\d$/);
      } else if (jy) {
        const graha = jy[1];
        const part = jy[2];
        if (part === 'd9' || part === 'd10') expect(facts.get(`jy.${part}.${graha}`)?.value, key).toBeNull();
        else if (part === 'sign') expect(facts.get(`jy.${graha}`)?.value, key).toBeNull();
        else if (part === 'nakshatra')
          for (const n of values) expect(shown(`jy.${graha}`), key).not.toContain(nakshatraName(n));
        else if (part === 'pada') expect(shown(`jy.${graha}`), key).not.toMatch(/pada \d/);
        else if (part === 'dignity')
          for (const d of values) expect(shown(`jy.${graha}`), key).not.toContain(nameIn(DIGNITY_NAMES, d));
        else expect(shown(`jy.${graha}`), key).not.toContain('retrograde');
      } else {
        expect(facts.get(key)?.value, key).toBeNull();
      }
    }
  });

  it('notes a varying pada, dignity or motion when the sign and nakshatra hold', () => {
    const varied: ChartEnvelope = {
      ...window,
      jyotish: {
        ...window.jyotish,
        grahas: window.jyotish.grahas.map((g) =>
          g.graha === 'sun' ? { ...g, pada: null, dignity: null, retrograde: null } : g,
        ),
      },
      windowVariation: {
        ...window.windowVariation,
        'jy.sun.pada': {
          kept: null,
          share: null,
          values: [
            { value: '1', share: 0.6, ranges: [] },
            { value: '2', share: 0.4, ranges: [] },
          ],
        },
        'jy.sun.dignity': {
          kept: null,
          share: null,
          values: [
            { value: 'friend', share: 0.7, ranges: [] },
            { value: 'neutral', share: 0.3, ranges: [] },
          ],
        },
        'jy.sun.retrograde': {
          kept: null,
          share: null,
          values: [
            { value: 'false', share: 0.9, ranges: [] },
            { value: 'true', share: 0.1, ranges: [] },
          ],
        },
      },
    };
    const sun = byKey(varied).get('jy.sun');
    expect(sun?.value).toBe('Sagittarius 14°');
    expect(sun?.detail).toBe('Purva Ashadha · house needs an exact birth time');
    expect(sun?.variation).toBe(
      "Its pada depends on your birth time: 1 (60%) or 2 (40%). Its dignity depends on your birth time: in a friend's sign (70%) or in a neutral sign (30%). Whether it is retrograde depends on your birth time: direct (90%) or retrograde (10%).",
    );
  });

  it('says the houses need an exact time on a window chart, and names them on an exact one', () => {
    const facts = byKey(window);
    for (const graha of GRAHAS)
      expect(facts.get(`jy.${graha}`)?.detail, graha).toMatch(/house needs an exact birth time$/);
    expect(byKey(exact).get('jy.sun')?.detail).toBe("Purva Ashadha pada 1 · house 4 · in a friend's sign");
  });

  it('names the incarnation cross with its angle', () => {
    expect(byKey(exact).get('hd.cross')?.value).toBe('Left Angle Cross of Demands');
  });

  it('names a varying cross by its angle and gates, never by the raw engine value', () => {
    const varied: ChartEnvelope = {
      ...window,
      humanDesign: { ...window.humanDesign, cross: null },
      windowVariation: {
        ...window.windowVariation,
        'hd.cross': {
          kept: null,
          share: null,
          values: [
            { value: 'lax:58-52-48-21', share: 0.6, ranges: [] },
            { value: 'jx:58-52-48-21', share: 0.4, ranges: [] },
          ],
        },
      },
    };
    expect(byKey(varied).get('hd.cross')?.variation).toBe(
      'Depends on your birth time: Left Angle Cross through gates 58, 52, 48, 21 (60%) or Juxtaposition Cross through gates 58, 52, 48, 21 (40%).',
    );
  });

  it('quotes a window luck pillar by one year when both ends agree, and by a range when they do not', () => {
    expect(byKey(window).get('bz.luck.0')?.label).toBe('Luck pillar from 1998');
    const luck = window.bazi.luck;
    if (!luck) throw new Error('the window fixture has luck pillars');
    const spread: ChartEnvelope = {
      ...window,
      bazi: {
        ...window.bazi,
        luck: {
          ...luck,
          pillars: luck.pillars.map((p, i) =>
            i === 0
              ? { ...p, startRange: { earliestUtc: '1997-11-02T00:00:00Z', latestUtc: '1998-03-01T00:00:00Z' } }
              : p,
          ),
        },
      },
    };
    expect(byKey(spread).get('bz.luck.0')?.label).toBe('Luck pillar from 1997–1998');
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
