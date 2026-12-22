import type { ChartEnvelope } from '@yuhd/engine';
import { ENGINE_VERSION } from '@yuhd/engine/version';
import { EngineError } from '@yuhd/engine/worker';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { changeConventions, openChart, positionsAt, skyPositions, timingNow } from './chart-session.ts';
import { EXACT, EXACT_ID, fakeEngine, NOW, profileOf, storeWith, TIMING, WINDOW } from './testing.ts';

const OLDER: ChartEnvelope = { ...EXACT, engine: { ...EXACT.engine, version: '0.0.9' } };
const VERSION = EXACT.engine.version;
const SYDNEY = { ...EXACT.input, lat: -33.87, lon: 151.21 };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('openChart', () => {
  it('opens a chart this engine saved without computing anything', async () => {
    const engine = fakeEngine();
    const profile = profileOf(EXACT);
    const opened = await openChart(profile, { engine, store: await storeWith([profile]), engineVersion: VERSION });
    expect(opened?.profile.envelope).toBe(EXACT);
    expect(opened?.recomputedWith).toBeNull();
    expect(engine.calls.chart).toEqual([]);
  });

  it('computes a chart the home page saved without one, with its sensitivity, and keeps it', async () => {
    const engine = fakeEngine();
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    const opened = await openChart(profile, { engine, store, engineVersion: VERSION });
    expect(engine.calls.chart).toEqual([{}]);
    expect(engine.calls.sensitivity).toBe(1);
    expect(opened?.recomputedWith).toBeNull();
    expect(opened?.saved).toBe(true);
    expect((await store.get(EXACT_ID))?.envelope?.sensitivity).toEqual(EXACT.sensitivity);
  });

  it('recomputes a chart an older engine made, says which engine, and leaves the birth details alone', async () => {
    const engine = fakeEngine();
    const profile = profileOf(OLDER);
    const store = await storeWith([profile]);
    const opened = await openChart(profile, { engine, store, engineVersion: VERSION });
    expect(opened?.recomputedWith).toBe(VERSION);
    const kept = await store.get(EXACT_ID);
    expect(kept?.envelope?.engine.version).toBe(VERSION);
    expect(kept?.details).toEqual(profile.details);
  });

  it('asks for no sensitivity when the birth time is a window', async () => {
    const engine = fakeEngine();
    const profile = profileOf(WINDOW, { envelope: null });
    await openChart(profile, { engine, store: await storeWith([profile]), engineVersion: VERSION });
    expect(engine.calls.sensitivity).toBe(0);
  });

  it('lets an engine failure through and keeps nothing', async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'), 2);
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    await expect(openChart(profile, { engine, store, engineVersion: VERSION })).rejects.toMatchObject({
      code: 'wasm-load-failed',
    });
    expect((await store.get(EXACT_ID))?.envelope).toBeNull();
  });

  it('lets the first failure through when the next job fails on the stopped engine, and keeps nothing', async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'));
    engine.failNext(new EngineError('internal', 'the engine was terminated'));
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    await expect(openChart(profile, { engine, store, engineVersion: VERSION })).rejects.toMatchObject({
      code: 'wasm-load-failed',
    });
    expect((await store.get(EXACT_ID))?.envelope).toBeNull();
  });

  it('still returns the chart when the browser refuses to keep it, and says it was not kept', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile], { refuseWrites: true });
    const opened = await openChart(profile, { engine: fakeEngine(), store, engineVersion: VERSION });
    expect(opened?.profile.envelope.engine.version).toBe(VERSION);
    expect(opened?.saved).toBe(false);
    expect(warn).toHaveBeenCalled();
  });

  it('keeps a name another tab gave the profile while its chart was computed', async () => {
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    const opening = openChart(profile, { engine: fakeEngine(), store, engineVersion: VERSION });
    await store.put({ ...profile, label: 'Renamed in another tab' });
    const opened = await opening;
    const kept = await store.get(EXACT_ID);
    expect(kept?.label).toBe('Renamed in another tab');
    expect(kept?.envelope?.engine.version).toBe(VERSION);
    expect(kept?.updatedAt).toBe(profile.updatedAt);
    expect(opened?.profile.label).toBe('Renamed in another tab');
  });

  it('keeps the chart another tab saved with new conventions while this one was computed', async () => {
    const profile = profileOf(OLDER);
    const store = await storeWith([profile]);
    const opening = openChart(profile, { engine: fakeEngine(), store, engineVersion: VERSION });
    const mean: ChartEnvelope = { ...EXACT, conventions: { ...EXACT.conventions, humanDesign: { node: 'mean' } } };
    await store.put({ ...profile, conventions: { humanDesign: { node: 'mean' } }, envelope: mean });
    const opened = await opening;
    expect((await store.get(EXACT_ID))?.envelope?.conventions.humanDesign.node).toBe('mean');
    expect(opened?.profile.envelope.conventions.humanDesign.node).toBe('mean');
  });

  it('keeps nothing when another tab edits the birth details while the chart is worked out', async () => {
    // #given a profile another tab moves to Sydney while this one works out its Tokyo chart
    const profile = profileOf(EXACT, { envelope: null });
    const store = await storeWith([profile]);
    const opening = openChart(profile, { engine: fakeEngine(), store, engineVersion: VERSION });
    await store.put({ ...profile, input: SYDNEY, updatedAt: '2026-12-19T00:00:00.000Z' });
    // #when the Tokyo chart comes back
    const opened = await opening;
    // #then nothing is written, and the save is reported as not kept
    const kept = await store.get(EXACT_ID);
    expect({ saved: opened?.saved, lat: kept?.input.lat, envelope: kept?.envelope }).toEqual({
      saved: false,
      lat: SYDNEY.lat,
      envelope: null,
    });
  });

  it('works out again a chart kept for other birth details than the profile holds, and keeps it', async () => {
    // #given the Tokyo chart an edit race once kept on a profile moved to Sydney
    const engine = fakeEngine();
    const profile = profileOf(EXACT, { input: SYDNEY });
    const store = await storeWith([profile]);
    // #when the chart opens
    const opened = await openChart(profile, { engine, store, engineVersion: VERSION });
    // #then Sydney's chart is worked out and kept
    expect({
      computed: engine.calls.chart.length,
      saved: opened?.saved,
      lat: (await store.get(EXACT_ID))?.envelope?.input.lat,
    }).toEqual({ computed: 1, saved: true, lat: SYDNEY.lat });
  });

  it('does not write back a profile another tab deleted while its chart was computed', async () => {
    const profile = profileOf(OLDER);
    const store = await storeWith([profile]);
    const opening = openChart(profile, { engine: fakeEngine(), store, engineVersion: VERSION });
    await store.remove(EXACT_ID);
    const opened = await opening;
    expect(await store.get(EXACT_ID)).toBeUndefined();
    expect(opened?.profile.envelope.engine.version).toBe(VERSION);
    expect(opened?.saved).toBe(false);
  });
});

describe('changeConventions', () => {
  it('recomputes with the new conventions and keeps them with the chart', async () => {
    const engine = fakeEngine();
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile]);
    const changed = await changeConventions(
      profile,
      { jyotish: { dashaYearDays: 365.25 } },
      { engine, store, now: () => NOW },
    );
    expect(engine.calls.chart).toEqual([{ jyotish: { dashaYearDays: 365.25 } }]);
    const kept = await store.get(EXACT_ID);
    expect(kept?.conventions).toEqual({ jyotish: { dashaYearDays: 365.25 } });
    expect(kept?.envelope?.conventions.jyotish.dashaYearDays).toBe(365.25);
    expect(kept?.updatedAt).toBe(NOW.toISOString());
    expect(changed?.saved).toBe(true);
  });

  it('drops an answer a newer change replaced, so only the last choice is kept', async () => {
    const engine = fakeEngine();
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile]);
    const deps = { engine, store, now: () => NOW };
    const [first, second] = await Promise.all([
      changeConventions(profile, { jyotish: { node: 'true' } }, deps),
      changeConventions(profile, { bazi: { dayRollover: '00:00' } }, deps),
    ]);
    expect(first).toBeNull();
    expect(second?.profile.conventions).toEqual({ bazi: { dayRollover: '00:00' } });
    expect((await store.get(EXACT_ID))?.conventions).toEqual({ bazi: { dayRollover: '00:00' } });
  });

  it('tells other tabs once the change is kept', async () => {
    const post = vi.spyOn(BroadcastChannel.prototype, 'postMessage');
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile]);
    await changeConventions(
      profile,
      { humanDesign: { node: 'mean' } },
      { engine: fakeEngine(), store, now: () => NOW },
    );
    expect(post).toHaveBeenCalledWith({ type: 'profiles-changed' });
  });

  it('warns and tells no other tab when the browser refuses the change', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const post = vi.spyOn(BroadcastChannel.prototype, 'postMessage');
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile], { refuseWrites: true });
    const changed = await changeConventions(
      profile,
      { humanDesign: { node: 'mean' } },
      { engine: fakeEngine(), store, now: () => NOW },
    );
    expect(changed?.saved).toBe(false);
    expect(warn).toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it('does not write back a profile another tab deleted while the change was computed, and tells no one', async () => {
    const post = vi.spyOn(BroadcastChannel.prototype, 'postMessage');
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile]);
    const changing = changeConventions(
      profile,
      { humanDesign: { node: 'mean' } },
      { engine: fakeEngine(), store, now: () => NOW },
    );
    await store.remove(EXACT_ID);
    const changed = await changing;
    expect(await store.get(EXACT_ID)).toBeUndefined();
    expect(changed?.profile.envelope.conventions.humanDesign.node).toBe('mean');
    expect(changed?.saved).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });

  it('keeps nothing when another tab edits the birth details while the change is worked out', async () => {
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile]);
    const changing = changeConventions(
      profile,
      { humanDesign: { node: 'mean' } },
      { engine: fakeEngine(), store, now: () => NOW },
    );
    await store.put({ ...profile, input: SYDNEY, envelope: null, updatedAt: '2026-12-19T00:00:00.000Z' });
    const changed = await changing;
    const kept = await store.get(EXACT_ID);
    expect({ saved: changed?.saved, conventions: kept?.conventions, envelope: kept?.envelope }).toEqual({
      saved: false,
      conventions: {},
      envelope: null,
    });
  });

  it('keeps a name another tab gave the profile while the change was computed', async () => {
    const profile = { ...profileOf(EXACT), envelope: EXACT };
    const store = await storeWith([profile]);
    const changing = changeConventions(
      profile,
      { humanDesign: { node: 'mean' } },
      { engine: fakeEngine(), store, now: () => NOW },
    );
    await store.put({ ...profile, label: 'Renamed in another tab' });
    const changed = await changing;
    const kept = await store.get(EXACT_ID);
    expect(kept?.label).toBe('Renamed in another tab');
    expect(kept?.conventions).toEqual({ humanDesign: { node: 'mean' } });
    expect(changed?.profile.label).toBe('Renamed in another tab');
  });
});

describe('now and the sky', () => {
  it('works out the timing as of this moment', async () => {
    const engine = fakeEngine();
    const report = await timingNow(engine, EXACT, NOW);
    expect(engine.calls.timing).toEqual([NOW.toISOString()]);
    expect(report?.asOfUtc).toBe(TIMING.asOfUtc);
  });

  it('asks for the sky at the birth instant with the node Human Design uses', async () => {
    const engine = fakeEngine();
    const sky = await skyPositions(engine, EXACT);
    expect(engine.calls.positions[0]?.at(-1)).toBe('true-node');
    expect(sky?.moon?.lon).toBeCloseTo(81.64, 1);
    const mean = await skyPositions(engine, {
      ...EXACT,
      conventions: { ...EXACT.conventions, humanDesign: { node: 'mean' } },
    });
    expect(engine.calls.positions[1]?.at(-1)).toBe('mean-node');
    expect(mean?.['north-node']).toBeDefined();
  });

  it('asks for the sky at any other moment, as a reading\'s "Then and now" does', async () => {
    const engine = fakeEngine();
    const sky = await positionsAt(engine, EXACT, '2026-12-18T00:00:00Z');
    expect(sky?.jupiter?.lon).toBeCloseTo(146.98, 1);
  });

  it('runs against fixtures from this engine version (after an engine bump, rerun scripts/chart-fixtures.ts and scripts/position-fixtures.ts)', () => {
    expect(VERSION).toBe(ENGINE_VERSION);
  });
});
