import type { ChartEnvelope } from '../envelope/types.ts';
import type { TimingReport } from '../timing/types.ts';
import { PILLARS } from './vocab.ts';

function envelopeIds(e: ChartEnvelope): string[] {
  const ids: string[] = [];
  const hd = e.humanDesign;
  if (hd.type) ids.push(`hd:type:${hd.type}`);
  if (hd.authority) ids.push(`hd:authority:${hd.authority}`);
  if (hd.definition) ids.push(`hd:definition:${hd.definition}`);
  if (hd.profile) ids.push(`hd:profile:${hd.profile.personality}-${hd.profile.design}`);
  for (const c of hd.centers) if (c.state) ids.push(`hd:center:${c.center}:${c.state}`);
  for (const [lo, hi] of hd.channels ?? []) ids.push(`hd:channel:${lo}-${hi}`);
  for (const a of hd.activations) {
    if (a.gate === null) continue;
    ids.push(`hd:gate:${a.gate}`);
    if (a.line !== null) ids.push(`hd:gate:${a.gate}.${a.line}`, `hd:${a.side}:${a.body}:${a.gate}.${a.line}`);
  }
  if (hd.cross) ids.push(`hd:cross:${hd.cross.angle}:${hd.cross.gates.join('-')}`);

  const jy = e.jyotish;
  if (jy.lagna) {
    const l = jy.lagna;
    ids.push(`jy:lagna:sign:${l.sign}`, `jy:lagna:d9:${l.d9}`, `jy:lagna:d10:${l.d10}`);
    ids.push(`jy:lagna:nakshatra:${l.nakshatra}`, `jy:lagna:nakshatra:${l.nakshatra}:${l.pada}`);
  }
  for (const g of jy.grahas) {
    if (g.sign) ids.push(`jy:${g.graha}:sign:${g.sign}`);
    if (g.d9) ids.push(`jy:${g.graha}:d9:${g.d9}`);
    if (g.d10) ids.push(`jy:${g.graha}:d10:${g.d10}`);
    if (g.nakshatra) {
      ids.push(`jy:${g.graha}:nakshatra:${g.nakshatra}`);
      if (g.pada !== null) ids.push(`jy:${g.graha}:nakshatra:${g.nakshatra}:${g.pada}`);
    }
    if (g.house !== null) ids.push(`jy:${g.graha}:house:${g.house}`);
    if (g.vargottama) ids.push(`jy:${g.graha}:vargottama`);
    if (g.retrograde) ids.push(`jy:${g.graha}:retrograde`);
    if (g.dignity) ids.push(`jy:${g.graha}:dignity:${g.dignity}`);
  }
  for (const h of jy.houseLords ?? []) ids.push(`jy:house:${h.house}:lord:${h.lord}`);
  for (const maha of jy.dashas ?? []) {
    ids.push(`jy:dasha:${maha.lord}`);
    for (const antar of maha.antars) ids.push(`jy:dasha:${maha.lord}:${antar.lord}`);
  }

  const bz = e.bazi;
  for (const name of PILLARS) {
    const p = bz.pillars[name];
    if (!p) continue;
    ids.push(`bz:pillar:${name}:${p.stem}-${p.branch}`);
    if (p.tenGod) ids.push(`bz:ten-god:${name}:${p.tenGod}`);
    for (const h of p.hidden) {
      ids.push(`bz:hidden:${name}:${h.stem}`);
      if (h.tenGod) ids.push(`bz:ten-god:${name}:hidden:${h.tenGod}`);
    }
  }
  if (bz.dayMaster) ids.push(`bz:day-master:${bz.dayMaster.stem}`);
  if (bz.balance) {
    const b = bz.balance;
    ids.push(
      ...b.strongest.map((el) => `bz:element:strongest:${el}`),
      ...b.weakest.map((el) => `bz:element:weakest:${el}`),
    );
    ids.push(
      ...b.missing.map((el) => `bz:element:missing:${el}`),
      `bz:strength:${b.strength}`,
      `bz:favorable:${b.favorable}`,
    );
  }
  for (const [a, b] of bz.clashes) ids.push(`bz:clash:${a}-${b}`);
  for (const p of bz.luck?.pillars ?? []) ids.push(`bz:luck:${p.stem}-${p.branch}`);
  return ids;
}

function timingIds(t: TimingReport): string[] {
  const ids: string[] = [];
  const d = t.current.dasha;
  if (d) ids.push(`jy:dasha:${d.maha}:${d.antar}:${d.pratyantar}`);
  for (const c of t.changes) {
    if (c.kind === 'pratyantar') ids.push(`jy:dasha:${c.lords.join(':')}`);
    if (c.kind === 'annual') ids.push(`bz:annual:${c.year}:${c.stem}-${c.branch}`);
  }
  ids.push(`bz:annual:${t.current.annual.year}:${t.current.annual.stem}-${t.current.annual.branch}`);
  ids.push(`jy:transit:jupiter:${t.transits.jupiter}`, `jy:transit:saturn:${t.transits.saturn}`);
  for (const i of t.ingresses) ids.push(`jy:transit:${i.body}:${i.sign}`);
  for (const c of t.contacts) ids.push(`jy:contact:${c.body}:${c.point}`);
  for (const p of t.turningPoints) {
    if (p.kind === 'saturn-return') ids.push(`sky:saturn-return:${p.n}`);
    if (p.kind === 'uranus-opposition') ids.push('sky:uranus-opposition');
  }
  return ids;
}

export function enumerateIds(source: ChartEnvelope | TimingReport): string[] {
  const ids = 'schema' in source ? envelopeIds(source) : timingIds(source);
  return [...new Set(ids)].sort();
}
