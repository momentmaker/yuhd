import { norm360 } from '../core/angles.ts';
import { isoFromJd, type Moment, momentFromJd } from '../core/time.ts';
import { type Body, type PositionCore, TROPICAL } from '../core/types.ts';
import { CENTERS, HD_BODIES } from '../ids/vocab.ts';
import { deriveFromGates } from './derive.ts';
import type { Activation, HdBody, HdSide, HumanDesignChart } from './types.ts';
import { INCARNATION_CROSSES } from './vendor/incarnation-crosses.ts';
import { crossAngleOf, gateOf, lineOf } from './vendor/mechanics.ts';

export const DESIGN_ARC_DEG = 88;
export const ANGLE_INDEX = { rax: 0, jx: 1, lax: 2 } as const;

export function designMoment(core: PositionCore, birth: Moment): Moment {
  const sunLon = core.position(birth.jdUt, 'sun', TROPICAL).lon;
  return momentFromJd(birth, core.sunCrossing(norm360(sunLon - DESIGN_ARC_DEG), birth.jdUt - 100));
}

function sourceOf(body: HdBody, node: 'true' | 'mean'): { body: Body; offset: number } {
  const nodeBody: Body = node === 'true' ? 'true-node' : 'mean-node';
  switch (body) {
    case 'earth':
      return { body: 'sun', offset: 180 };
    case 'north-node':
      return { body: nodeBody, offset: 0 };
    case 'south-node':
      return { body: nodeBody, offset: 180 };
    default:
      return { body, offset: 0 };
  }
}

export function activationsAt(core: PositionCore, jdUt: number, side: HdSide, node: 'true' | 'mean'): Activation[] {
  const longitudes = new Map<Body, number>();
  const lonOf = (body: Body): number => {
    const cached = longitudes.get(body);
    if (cached !== undefined) return cached;
    const lon = core.position(jdUt, body, TROPICAL).lon;
    longitudes.set(body, lon);
    return lon;
  };
  return HD_BODIES.map((body) => {
    const source = sourceOf(body, node);
    const lon = norm360(lonOf(source.body) + source.offset);
    return { side, body, lon, gate: gateOf(lon), line: lineOf(lon) };
  });
}

export function activationOf(activations: readonly Activation[], side: HdSide, body: HdBody): Activation {
  const found = activations.find((a) => a.side === side && a.body === body);
  if (!found) throw new Error(`missing ${side} ${body} activation`);
  return found;
}

export function chartFromActivations(activations: readonly Activation[], designUtc: string | null): HumanDesignChart {
  const derived = deriveFromGates(new Set(activations.map((a) => a.gate)));
  const pSun = activationOf(activations, 'personality', 'sun');
  const pEarth = activationOf(activations, 'personality', 'earth');
  const dSun = activationOf(activations, 'design', 'sun');
  const dEarth = activationOf(activations, 'design', 'earth');
  const angle = crossAngleOf(pSun.line, dSun.line);
  return {
    designUtc,
    activations: [...activations],
    type: derived.type,
    authority: derived.authority,
    profile: { personality: pSun.line, design: dSun.line },
    definition: derived.definition,
    centers: CENTERS.map((center) => ({ center, state: derived.definedCenters.has(center) ? 'defined' : 'open' })),
    channels: derived.channels,
    cross: {
      angle,
      gates: [pSun.gate, pEarth.gate, dSun.gate, dEarth.gate],
      name: INCARNATION_CROSSES[pSun.gate][ANGLE_INDEX[angle]],
    },
  };
}

export function activationsFor(core: PositionCore, birth: Moment, design: Moment, node: 'true' | 'mean'): Activation[] {
  return [...activationsAt(core, birth.jdUt, 'personality', node), ...activationsAt(core, design.jdUt, 'design', node)];
}

export function computeHumanDesign(
  core: PositionCore,
  birth: Moment,
  options: { node: 'true' | 'mean' },
): HumanDesignChart {
  const design = designMoment(core, birth);
  return chartFromActivations(activationsFor(core, birth, design, options.node), isoFromJd(birth, design.jdUt));
}
