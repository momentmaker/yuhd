import {
  BAZI_ELEMENTS,
  BRANCHES,
  CENTERS,
  DIGNITIES,
  GRAHAS,
  HD_AUTHORITIES,
  HD_CHANNELS,
  HD_DEFINITIONS,
  HD_TYPES,
  NAKSHATRAS,
  PILLARS,
  SIGNS,
  STEMS,
  STRENGTHS,
  TEN_GODS,
} from '@yuhd/engine/ids';
import {
  AUTHORITY_NAMES,
  CENTER_NAMES,
  CROSS_ANGLE_NAMES,
  DEFINITION_NAMES,
  DIGNITY_NAMES,
  ELEMENT_NAMES,
  GRAHA_NAMES,
  HD_TYPE_NAMES,
  nakshatraName,
  nameIn,
  PILLAR_LABELS,
  pillarName,
  SIGN_NAMES,
  STEMS as STEM_NAMES,
  TEN_GOD_NAMES,
} from './names.ts';

export type Tradition = 'hd' | 'jy' | 'bz';
export type Family = { name: string; tradition: Tradition; keys: readonly string[]; label: (key: string) => string };

/** The words a meaning of each tradition names it by (3c spec §4: attributed). */
export const TRADITION_WORDS: Record<Tradition, string> = { hd: 'Human Design', jy: 'Jyotish', bz: 'BaZi' };

const last = (key: string): string => key.split(':').at(-1) ?? key;
const ordinal = (n: number): string => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const PROFILES = ['1-3', '1-4', '2-4', '2-5', '3-5', '3-6', '4-6', '4-1', '5-1', '5-2', '6-2', '6-3'];
/** The sixty pillars in their cycle, 甲子 first: a stem and a branch of the same polarity. */
const SIXTY = Array.from({ length: 60 }, (_, k) => `${STEMS[k % 10]}-${BRANCHES[k % 12]}`);
const PAIRS = PILLARS.flatMap((x, i) => PILLARS.slice(i + 1).map((y) => `${x}-${y}`));
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

/** Every family of meanings (3c spec §2), in the spec's order, its keys spelled from the engine's vocabulary. */
export const FAMILIES: readonly Family[] = [
  {
    name: 'hd-types',
    tradition: 'hd',
    keys: HD_TYPES.map((t) => `hd:type:${t}`),
    label: (k) => nameIn(HD_TYPE_NAMES, last(k)),
  },
  {
    name: 'hd-authorities',
    tradition: 'hd',
    keys: HD_AUTHORITIES.map((a) => `hd:authority:${a}`),
    label: (k) => nameIn(AUTHORITY_NAMES, last(k)),
  },
  {
    name: 'hd-profiles',
    tradition: 'hd',
    keys: PROFILES.map((p) => `hd:profile:${p}`),
    label: (k) => `Profile ${last(k).replace('-', '/')}`,
  },
  {
    name: 'hd-definitions',
    tradition: 'hd',
    keys: HD_DEFINITIONS.map((d) => `hd:definition:${d}`),
    label: (k) => nameIn(DEFINITION_NAMES, last(k)),
  },
  {
    name: 'hd-centers',
    tradition: 'hd',
    keys: CENTERS.flatMap((c) => [`hd:center:${c}:defined`, `hd:center:${c}:open`]),
    label: (k) => `${nameIn(CENTER_NAMES, k.split(':')[2] ?? '')}, ${last(k)}`,
  },
  {
    name: 'hd-channels',
    tradition: 'hd',
    keys: HD_CHANNELS.map(([a, b]) => `hd:channel:${a}-${b}`),
    label: (k) => `Channel ${last(k).replace('-', '–')}`,
  },
  { name: 'hd-gates', tradition: 'hd', keys: range(64).map((g) => `hd:gate:${g}`), label: (k) => `Gate ${last(k)}` },
  {
    name: 'hd-cross-angles',
    tradition: 'hd',
    keys: ['rax', 'lax', 'jx'].map((a) => `hd:cross:${a}`),
    label: (k) => nameIn(CROSS_ANGLE_NAMES, last(k)),
  },
  {
    name: 'jy-ascendants',
    tradition: 'jy',
    keys: SIGNS.map((s) => `jy:lagna:sign:${s}`),
    label: (k) => `${nameIn(SIGN_NAMES, last(k))} rising`,
  },
  {
    name: 'jy-grahas-in-signs',
    tradition: 'jy',
    keys: GRAHAS.flatMap((g) => SIGNS.map((s) => `jy:${g}:sign:${s}`)),
    label: (k) => `${nameIn(GRAHA_NAMES, k.split(':')[1] ?? '')} in ${nameIn(SIGN_NAMES, last(k))}`,
  },
  {
    name: 'jy-nakshatras',
    tradition: 'jy',
    keys: NAKSHATRAS.map((n) => `jy:nakshatra:${n}`),
    label: (k) => nakshatraName(last(k)),
  },
  {
    name: 'jy-houses',
    tradition: 'jy',
    keys: range(12).map((h) => `jy:house:${h}`),
    label: (k) => `The ${ordinal(Number(last(k)))} house`,
  },
  {
    name: 'jy-conditions',
    tradition: 'jy',
    keys: [...DIGNITIES.map((d) => `jy:dignity:${d}`), 'jy:retrograde', 'jy:vargottama'],
    label: (k) =>
      k === 'jy:retrograde' ? 'Retrograde' : k === 'jy:vargottama' ? 'Vargottama' : nameIn(DIGNITY_NAMES, last(k)),
  },
  {
    name: 'jy-mahadashas',
    tradition: 'jy',
    keys: GRAHAS.map((g) => `jy:dasha:${g}`),
    label: (k) => `${nameIn(GRAHA_NAMES, last(k))} mahadasha`,
  },
  {
    name: 'jy-antardashas',
    tradition: 'jy',
    keys: GRAHAS.flatMap((m) => GRAHAS.map((a) => `jy:dasha:${m}:${a}`)),
    label: (k) => `${nameIn(GRAHA_NAMES, k.split(':')[2] ?? '')}–${nameIn(GRAHA_NAMES, last(k))}`,
  },
  {
    name: 'jy-pratyantars',
    tradition: 'jy',
    keys: GRAHAS.map((g) => `jy:pratyantar:${g}`),
    label: (k) => `${nameIn(GRAHA_NAMES, last(k))} pratyantar`,
  },
  {
    name: 'bz-pillars',
    tradition: 'bz',
    keys: SIXTY.map((p) => `bz:pillar:${p}`),
    label: (k) => {
      const [stem, branch] = last(k).split('-') as [never, never];
      return pillarName(stem, branch);
    },
  },
  {
    name: 'bz-day-masters',
    tradition: 'bz',
    keys: STEMS.map((s) => `bz:day-master:${s}`),
    label: (k) =>
      `${STEM_NAMES[last(k) as keyof typeof STEM_NAMES].han} ${STEM_NAMES[last(k) as keyof typeof STEM_NAMES].pinyin} day master`,
  },
  {
    name: 'bz-stems',
    tradition: 'bz',
    keys: STEMS.map((s) => `bz:stem:${s}`),
    label: (k) =>
      `${STEM_NAMES[last(k) as keyof typeof STEM_NAMES].han} ${STEM_NAMES[last(k) as keyof typeof STEM_NAMES].pinyin}`,
  },
  {
    name: 'bz-ten-gods',
    tradition: 'bz',
    keys: TEN_GODS.map((g) => `bz:ten-god:${g}`),
    label: (k) =>
      `${TEN_GOD_NAMES[last(k) as keyof typeof TEN_GOD_NAMES].han} ${TEN_GOD_NAMES[last(k) as keyof typeof TEN_GOD_NAMES].english}`,
  },
  {
    name: 'bz-strength',
    tradition: 'bz',
    keys: STRENGTHS.map((s) => `bz:strength:${s}`),
    label: (k) => `A ${last(k)} day master`,
  },
  {
    name: 'bz-elements',
    tradition: 'bz',
    keys: ['strongest', 'weakest', 'missing'].flatMap((w) => BAZI_ELEMENTS.map((e) => `bz:element:${w}:${e}`)),
    label: (k) => `${k.split(':')[2]}: ${nameIn(ELEMENT_NAMES, last(k))}`,
  },
  {
    name: 'bz-favorable',
    tradition: 'bz',
    keys: BAZI_ELEMENTS.map((e) => `bz:favorable:${e}`),
    label: (k) => `Favorable: ${nameIn(ELEMENT_NAMES, last(k))}`,
  },
  {
    name: 'bz-clashes',
    tradition: 'bz',
    keys: PAIRS.map((p) => `bz:clash:${p}`),
    label: (k) => {
      const [x, y] = last(k).split('-') as [keyof typeof PILLAR_LABELS, keyof typeof PILLAR_LABELS];
      return `${PILLAR_LABELS[x]} and ${PILLAR_LABELS[y]} clash`;
    },
  },
];

export function familyNamed(name: string): Family | undefined {
  return FAMILIES.find((family) => family.name === name);
}

const TO_THE_READER = /\b(you|your|yours|yourself)\b/i;
const NEVER_COVERED =
  /\b(death|dying|dies|die|dead|died|fatal|lifespan|longevity|illness|disease|sick\w*|health\w*|medical|diagnos\w*|cures?|pregnan\w*|fertil\w*|conceiv\w*|miscarr\w*|invest\w*|lottery|gambl\w*)\b/i;

/** What keeps a meaning from the rules of 3c spec §4 that a test can check; empty when it keeps them. */
export function ruleProblems(tradition: Tradition, text: string): string[] {
  const problems: string[] = [];
  const words = text.trim().split(/\s+/).length;
  if (words < 35 || words > 80) problems.push(`${words} words: 35 to 80`);
  const reader = TO_THE_READER.exec(text);
  if (reader) problems.push(`speaks to the reader: ${reader[0]}`);
  if (!text.includes(TRADITION_WORDS[tradition])) problems.push(`doesn’t name ${TRADITION_WORDS[tradition]}`);
  const topic = NEVER_COVERED.exec(text);
  if (topic) problems.push(`a topic readings never cover: ${topic[0]}`);
  return problems;
}
