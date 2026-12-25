export const HD_BODIES = [
  'sun',
  'earth',
  'moon',
  'north-node',
  'south-node',
  'mercury',
  'venus',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
] as const;

export const CENTERS = ['head', 'ajna', 'throat', 'g', 'heart', 'sacral', 'spleen', 'solar-plexus', 'root'] as const;

export const HD_TYPES = ['generator', 'manifesting-generator', 'projector', 'manifestor', 'reflector'] as const;

export const HD_AUTHORITIES = [
  'emotional',
  'sacral',
  'splenic',
  'ego-manifested',
  'ego-projected',
  'self-projected',
  'mental',
  'lunar',
] as const;

export const HD_DEFINITIONS = ['none', 'single', 'split', 'triple-split', 'quadruple-split'] as const;

export const SIGNS = [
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
] as const;

export const NAKSHATRAS = [
  'ashwini',
  'bharani',
  'krittika',
  'rohini',
  'mrigashira',
  'ardra',
  'punarvasu',
  'pushya',
  'ashlesha',
  'magha',
  'purva-phalguni',
  'uttara-phalguni',
  'hasta',
  'chitra',
  'swati',
  'vishakha',
  'anuradha',
  'jyeshtha',
  'mula',
  'purva-ashadha',
  'uttara-ashadha',
  'shravana',
  'dhanishta',
  'shatabhisha',
  'purva-bhadrapada',
  'uttara-bhadrapada',
  'revati',
] as const;

export const GRAHAS = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'] as const;

export const DIGNITIES = ['exalted', 'debilitated', 'moolatrikona', 'own', 'friend', 'neutral', 'enemy'] as const;

export const STEMS = ['jia', 'yi', 'bing', 'ding', 'wu', 'ji', 'geng', 'xin', 'ren', 'gui'] as const;

export const BRANCHES = ['zi', 'chou', 'yin', 'mao', 'chen', 'si', 'wu', 'wei', 'shen', 'you', 'xu', 'hai'] as const;

export const BAZI_ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water'] as const;

export const TEN_GODS = [
  'bi-jian',
  'jie-cai',
  'shi-shen',
  'shang-guan',
  'pian-cai',
  'zheng-cai',
  'qi-sha',
  'zheng-guan',
  'pian-yin',
  'zheng-yin',
] as const;

export const STRENGTHS = ['strong', 'balanced', 'weak'] as const;

export const PILLARS = ['year', 'month', 'day', 'hour'] as const;

/** The 36 channels of Human Design, by their two gates (adapted from natalengine 1.6.1's channel list, MIT; see hd/vendor/mechanics.ts). */
export const HD_CHANNELS: readonly (readonly [number, number])[] = [
  [1, 8],
  [2, 14],
  [3, 60],
  [4, 63],
  [5, 15],
  [6, 59],
  [7, 31],
  [9, 52],
  [10, 20],
  [10, 34],
  [10, 57],
  [11, 56],
  [12, 22],
  [13, 33],
  [16, 48],
  [17, 62],
  [18, 58],
  [19, 49],
  [20, 34],
  [20, 57],
  [21, 45],
  [23, 43],
  [24, 61],
  [25, 51],
  [26, 44],
  [27, 50],
  [28, 38],
  [29, 46],
  [30, 41],
  [32, 54],
  [34, 57],
  [35, 36],
  [37, 40],
  [39, 55],
  [42, 53],
  [47, 64],
];

/** The seven bodies whose places over the Earth a reading may cite, as `sky:strong:<body>` and its kin. */
export const EARTH_BODIES = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'] as const;
