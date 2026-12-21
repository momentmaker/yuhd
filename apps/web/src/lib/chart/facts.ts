import type { ChartEnvelope } from '@yuhd/engine';
import {
  AUTHORITY_NAMES,
  BRANCHES,
  CENTER_NAMES,
  CROSS_ANGLE_NAMES,
  DEFINITION_NAMES,
  DIGNITY_NAMES,
  ELEMENT_NAMES,
  ELEMENTS,
  GRAHA_NAMES,
  HD_BODY_NAMES,
  HD_TYPE_NAMES,
  isKey,
  nakshatraName,
  nameIn,
  PILLAR_LABELS,
  type PillarName,
  pillarName,
  SIGN_NAMES,
  STEMS,
  STRATEGY,
  TEN_GOD_NAMES,
} from './names.ts';
import { type Period, startYearSpan } from './periods.ts';
import { holdsText } from './sensitivity-text.ts';

type SensitivityKey = keyof NonNullable<ChartEnvelope['sensitivity']>;

export type FactKind =
  | 'hd-type'
  | 'hd-authority'
  | 'hd-profile'
  | 'hd-definition'
  | 'hd-center'
  | 'hd-channel'
  | 'hd-cross'
  | 'hd-activation'
  | 'jy-ascendant'
  | 'jy-graha'
  | 'jy-varga'
  | 'bz-pillar'
  | 'bz-day-master'
  | 'bz-strength'
  | 'bz-balance'
  | 'bz-favorable'
  | 'bz-clash'
  | 'bz-luck';

export type Fact = {
  /** Unique within a chart and stable across recomputes. */
  key: string;
  kind: FactKind;
  /** The citation IDs this fact stands for: meaning slots and highlighting. Empty when the value depends on the time. */
  ids: string[];
  label: string;
  /** Null when it depends on the birth time or needs an exact one; then `variation` says which. */
  value: string | null;
  detail: string | null;
  /** The sensitivity sentence, for exact birth times. */
  holds: string | null;
  /** For windows: the possible values with their shares, or why there is no value. */
  variation: string | null;
};

export type FactGroup = {
  system: 'human-design' | 'jyotish' | 'jyotish-d9' | 'jyotish-d10' | 'bazi';
  title: string;
  facts: Fact[];
};

const NEEDS_TIME = 'Needs an exact birth time.';
const HOUSE_NEEDS_TIME = 'house needs an exact birth time';
const SIDE = { personality: 'Personality', design: 'Design' } as const;
const PILLARS: readonly PillarName[] = ['year', 'month', 'day', 'hour'];
const PILLAR_SENSITIVITY: Readonly<Record<PillarName, SensitivityKey>> = {
  year: 'bz-year',
  month: 'bz-month',
  day: 'bz-day',
  hour: 'bz-hour',
};

function holds(e: ChartEnvelope, key: SensitivityKey): string | null {
  const entry = e.sensitivity?.[key];
  return entry ? holdsText(entry) : null;
}

/** The values a fact takes across the birth-time window, with their shares; null when the window kept one value. */
function variation(e: ChartEnvelope, key: string, format: (value: string) => string, lead = 'Depends'): string | null {
  const v = e.windowVariation?.[key];
  if (!v || v.kept !== null) return null;
  const options = v.values.map((x) => `${format(x.value)} (${Math.round(x.share * 100)}%)`);
  return `${lead} on your birth time: ${options.join(' or ')}.`;
}

function notes(list: readonly (string | null)[]): string | null {
  const kept = list.filter((note): note is string => note !== null);
  return kept.length > 0 ? kept.join(' ') : null;
}

function fact(partial: Partial<Fact> & Pick<Fact, 'key' | 'kind' | 'label' | 'value'>): Fact {
  return { ids: [], detail: null, holds: null, variation: null, ...partial };
}

function stemBranch(id: string): string {
  const [stem = '', branch = ''] = id.split('-');
  return isKey(STEMS, stem) && isKey(BRANCHES, branch) ? pillarName(stem, branch) : id;
}

/** "lax:58-52-48-21" as words: the cross's angle and its four gates. */
function crossText(value: string): string {
  const [angle = '', gates = ''] = value.split(':');
  return isKey(CROSS_ANGLE_NAMES, angle)
    ? `${CROSS_ANGLE_NAMES[angle]} through gates ${gates.split('-').join(', ')}`
    : value;
}

function startYears(period: Pick<Period, 'startUtc' | 'startRange'>): string {
  const { from, to } = startYearSpan(period);
  return from === to ? `${from}` : `${from}–${to}`;
}

function humanDesign(e: ChartEnvelope): FactGroup {
  const hd = e.humanDesign;
  const facts: Fact[] = [
    fact({
      key: 'hd.type',
      kind: 'hd-type',
      label: 'Type',
      value: hd.type ? HD_TYPE_NAMES[hd.type] : null,
      ids: hd.type ? [`hd:type:${hd.type}`] : [],
      detail: hd.type ? `Strategy: ${STRATEGY[hd.type]}` : null,
      holds: holds(e, 'hd-type'),
      variation: variation(e, 'hd.type', (v) => nameIn(HD_TYPE_NAMES, v)),
    }),
    fact({
      key: 'hd.authority',
      kind: 'hd-authority',
      label: 'Authority',
      value: hd.authority ? AUTHORITY_NAMES[hd.authority] : null,
      ids: hd.authority ? [`hd:authority:${hd.authority}`] : [],
      holds: holds(e, 'hd-authority'),
      variation: variation(e, 'hd.authority', (v) => nameIn(AUTHORITY_NAMES, v)),
    }),
    fact({
      key: 'hd.profile',
      kind: 'hd-profile',
      label: 'Profile',
      value: hd.profile ? `${hd.profile.personality}/${hd.profile.design}` : null,
      ids: hd.profile ? [`hd:profile:${hd.profile.personality}-${hd.profile.design}`] : [],
      holds: holds(e, 'hd-profile'),
      variation: variation(e, 'hd.profile', (v) => v.replace('-', '/')),
    }),
    fact({
      key: 'hd.definition',
      kind: 'hd-definition',
      label: 'Definition',
      value: hd.definition ? DEFINITION_NAMES[hd.definition] : null,
      ids: hd.definition ? [`hd:definition:${hd.definition}`] : [],
      variation: variation(e, 'hd.definition', (v) => nameIn(DEFINITION_NAMES, v)),
    }),
    ...hd.centers.map((c) =>
      fact({
        key: `hd.center.${c.center}`,
        kind: 'hd-center',
        label: CENTER_NAMES[c.center],
        value: c.state,
        ids: c.state ? [`hd:center:${c.center}:${c.state}`] : [],
        variation: variation(e, `hd.center.${c.center}`, (v) => v),
      }),
    ),
    ...(hd.channels ?? []).map(([lo, hi]) =>
      fact({
        key: `hd.channel.${lo}-${hi}`,
        kind: 'hd-channel',
        label: 'Channel',
        value: `${lo}–${hi}`,
        ids: [`hd:channel:${lo}-${hi}`],
      }),
    ),
    ...Object.entries(e.windowVariation ?? {})
      .filter(([key, v]) => key.startsWith('hd.channel.') && v.kept === null)
      .map(([key]) =>
        fact({
          key,
          kind: 'hd-channel',
          label: `Channel ${key.slice('hd.channel.'.length).replace('-', '–')}`,
          value: null,
          variation: variation(e, key, (v) => v),
        }),
      ),
    fact({
      key: 'hd.cross',
      kind: 'hd-cross',
      label: 'Incarnation cross',
      value: hd.cross ? `${CROSS_ANGLE_NAMES[hd.cross.angle]} of ${hd.cross.name}` : null,
      ids: hd.cross ? [`hd:cross:${hd.cross.angle}:${hd.cross.gates.join('-')}`] : [],
      variation: variation(e, 'hd.cross', crossText),
    }),
    ...hd.activations.map((a) => {
      const key = `hd.${a.side}.${a.body}`;
      const ids =
        a.gate === null
          ? []
          : [`hd:gate:${a.gate}`, ...(a.line === null ? [] : [`hd:${a.side}:${a.body}:${a.gate}.${a.line}`])];
      return fact({
        key,
        kind: 'hd-activation',
        label: `${SIDE[a.side]} ${HD_BODY_NAMES[a.body]}`,
        value: a.gate === null ? null : a.line === null ? `gate ${a.gate}` : `${a.gate}.${a.line}`,
        ids,
        variation:
          a.gate === null
            ? variation(e, `${key}.gate`, (v) => `gate ${v}`)
            : a.line === null
              ? variation(e, `${key}.line`, (v) => `line ${v}`)
              : null,
      });
    }),
  ];
  return { system: 'human-design', title: 'Human Design', facts };
}

function jyotish(e: ChartEnvelope): FactGroup {
  const jy = e.jyotish;
  const lagna = jy.lagna;
  const facts: Fact[] = [
    fact({
      key: 'jy.ascendant',
      kind: 'jy-ascendant',
      label: 'Ascendant',
      value: lagna ? `${SIGN_NAMES[lagna.sign]} · ${nakshatraName(lagna.nakshatra)} pada ${lagna.pada}` : null,
      ids: lagna ? [`jy:lagna:sign:${lagna.sign}`, `jy:lagna:nakshatra:${lagna.nakshatra}:${lagna.pada}`] : [],
      holds: holds(e, 'ascendant-sign'),
      variation: lagna ? null : NEEDS_TIME,
    }),
    ...jy.grahas.map((g) => {
      const ids: string[] = [];
      if (g.sign) ids.push(`jy:${g.graha}:sign:${g.sign}`);
      if (g.nakshatra && g.pada !== null) ids.push(`jy:${g.graha}:nakshatra:${g.nakshatra}:${g.pada}`);
      if (g.house !== null) ids.push(`jy:${g.graha}:house:${g.house}`);
      if (g.dignity) ids.push(`jy:${g.graha}:dignity:${g.dignity}`);
      if (g.retrograde) ids.push(`jy:${g.graha}:retrograde`);
      const detail = [
        g.nakshatra ? `${nakshatraName(g.nakshatra)}${g.pada === null ? '' : ` pada ${g.pada}`}` : null,
        g.house === null ? null : `house ${g.house}`,
        g.dignity ? DIGNITY_NAMES[g.dignity] : null,
        g.retrograde ? 'retrograde' : null,
        g.house === null ? HOUSE_NEEDS_TIME : null,
      ].filter((part): part is string => part !== null);
      const main = g.sign
        ? g.nakshatra
          ? null
          : variation(e, `jy.${g.graha}.nakshatra`, nakshatraName)
        : variation(e, `jy.${g.graha}.sign`, (v) => nameIn(SIGN_NAMES, v));
      const pada =
        g.sign && g.nakshatra && g.pada === null
          ? variation(e, `jy.${g.graha}.pada`, (v) => v, 'Its pada depends')
          : null;
      const dignity =
        g.sign && g.dignity === null
          ? variation(e, `jy.${g.graha}.dignity`, (v) => nameIn(DIGNITY_NAMES, v), 'Its dignity depends')
          : null;
      const motion =
        g.retrograde === null
          ? variation(
              e,
              `jy.${g.graha}.retrograde`,
              (v) => (v === 'true' ? 'retrograde' : 'direct'),
              'Whether it is retrograde depends',
            )
          : null;
      return fact({
        key: `jy.${g.graha}`,
        kind: 'jy-graha',
        label: GRAHA_NAMES[g.graha],
        value: g.sign ? `${SIGN_NAMES[g.sign]}${g.degree === null ? '' : ` ${Math.floor(g.degree)}°`}` : null,
        ids,
        detail: detail.length > 0 ? detail.join(' · ') : null,
        holds: g.graha === 'moon' ? holds(e, 'moon-nakshatra') : null,
        variation: notes([main, pada, dignity, motion]),
      });
    }),
  ];
  return { system: 'jyotish', title: 'Jyotish', facts };
}

function varga(e: ChartEnvelope, which: 'd9' | 'd10'): FactGroup {
  const jy = e.jyotish;
  const lagnaSign = jy.lagna?.[which] ?? null;
  const facts: Fact[] = [
    fact({
      key: `jy.${which}.ascendant`,
      kind: 'jy-varga',
      label: 'Ascendant',
      value: lagnaSign ? SIGN_NAMES[lagnaSign] : null,
      ids: lagnaSign ? [`jy:lagna:${which}:${lagnaSign}`] : [],
      variation: lagnaSign ? null : NEEDS_TIME,
    }),
    ...jy.grahas.map((g) => {
      const sign = g[which];
      return fact({
        key: `jy.${which}.${g.graha}`,
        kind: 'jy-varga',
        label: GRAHA_NAMES[g.graha],
        value: sign ? SIGN_NAMES[sign] : null,
        ids: sign
          ? [`jy:${g.graha}:${which}:${sign}`, ...(which === 'd9' && g.vargottama ? [`jy:${g.graha}:vargottama`] : [])]
          : [],
        detail: which === 'd9' && g.vargottama ? 'vargottama: the same sign as in the birth chart' : null,
        variation: sign ? null : variation(e, `jy.${g.graha}.${which}`, (v) => nameIn(SIGN_NAMES, v)),
      });
    }),
  ];
  return {
    system: which === 'd9' ? 'jyotish-d9' : 'jyotish-d10',
    title: which === 'd9' ? 'D9 (navamsa)' : 'D10 (dasamsa)',
    facts,
  };
}

function bazi(e: ChartEnvelope): FactGroup {
  const bz = e.bazi;
  const facts: Fact[] = PILLARS.map((name) => {
    const p = bz.pillars[name];
    if (!p) {
      return fact({
        key: `bz.${name}`,
        kind: 'bz-pillar',
        label: PILLAR_LABELS[name],
        value: null,
        variation: name === 'hour' ? NEEDS_TIME : variation(e, `bz.${name}`, stemBranch),
      });
    }
    const hidden = p.hidden.map((h) => `${STEMS[h.stem].han} ${STEMS[h.stem].pinyin}`).join(', ');
    const tenGod = p.tenGod ? TEN_GOD_NAMES[p.tenGod].english : null;
    return fact({
      key: `bz.${name}`,
      kind: 'bz-pillar',
      label: PILLAR_LABELS[name],
      value: pillarName(p.stem, p.branch),
      ids: [
        `bz:pillar:${name}:${p.stem}-${p.branch}`,
        ...(p.tenGod ? [`bz:ten-god:${name}:${p.tenGod}`] : []),
        ...p.hidden.map((h) => `bz:hidden:${name}:${h.stem}`),
      ],
      detail: [
        `${p.polarity} ${ELEMENT_NAMES[p.element].toLowerCase()} over the ${BRANCHES[p.branch].animal}`,
        tenGod,
        hidden ? `hidden: ${hidden}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      holds: holds(e, PILLAR_SENSITIVITY[name]),
    });
  });
  const dm = bz.dayMaster;
  if (dm) {
    facts.push(
      fact({
        key: 'bz.day-master',
        kind: 'bz-day-master',
        label: 'Day master',
        value: `${STEMS[dm.stem].han} ${STEMS[dm.stem].pinyin}, ${dm.polarity} ${ELEMENT_NAMES[dm.element].toLowerCase()}`,
        ids: [`bz:day-master:${dm.stem}`],
      }),
    );
  }
  const b = bz.balance;
  if (b) {
    facts.push(
      fact({
        key: 'bz.strength',
        kind: 'bz-strength',
        label: 'Day master strength',
        value: b.strength,
        ids: [`bz:strength:${b.strength}`],
      }),
      fact({
        key: 'bz.balance',
        kind: 'bz-balance',
        label: 'Element balance',
        value: ELEMENTS.map((el) => `${ELEMENT_NAMES[el]} ${b.weights[el]}`).join(' · '),
        ids: [
          ...b.strongest.map((el) => `bz:element:strongest:${el}`),
          ...b.weakest.map((el) => `bz:element:weakest:${el}`),
          ...b.missing.map((el) => `bz:element:missing:${el}`),
        ],
      }),
      fact({
        key: 'bz.favorable',
        kind: 'bz-favorable',
        label: 'Favorable element',
        value: ELEMENT_NAMES[b.favorable],
        ids: [`bz:favorable:${b.favorable}`],
      }),
    );
  }
  for (const [x, y] of bz.clashes) {
    facts.push(
      fact({
        key: `bz.clash.${x}-${y}`,
        kind: 'bz-clash',
        label: 'Clash',
        value: `${PILLAR_LABELS[x]} and ${PILLAR_LABELS[y].toLowerCase()}`,
        ids: [`bz:clash:${x}-${y}`],
      }),
    );
  }
  if (bz.luck) {
    const luck = bz.luck;
    facts.push(
      ...luck.pillars.map((p, i) =>
        fact({
          key: `bz.luck.${i}`,
          kind: 'bz-luck',
          label: `Luck pillar from ${startYears(p)}`,
          value: pillarName(p.stem, p.branch),
          ids: [`bz:luck:${p.stem}-${p.branch}`],
          detail: i === 0 ? `Luck pillars run ${luck.direction}.` : null,
        }),
      ),
    );
  } else {
    facts.push(
      fact({
        key: 'bz.luck',
        kind: 'bz-luck',
        label: 'Luck pillars',
        value: null,
        variation:
          e.input.sex === null
            ? 'Not shown: sex was skipped, and it sets which way they run.'
            : (variation(e, 'bz.month', stemBranch) ?? NEEDS_TIME),
      }),
    );
  }
  return { system: 'bazi', title: 'BaZi', facts };
}

export function chartFacts(envelope: ChartEnvelope): FactGroup[] {
  return [humanDesign(envelope), jyotish(envelope), varga(envelope, 'd9'), varga(envelope, 'd10'), bazi(envelope)];
}
