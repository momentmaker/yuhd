import type { ChartEnvelope } from '@yuhd/engine';

type Hd = ChartEnvelope['humanDesign'];
type Jy = ChartEnvelope['jyotish'];
type Bz = ChartEnvelope['bazi'];
type Pillar = NonNullable<Bz['pillars']['day']>;
export type HdType = NonNullable<Hd['type']>;
export type HdAuthority = NonNullable<Hd['authority']>;
export type HdDefinition = NonNullable<Hd['definition']>;
export type Center = Hd['centers'][number]['center'];
export type HdBody = Hd['activations'][number]['body'];
export type Graha = Jy['grahas'][number]['graha'];
export type Sign = NonNullable<Jy['grahas'][number]['sign']>;
export type Nakshatra = NonNullable<Jy['grahas'][number]['nakshatra']>;
export type Dignity = NonNullable<Jy['grahas'][number]['dignity']>;
export type Stem = Pillar['stem'];
export type Branch = Pillar['branch'];
export type TenGod = NonNullable<Pillar['tenGod']>;
export type Element = Pillar['element'];
export type PillarName = keyof Bz['pillars'];
export type CrossAngle = NonNullable<Hd['cross']>['angle'];

/** True when the value is one of the table's keys, so the table can be read without a cast. */
export function isKey<K extends string>(table: Readonly<Record<K, unknown>>, value: string): value is K {
  return Object.hasOwn(table, value);
}

/** The table's name for an engine value, or the value itself when the table does not know it. */
export function nameIn<K extends string>(table: Readonly<Record<K, string>>, value: string): string {
  return isKey(table, value) ? table[value] : value;
}

export const CROSS_ANGLE_NAMES: Readonly<Record<CrossAngle, string>> = {
  rax: 'Right Angle Cross',
  lax: 'Left Angle Cross',
  jx: 'Juxtaposition Cross',
};

export const HD_TYPE_NAMES: Readonly<Record<HdType, string>> = {
  generator: 'Generator',
  'manifesting-generator': 'Manifesting Generator',
  projector: 'Projector',
  manifestor: 'Manifestor',
  reflector: 'Reflector',
};

export const STRATEGY: Readonly<Record<HdType, string>> = {
  generator: 'to respond',
  'manifesting-generator': 'to respond, then inform',
  projector: 'to wait for the invitation',
  manifestor: 'to inform before acting',
  reflector: 'to wait a full lunar cycle',
};

export const AUTHORITY_NAMES: Readonly<Record<HdAuthority, string>> = {
  emotional: 'Emotional',
  sacral: 'Sacral',
  splenic: 'Splenic',
  'ego-manifested': 'Ego, manifested',
  'ego-projected': 'Ego, projected',
  'self-projected': 'Self-projected',
  mental: 'Mental (outer authority)',
  lunar: 'Lunar',
};

export const DEFINITION_NAMES: Readonly<Record<HdDefinition, string>> = {
  none: 'No definition',
  single: 'Single definition',
  split: 'Split definition',
  'triple-split': 'Triple split',
  'quadruple-split': 'Quadruple split',
};

export const CENTER_NAMES: Readonly<Record<Center, string>> = {
  head: 'Head',
  ajna: 'Ajna',
  throat: 'Throat',
  g: 'G center',
  heart: 'Heart',
  sacral: 'Sacral',
  spleen: 'Spleen',
  'solar-plexus': 'Solar plexus',
  root: 'Root',
};

export const HD_BODY_NAMES: Readonly<Record<HdBody, string>> = {
  sun: 'Sun',
  earth: 'Earth',
  moon: 'Moon',
  'north-node': 'North Node',
  'south-node': 'South Node',
  mercury: 'Mercury',
  venus: 'Venus',
  mars: 'Mars',
  jupiter: 'Jupiter',
  saturn: 'Saturn',
  uranus: 'Uranus',
  neptune: 'Neptune',
  pluto: 'Pluto',
};

export const GRAHA_NAMES: Readonly<Record<Graha, string>> = {
  sun: 'Sun',
  moon: 'Moon',
  mars: 'Mars',
  mercury: 'Mercury',
  jupiter: 'Jupiter',
  venus: 'Venus',
  saturn: 'Saturn',
  rahu: 'Rahu',
  ketu: 'Ketu',
};

export const GRAHA_SHORT: Readonly<Record<Graha, string>> = {
  sun: 'Su',
  moon: 'Mo',
  mars: 'Ma',
  mercury: 'Me',
  jupiter: 'Ju',
  venus: 'Ve',
  saturn: 'Sa',
  rahu: 'Ra',
  ketu: 'Ke',
};

/** The signs in zodiac order, Aries first. */
export const SIGN_ORDER = [
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces',
] as const satisfies readonly Sign[];

export const SIGN_NAMES: Readonly<Record<Sign, string>> = {
  aries: 'Aries',
  taurus: 'Taurus',
  gemini: 'Gemini',
  cancer: 'Cancer',
  leo: 'Leo',
  virgo: 'Virgo',
  libra: 'Libra',
  scorpio: 'Scorpio',
  sagittarius: 'Sagittarius',
  capricorn: 'Capricorn',
  aquarius: 'Aquarius',
  pisces: 'Pisces',
};

export function nakshatraName(nakshatra: string): string {
  return nakshatra
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export const DIGNITY_NAMES: Readonly<Record<Dignity, string>> = {
  exalted: 'exalted',
  debilitated: 'debilitated',
  moolatrikona: 'in its moolatrikona',
  own: 'in its own sign',
  friend: "in a friend's sign",
  neutral: 'in a neutral sign',
  enemy: "in an enemy's sign",
};

export const ELEMENT_NAMES: Readonly<Record<Element, string>> = {
  wood: 'Wood',
  fire: 'Fire',
  earth: 'Earth',
  metal: 'Metal',
  water: 'Water',
};

export const ELEMENTS: readonly Element[] = ['wood', 'fire', 'earth', 'metal', 'water'];

export const STEMS: Readonly<Record<Stem, { han: string; pinyin: string }>> = {
  jia: { han: '甲', pinyin: 'jiǎ' },
  yi: { han: '乙', pinyin: 'yǐ' },
  bing: { han: '丙', pinyin: 'bǐng' },
  ding: { han: '丁', pinyin: 'dīng' },
  wu: { han: '戊', pinyin: 'wù' },
  ji: { han: '己', pinyin: 'jǐ' },
  geng: { han: '庚', pinyin: 'gēng' },
  xin: { han: '辛', pinyin: 'xīn' },
  ren: { han: '壬', pinyin: 'rén' },
  gui: { han: '癸', pinyin: 'guǐ' },
};

export const BRANCHES: Readonly<Record<Branch, { han: string; pinyin: string; animal: string }>> = {
  zi: { han: '子', pinyin: 'zǐ', animal: 'Rat' },
  chou: { han: '丑', pinyin: 'chǒu', animal: 'Ox' },
  yin: { han: '寅', pinyin: 'yín', animal: 'Tiger' },
  mao: { han: '卯', pinyin: 'mǎo', animal: 'Rabbit' },
  chen: { han: '辰', pinyin: 'chén', animal: 'Dragon' },
  si: { han: '巳', pinyin: 'sì', animal: 'Snake' },
  wu: { han: '午', pinyin: 'wǔ', animal: 'Horse' },
  wei: { han: '未', pinyin: 'wèi', animal: 'Goat' },
  shen: { han: '申', pinyin: 'shēn', animal: 'Monkey' },
  you: { han: '酉', pinyin: 'yǒu', animal: 'Rooster' },
  xu: { han: '戌', pinyin: 'xū', animal: 'Dog' },
  hai: { han: '亥', pinyin: 'hài', animal: 'Pig' },
};

export const TEN_GOD_NAMES: Readonly<Record<TenGod, { han: string; english: string }>> = {
  'bi-jian': { han: '比肩', english: 'Friend' },
  'jie-cai': { han: '劫财', english: 'Rob Wealth' },
  'shi-shen': { han: '食神', english: 'Eating God' },
  'shang-guan': { han: '伤官', english: 'Hurting Officer' },
  'pian-cai': { han: '偏财', english: 'Indirect Wealth' },
  'zheng-cai': { han: '正财', english: 'Direct Wealth' },
  'qi-sha': { han: '七杀', english: 'Seven Killings' },
  'zheng-guan': { han: '正官', english: 'Direct Officer' },
  'pian-yin': { han: '偏印', english: 'Indirect Resource' },
  'zheng-yin': { han: '正印', english: 'Direct Resource' },
};

export const PILLAR_LABELS: Readonly<Record<PillarName, string>> = {
  year: 'Year pillar',
  month: 'Month pillar',
  day: 'Day pillar',
  hour: 'Hour pillar',
};

export function pillarName(stem: Stem, branch: Branch): string {
  return `${STEMS[stem].han}${BRANCHES[branch].han} ${STEMS[stem].pinyin} ${BRANCHES[branch].pinyin}`;
}
