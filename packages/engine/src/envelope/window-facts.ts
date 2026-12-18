import { stemBranchId } from '../bazi/names.ts';
import type { PillarIds } from '../bazi/pillars.ts';
import type { Channel, HumanDesignChart } from '../hd/types.ts';
import { CHANNELS } from '../hd/vendor/mechanics.ts';
import type { GrahaPlacement } from '../jyotish/jyotish.ts';

export type Facts = Map<string, string>;

export function channelFact([lo, hi]: Channel): string {
  return `hd.channel.${lo}-${hi}`;
}

export function humanDesignFacts(hd: HumanDesignChart): Facts {
  const facts: Facts = new Map();
  facts.set('hd.type', String(hd.type));
  facts.set('hd.authority', String(hd.authority));
  facts.set('hd.definition', String(hd.definition));
  facts.set('hd.profile', hd.profile ? `${hd.profile.personality}-${hd.profile.design}` : 'null');
  facts.set('hd.cross', hd.cross ? `${hd.cross.angle}:${hd.cross.gates.join('-')}` : 'null');
  const present = new Set((hd.channels ?? []).map(channelFact));
  for (const channel of CHANNELS) {
    const key = channelFact(channel);
    facts.set(key, present.has(key) ? 'present' : 'absent');
  }
  for (const c of hd.centers) facts.set(`hd.center.${c.center}`, String(c.state));
  for (const a of hd.activations) {
    facts.set(`hd.${a.side}.${a.body}.gate`, String(a.gate));
    facts.set(`hd.${a.side}.${a.body}.line`, String(a.line));
  }
  return facts;
}

export function jyotishFacts(grahas: readonly GrahaPlacement[]): Facts {
  const facts: Facts = new Map();
  for (const g of grahas) {
    facts.set(`jy.${g.graha}.sign`, String(g.sign));
    facts.set(`jy.${g.graha}.nakshatra`, String(g.nakshatra));
    facts.set(`jy.${g.graha}.pada`, String(g.pada));
    facts.set(`jy.${g.graha}.d9`, String(g.d9));
    facts.set(`jy.${g.graha}.d10`, String(g.d10));
    facts.set(`jy.${g.graha}.dignity`, String(g.dignity));
    facts.set(`jy.${g.graha}.retrograde`, String(g.retrograde));
  }
  return facts;
}

export function baziFacts(ids: PillarIds): Facts {
  const facts: Facts = new Map();
  for (const name of ['year', 'month', 'day'] as const) facts.set(`bz.${name}`, stemBranchId(ids[name]));
  return facts;
}
