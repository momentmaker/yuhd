import { sha256Hex } from '../../src/core/ephemeris-files.ts';
import type { HdSide, HumanDesignChart } from '../../src/hd/types.ts';
import { HD_BODIES } from '../../src/ids/vocab.ts';

export function gateLineOf(chart: HumanDesignChart, side: HdSide, body: (typeof HD_BODIES)[number]): string {
  const slot = chart.activations.find((a) => a.side === side && a.body === body);
  if (slot?.gate == null || slot.line == null) throw new Error(`chart has no ${side} ${body} gate.line`);
  return `${slot.gate}.${slot.line}`;
}

export function canonicalActivations(chart: HumanDesignChart): string {
  const side = (which: HdSide): string => HD_BODIES.map((body) => gateLineOf(chart, which, body)).join(',');
  return `${side('personality')}|${side('design')}`;
}

export function activationsSha256(chart: HumanDesignChart): Promise<string> {
  return sha256Hex(new TextEncoder().encode(canonicalActivations(chart)), 'ephemeris-load-failed');
}
