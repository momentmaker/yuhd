import type { BirthInput, ChartEnvelope, ConventionsOverride, TimingReport } from '@yuhd/engine';
import type { EngineHandle } from '../engine/engine-store.ts';
import { announce } from '../storage/device.ts';
import { chartFits, needsRecompute, type Profile, type ProfileStore } from '../storage/profiles.ts';
import { type EclipticPositions, eclipticPositions, skyMoment, skyRequest } from './birth-sky.ts';

export type ChartProfile = Profile & { envelope: ChartEnvelope };
export type Opened = { profile: ChartProfile; recomputedWith: string | null; saved: boolean };

/**
 * The chart and, for an exact time, its sensitivity. Null when a newer request replaced this one, or when the engine
 * was stopped under it (any reset, including the one after a sibling job failed with an error that stops the
 * engine), so null does not promise that a newer answer is coming.
 */
export async function computeEnvelope(
  engine: EngineHandle,
  input: BirthInput,
  conventions: ConventionsOverride,
): Promise<ChartEnvelope | null> {
  const [chart, sensitivity] = await Promise.all([
    engine.run((client) => client.chart(input, conventions)),
    input.time.known ? engine.run((client) => client.sensitivity(input, conventions)) : null,
  ]);
  if (chart.status === 'stale' || sensitivity?.status === 'stale') return null;
  return sensitivity ? { ...chart.value, sensitivity: sensitivity.value } : chart.value;
}

type Kept = { profile: ChartProfile; saved: boolean };

/**
 * Writes onto the profile as the store holds it now, so a rename from another tab stays, and a profile another tab
 * deleted or forgot while the engine worked is never written back. Nor is a chart another tab's edit of the birth
 * details or conventions made stale meanwhile: the profile keeps what that tab wrote. The page keeps the chart either
 * way.
 */
async function keep(
  store: ProfileStore,
  held: ChartProfile,
  onto: (current: Profile) => ChartProfile,
  refused: string,
): Promise<Kept> {
  let next = held;
  try {
    const current = await store.get(held.id);
    if (!current) return { profile: held, saved: false };
    next = onto(current);
    if (!chartFits(next)) return { profile: held, saved: false };
    await store.put(next);
    return { profile: next, saved: true };
  } catch (error) {
    console.warn(`yuhd: ${refused}`, error);
    return { profile: next, saved: false };
  }
}

/** A saved chart from this engine opens as it is; a missing one, or one from an older engine, is computed and kept. */
export async function openChart(
  profile: Profile,
  deps: { engine: EngineHandle; store: ProfileStore; engineVersion: string },
): Promise<Opened | null> {
  if (profile.envelope && !needsRecompute(profile, deps.engineVersion)) {
    return { profile: { ...profile, envelope: profile.envelope }, recomputedWith: null, saved: true };
  }
  const envelope = await computeEnvelope(deps.engine, profile.input, profile.conventions);
  if (!envelope) return null;
  const kept = await keep(
    deps.store,
    { ...profile, envelope },
    // A chart from this engine that another tab kept meanwhile is newer, and may carry conventions changed there.
    (current) => ({
      ...current,
      envelope: current.envelope && !needsRecompute(current, deps.engineVersion) ? current.envelope : envelope,
    }),
    'this browser did not keep the computed chart, so the next open computes it again',
  );
  return { ...kept, recomputedWith: profile.envelope ? envelope.engine.version : null };
}

export async function changeConventions(
  profile: ChartProfile,
  conventions: ConventionsOverride,
  deps: { engine: EngineHandle; store: ProfileStore; now: () => Date },
): Promise<{ profile: ChartProfile; saved: boolean } | null> {
  const envelope = await computeEnvelope(deps.engine, profile.input, conventions);
  if (!envelope) return null;
  const updatedAt = deps.now().toISOString();
  const kept = await keep(
    deps.store,
    { ...profile, conventions, envelope, updatedAt },
    (current) => ({ ...current, conventions, envelope, updatedAt }),
    'this browser did not keep the convention change: it is lost, and the next open shows the old conventions',
  );
  if (kept.saved) announce({ type: 'profiles-changed' });
  return kept;
}

/** Timing as of now; never stored (spec §6.1). */
export async function timingNow(
  engine: EngineHandle,
  envelope: ChartEnvelope,
  now: Date,
): Promise<TimingReport | null> {
  const outcome = await engine.run((client) => client.timing(envelope, now.toISOString()));
  return outcome.status === 'ok' ? outcome.value : null;
}

export async function skyPositions(engine: EngineHandle, envelope: ChartEnvelope): Promise<EclipticPositions | null> {
  return positionsAt(engine, envelope, skyMoment(envelope.input).toISOString());
}

/** The sky's bodies at any moment, with the node Human Design uses: a reading's "Then and now" asks for its own day. */
export async function positionsAt(
  engine: EngineHandle,
  envelope: ChartEnvelope,
  utc: string,
): Promise<EclipticPositions | null> {
  const request = skyRequest(envelope.conventions.humanDesign.node);
  const outcome = await engine.run((client) => client.positions(utc, request, { kind: 'tropical' }));
  return outcome.status === 'ok' ? eclipticPositions(request, outcome.value) : null;
}
