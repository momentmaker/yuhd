import { type Body, bodies, bodyNamed, equationOfTimeMinutes, julianDay, rev } from './astro.ts';

// ---- Jyotish

/** Lahiri ayanamsa, linear approximation (good to under an arcminute across 1900–2100). */
export const lahiriAyanamsa = (date: Date): number =>
  23.853 + ((julianDay(date) - 2_451_545) / 365.25) * (50.29 / 3600);

export interface Nakshatra {
  name: string;
  slug: string;
  ruler: string;
  deity: string;
  symbol: string;
}

const nak = (name: string, ruler: string, deity: string, symbol: string): Nakshatra => ({
  name,
  slug: name.toLowerCase().replace(/\s+/g, '-'),
  ruler,
  deity,
  symbol,
});

export const NAKSHATRAS: readonly Nakshatra[] = [
  nak('Ashwini', 'Ketu', 'the Ashvins, the twin horse-headed healers', "a horse's head"),
  nak('Bharani', 'Venus', 'Yama, keeper of the dead', 'a womb'),
  nak('Krittika', 'the Sun', 'Agni, the fire', 'a blade'),
  nak('Rohini', 'the Moon', 'Brahma, the creator', 'an ox cart'),
  nak('Mrigashira', 'Mars', "Soma, the Moon's nectar", "a deer's head"),
  nak('Ardra', 'Rahu', 'Rudra, the storm', 'a teardrop'),
  nak('Punarvasu', 'Jupiter', 'Aditi, mother of the gods', 'a quiver of arrows'),
  nak('Pushya', 'Saturn', 'Brihaspati, teacher of the gods', "a cow's udder"),
  nak('Ashlesha', 'Mercury', 'the Nagas, the serpents', 'a coiled serpent'),
  nak('Magha', 'Ketu', 'the Pitris, the ancestors', 'a throne'),
  nak('Purva Phalguni', 'Venus', 'Bhaga, god of delight', 'the front legs of a bed'),
  nak('Uttara Phalguni', 'the Sun', 'Aryaman, god of friendship', 'the back legs of a bed'),
  nak('Hasta', 'the Moon', 'Savitar, the Sun at work', 'a hand'),
  nak('Chitra', 'Mars', 'Vishvakarma, the divine craftsman', 'a bright jewel'),
  nak('Swati', 'Rahu', 'Vayu, the wind', 'a young shoot in the wind'),
  nak('Vishakha', 'Jupiter', 'Indra and Agni', 'a triumphal arch'),
  nak('Anuradha', 'Saturn', 'Mitra, god of alliances', 'a lotus'),
  nak('Jyeshtha', 'Mercury', 'Indra, chief of the gods', 'an earring'),
  nak('Mula', 'Ketu', 'Nirriti, goddess of dissolution', 'a bundle of roots'),
  nak('Purva Ashadha', 'Venus', 'Apas, the waters', 'a winnowing fan'),
  nak('Uttara Ashadha', 'the Sun', 'the Vishvedevas, the universal gods', "an elephant's tusk"),
  nak('Shravana', 'the Moon', 'Vishnu, the preserver', 'an ear'),
  nak('Dhanishta', 'Mars', 'the eight Vasus', 'a drum'),
  nak('Shatabhisha', 'Rahu', 'Varuna, lord of the waters', 'an empty circle'),
  nak('Purva Bhadrapada', 'Jupiter', 'Aja Ekapada, the one-footed goat', 'the front legs of a funeral cot'),
  nak('Uttara Bhadrapada', 'Saturn', 'Ahir Budhnya, the serpent of the deep', 'the back legs of a funeral cot'),
  nak('Revati', 'Mercury', 'Pushan, guardian of travelers', 'a fish'),
];

export const NAKSHATRA_SPAN = 360 / 27;

export function siderealLongitude(tropicalLon: number, date: Date): number {
  return rev(tropicalLon - lahiriAyanamsa(date));
}

export function nakshatraOf(tropicalLon: number, date: Date): { index: number; nakshatra: Nakshatra; pada: number } {
  const sidereal = siderealLongitude(tropicalLon, date);
  const index = Math.floor(sidereal / NAKSHATRA_SPAN);
  const nakshatra = NAKSHATRAS[index];
  if (!nakshatra) throw new Error(`Nakshatra index ${index} out of range`);
  const pada = Math.floor(((sidereal % NAKSHATRA_SPAN) / NAKSHATRA_SPAN) * 4) + 1;
  return { index, nakshatra, pada };
}

// ---- Human Design

/** The gates in zodiac order, starting with gate 17 at 3°52′30″ Aries (tropical). */
export const GATE_WHEEL: readonly number[] = [
  17, 21, 51, 42, 3, 27, 24, 2, 23, 8, 20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56, 31, 33, 7, 4, 29, 59, 40, 64, 47, 6,
  46, 18, 48, 57, 32, 50, 28, 44, 1, 43, 14, 34, 9, 5, 26, 11, 10, 58, 38, 54, 61, 60, 41, 19, 13, 49, 30, 55, 37, 63,
  22, 36, 25,
];
export const GATE_START = 3.875;
export const GATE_SPAN = 360 / 64;

/** The I Ching hexagram behind each gate, by number. */
export const HEXAGRAMS: readonly string[] = [
  'The Creative',
  'The Receptive',
  'Difficulty at the Beginning',
  'Youthful Folly',
  'Waiting',
  'Conflict',
  'The Army',
  'Holding Together',
  'Small Taming',
  'Treading',
  'Peace',
  'Standstill',
  'Fellowship',
  'Great Possession',
  'Modesty',
  'Enthusiasm',
  'Following',
  'Work on What Has Been Spoiled',
  'Approach',
  'Contemplation',
  'Biting Through',
  'Grace',
  'Splitting Apart',
  'Return',
  'Innocence',
  'Great Taming',
  'Nourishment',
  'Great Exceeding',
  'The Abysmal',
  'The Clinging',
  'Influence',
  'Duration',
  'Retreat',
  'Great Power',
  'Progress',
  'Darkening of the Light',
  'The Family',
  'Opposition',
  'Obstruction',
  'Deliverance',
  'Decrease',
  'Increase',
  'Breakthrough',
  'Coming to Meet',
  'Gathering Together',
  'Pushing Upward',
  'Oppression',
  'The Well',
  'Revolution',
  'The Cauldron',
  'The Arousing',
  'Keeping Still',
  'Development',
  'The Marrying Maiden',
  'Abundance',
  'The Wanderer',
  'The Gentle',
  'The Joyous',
  'Dispersion',
  'Limitation',
  'Inner Truth',
  'Small Exceeding',
  'After Completion',
  'Before Completion',
];

export function hexagramName(gate: number): string {
  const name = HEXAGRAMS[gate - 1];
  if (!name) throw new Error(`No hexagram for gate ${gate}`);
  return name;
}

export function gateOf(tropicalLon: number): { gate: number; line: number; name: string } {
  const position = rev(tropicalLon - GATE_START) / GATE_SPAN;
  const gate = GATE_WHEEL[Math.floor(position)];
  if (gate === undefined) throw new Error(`Gate position ${position} out of range`);
  return { gate, line: Math.floor((position % 1) * 6) + 1, name: hexagramName(gate) };
}

// ---- Solar terms

/** The 24 solar terms, each starting where the Sun reaches a multiple of 15°, from the March equinox. */
export const SOLAR_TERMS: readonly string[] = [
  'Spring Equinox',
  'Clear and Bright',
  'Grain Rain',
  'Start of Summer',
  'Grain Buds',
  'Grain in Ear',
  'Summer Solstice',
  'Minor Heat',
  'Major Heat',
  'Start of Autumn',
  'End of Heat',
  'White Dew',
  'Autumn Equinox',
  'Cold Dew',
  'Frost Descent',
  'Start of Winter',
  'Minor Snow',
  'Major Snow',
  'Winter Solstice',
  'Minor Cold',
  'Major Cold',
  'Start of Spring',
  'Rain Water',
  'Insects Waken',
];

export function solarTermOf(sunLon: number): string {
  const term = SOLAR_TERMS[Math.floor(rev(sunLon) / 15)];
  if (!term) throw new Error(`No solar term at ${sunLon}`);
  return term;
}

// ---- BaZi

export interface Stem {
  char: string;
  pinyin: string;
  element: 'Wood' | 'Fire' | 'Earth' | 'Metal' | 'Water';
  polarity: 'Yang' | 'Yin';
}

export interface Branch {
  char: string;
  pinyin: string;
  animal: string;
}

export const STEMS: readonly Stem[] = [
  { char: '甲', pinyin: 'jia', element: 'Wood', polarity: 'Yang' },
  { char: '乙', pinyin: 'yi', element: 'Wood', polarity: 'Yin' },
  { char: '丙', pinyin: 'bing', element: 'Fire', polarity: 'Yang' },
  { char: '丁', pinyin: 'ding', element: 'Fire', polarity: 'Yin' },
  { char: '戊', pinyin: 'wu', element: 'Earth', polarity: 'Yang' },
  { char: '己', pinyin: 'ji', element: 'Earth', polarity: 'Yin' },
  { char: '庚', pinyin: 'geng', element: 'Metal', polarity: 'Yang' },
  { char: '辛', pinyin: 'xin', element: 'Metal', polarity: 'Yin' },
  { char: '壬', pinyin: 'ren', element: 'Water', polarity: 'Yang' },
  { char: '癸', pinyin: 'gui', element: 'Water', polarity: 'Yin' },
];

export const BRANCHES: readonly Branch[] = [
  { char: '子', pinyin: 'zi', animal: 'Rat' },
  { char: '丑', pinyin: 'chou', animal: 'Ox' },
  { char: '寅', pinyin: 'yin', animal: 'Tiger' },
  { char: '卯', pinyin: 'mao', animal: 'Rabbit' },
  { char: '辰', pinyin: 'chen', animal: 'Dragon' },
  { char: '巳', pinyin: 'si', animal: 'Snake' },
  { char: '午', pinyin: 'wu', animal: 'Horse' },
  { char: '未', pinyin: 'wei', animal: 'Goat' },
  { char: '申', pinyin: 'shen', animal: 'Monkey' },
  { char: '酉', pinyin: 'you', animal: 'Rooster' },
  { char: '戌', pinyin: 'xu', animal: 'Dog' },
  { char: '亥', pinyin: 'hai', animal: 'Pig' },
];

export interface Pillar {
  stem: Stem;
  branch: Branch;
}

const mod = (n: number, m: number): number => ((n % m) + m) % m;

function pillar(stemIndex: number, branchIndex: number): Pillar {
  const stem = STEMS[mod(stemIndex, 10)];
  const branch = BRANCHES[mod(branchIndex, 12)];
  if (!stem || !branch) throw new Error('Pillar index out of range');
  return { stem, branch };
}

export const pillarChars = (p: Pillar): string => p.stem.char + p.branch.char;
export const pillarId = (p: Pillar): string => `${p.stem.pinyin}-${p.branch.pinyin}`;
export const pillarWords = (p: Pillar): string => `${p.stem.polarity} ${p.stem.element} ${p.branch.animal}`;

export interface FourPillars {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
  /** True solar time at the place, in hours, used for the day and hour. */
  solarHours: number;
}

const CHINA_OFFSET_MS = 8 * 3_600_000;

/**
 * Year and month follow the solar terms (read on China's clock, UTC+8); day and hour follow true solar
 * time at the place, and the day turns at 23:00.
 */
export function fourPillars(date: Date, lonDeg: number, sunLon = bodyNamed(bodies(date), 'Sun').lon): FourPillars {
  const china = new Date(date.getTime() + CHINA_OFFSET_MS);
  let year = china.getUTCFullYear();
  const beforeSpring = china.getUTCMonth() <= 1 && sunLon >= 270 && sunLon < 315;
  if (beforeSpring) year -= 1;
  const yearPillar = pillar(year - 4, year - 4);

  const monthBranch = mod(Math.floor(rev(sunLon - 315) / 30) + 2, 12);
  const firstMonthStem = (STEMS.indexOf(yearPillar.stem) % 5) * 2 + 2;
  const monthPillar = pillar(firstMonthStem + mod(monthBranch - 2, 12), monthBranch);

  const solarMs = date.getTime() + (lonDeg / 15) * 3_600_000 + equationOfTimeMinutes(date) * 60_000;
  const solar = new Date(solarMs);
  const solarHours = solar.getUTCHours() + solar.getUTCMinutes() / 60 + solar.getUTCSeconds() / 3600;
  const dayStartMs = Date.UTC(solar.getUTCFullYear(), solar.getUTCMonth(), solar.getUTCDate());
  const julianDayNumber = Math.floor(dayStartMs / 86_400_000) + 2_440_588 + (solarHours >= 23 ? 1 : 0);
  const dayIndex = mod(julianDayNumber - 11, 60);
  const dayPillar = pillar(dayIndex, dayIndex);

  const hourBranch = mod(Math.floor((solarHours + 1) / 2), 12);
  const hourPillar = pillar((STEMS.indexOf(dayPillar.stem) % 5) * 2 + hourBranch, hourBranch);

  return { year: yearPillar, month: monthPillar, day: dayPillar, hour: hourPillar, solarHours };
}

// ---- Readings of a moment

export interface Reading {
  tradition: 'jyotish' | 'human-design' | 'bazi';
  text: string;
  cite: string;
}

export interface MomentFacts {
  bodies: Body[];
  moon: { nakshatra: Nakshatra; pada: number; companions: string[] };
  sun: { gate: number; line: number; name: string };
  earth: { gate: number; line: number; name: string };
  pillars: FourPillars;
  solarTerm: string;
}

export function factsFor(date: Date, lonDeg: number): MomentFacts {
  const list = bodies(date);
  const sun = bodyNamed(list, 'Sun');
  const moon = bodyNamed(list, 'Moon');
  const moonNak = nakshatraOf(moon.lon, date);
  const companions = list
    .filter((b) => b.name !== 'Moon' && b.name !== 'Sun' && nakshatraOf(b.lon, date).index === moonNak.index)
    .map((b) => b.name);
  return {
    bodies: list,
    moon: { nakshatra: moonNak.nakshatra, pada: moonNak.pada, companions },
    sun: gateOf(sun.lon),
    earth: gateOf(sun.lon + 180),
    pillars: fourPillars(date, lonDeg, sun.lon),
    solarTerm: solarTermOf(sun.lon),
  };
}

const joinNames = (names: readonly string[]): string =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

export function readingsNow(f: MomentFacts): Reading[] {
  const n = f.moon.nakshatra;
  const company = f.moon.companions.length ? `, with ${joinNames(f.moon.companions)} beside it` : '';
  const d = f.pillars.day;
  const m = f.pillars.month;
  return [
    {
      tradition: 'jyotish',
      text: `The Moon is in ${n.name}${company}. ${capitalize(n.ruler)} rules this mansion; its symbol is ${n.symbol}.`,
      cite: `jy:moon:nakshatra:${n.slug}:${f.moon.pada}`,
    },
    {
      tradition: 'human-design',
      text: `The Sun is in gate ${f.sun.gate}, ${f.sun.name}, and the Earth in gate ${f.earth.gate}, ${f.earth.name}. Everyone shares this theme for about six days.`,
      cite: `hd:gate:${f.sun.gate}.${f.sun.line}`,
    },
    {
      tradition: 'bazi',
      text: `A ${pillarWords(d)} day, ${pillarChars(d)}, in the ${m.stem.element} ${m.branch.animal} month of ${f.solarTerm}. Today's master element is ${d.stem.element.toLowerCase()}.`,
      cite: `bz:pillar:day:${pillarId(d)}`,
    },
  ];
}

export function readingsBorn(f: MomentFacts): Reading[] {
  const n = f.moon.nakshatra;
  const d = f.pillars.day;
  return [
    {
      tradition: 'jyotish',
      text: `Your Moon was in ${n.name}, pada ${f.moon.pada}. ${capitalize(n.ruler)} rules it, so your first dasha period was ${n.ruler}'s.`,
      cite: `jy:moon:nakshatra:${n.slug}:${f.moon.pada}`,
    },
    {
      tradition: 'human-design',
      text: `Your Sun was in gate ${f.sun.gate}.${f.sun.line}, ${f.sun.name}, and your Earth in gate ${f.earth.gate}.${f.earth.line}, ${f.earth.name}.`,
      cite: `hd:personality:sun:${f.sun.gate}.${f.sun.line}`,
    },
    {
      tradition: 'bazi',
      text: `You were born on a ${pillarWords(d)} day, ${pillarChars(d)}. Your day master is ${d.stem.polarity.toLowerCase()} ${d.stem.element.toLowerCase()}, ${d.stem.char}.`,
      cite: `bz:day-master:${d.stem.pinyin}`,
    },
  ];
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
