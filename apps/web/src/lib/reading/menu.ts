export type TickId =
  | 'gifts'
  | 'shadow'
  | 'masks'
  | 'lineage'
  | 'love'
  | 'calling'
  | 'money'
  | 'energy'
  | 'decide'
  | 'chapter'
  | 'year'
  | 'turning'
  | 'purpose'
  | 'learn'
  | 'need'
  | 'rest';
export type Voice = 'gentle' | 'straight' | 'poetic';
/** What the prompt asks of a tick: its name on the menu, its question, and the chart factors it reads. */
export type Tick = { id: TickId; label: string; question: string; reads: string };
/** A place a visitor named: where they live, or one they wonder about. */
export type PlaceRef = { name: string; label: string; lat: number; lon: number };
export type RequestPlaces = { home: PlaceRef | null; wonder: PlaceRef[] };
export type ReadingRequest = {
  ticks: TickId[];
  voice: Voice;
  question: string;
  child: boolean;
  /** The places "Where you belong" reads, set only with that question. */
  places?: RequestPlaces;
};

export const MAX_TICKS = 3;
export const QUESTION_MAX = 500;
/** A person younger than this, in whole years on the prompt's date, gets child mode (spec §3.2). */
export const CHILD_UNDER = 16;

type AdultTickId = Exclude<TickId, 'learn' | 'need' | 'rest'>;
type AdultTick = Tick & { id: AdultTickId };

/** The overview's reading menu (§4.3), without "Where you belong" (v1.1). */
const ADULT: readonly AdultTick[] = [
  {
    id: 'gifts',
    label: 'Your gifts',
    question: "What comes so naturally you don't count it?",
    reads:
      'Human Design: the defined channels. Jyotish: the grahas in their best dignity (exalted, moolatrikona or own sign) and the lord of the ascendant. BaZi: the day master and the strongest element.',
  },
  {
    id: 'shadow',
    label: 'The shadow',
    question: 'What pattern keeps tripping you, and what is its hidden gift?',
    reads:
      "Human Design: the not-self theme of the type. Jyotish: Rahu and Ketu, and the 8th and 12th houses. BaZi: the chart's clashes.",
  },
  {
    id: 'masks',
    label: 'The masks',
    question: 'Who do you become around others, and why does it drain you?',
    reads:
      'Human Design: the open centers. Jyotish: the Moon and the 7th house. BaZi: the companion stars (Friend and Rob Wealth).',
  },
  {
    id: 'lineage',
    label: 'Lineage',
    question: 'What did you inherit from your family line?',
    reads: 'BaZi: the year and month pillars. Jyotish: the 4th and 9th houses.',
  },
  {
    id: 'love',
    label: 'How you love',
    question: 'What do you need, what do you offer, and who are you drawn to?',
    reads:
      'Jyotish: Venus, the 7th house and the D9. BaZi: the spouse palace (the day branch). Human Design: the emotional wave, if the Solar Plexus is defined.',
  },
  {
    id: 'calling',
    label: 'Calling',
    question: 'What work are you built for, and how should you do it?',
    reads:
      'Human Design: the type and strategy. Jyotish: the 10th house and the D10. BaZi: the output and officer stars (Eating God, Hurting Officer, Seven Killings, Direct Officer).',
  },
  {
    id: 'money',
    label: 'Money and flow',
    question: 'How do resources move through you, and where do they leak?',
    reads: 'Jyotish: the 2nd and 11th houses. BaZi: the wealth element. Human Design: the Heart center.',
  },
  {
    id: 'energy',
    label: 'Energy and rest',
    question: 'How does your energy work, and what burns you out?',
    reads:
      'Human Design: the Sacral center and the definition. BaZi: the element balance. Speak of energy only, never of health or the body as a medical matter.',
  },
  {
    id: 'decide',
    label: 'How you decide',
    question: 'How are you built to choose well?',
    reads: "Human Design: the authority. Jyotish: the Moon and Mercury. BaZi: the day master's strength.",
  },
  {
    id: 'chapter',
    label: 'This chapter',
    question: 'Why does now feel like this, and what is this season for?',
    reads: "Jyotish: the current maha and antar dasha. BaZi: the current luck pillar and this year's pillar.",
  },
  {
    id: 'year',
    label: 'The year ahead',
    question: 'What opens in the next 12 months, and what asks for care?',
    reads:
      "Jyotish: the dasha changes and the transits in the next 12 months, and the dates Jupiter or Saturn reach this chart's own points. BaZi: the next year pillar.",
  },
  {
    id: 'turning',
    label: 'Turning points',
    question: 'Which big shifts are behind you, and which are ahead?',
    reads:
      'Jyotish: the maha dasha changes. BaZi: the luck pillar changes. The sky: the Saturn returns and the Uranus opposition.',
  },
  {
    id: 'purpose',
    label: 'Purpose',
    question: 'What does your life seem oriented toward?',
    reads: 'Human Design: the incarnation cross. Jyotish: the Rahu and Ketu axis. BaZi: the favorable element.',
  },
];

type ChildWording = { label: string; question: string; becomes?: { id: TickId; reads: string } };

/** Child mode's wording, about "them", and the three ticks that take love's, money's and energy's places (spec §3.2). */
const CHILD: Readonly<Record<AdultTickId, ChildWording>> = {
  gifts: { label: 'Their gifts', question: "What comes so naturally to them that they don't count it?" },
  shadow: { label: 'The shadow', question: 'What pattern keeps tripping them, and what is its hidden gift?' },
  masks: { label: 'The masks', question: 'Who do they become around others, and why does it drain them?' },
  lineage: { label: 'Lineage', question: 'What did they inherit from your family line?' },
  love: {
    label: 'How they learn',
    question: 'How do they take things in, and what helps it stick?',
    becomes: {
      id: 'learn',
      reads:
        'Human Design: the profile lines, and the Ajna and Head centers. Jyotish: Mercury, and the 4th and 5th houses. BaZi: the resource stars (Direct Resource and Indirect Resource).',
    },
  },
  calling: { label: 'Calling', question: 'What work might they grow into, and how will they do it best?' },
  money: {
    label: 'What they need from you',
    question: 'What helps them feel safe and seen?',
    becomes: {
      id: 'need',
      reads:
        "Human Design: the authority and the open centers. Jyotish: the Moon and the 4th house. BaZi: the month pillar (the parents' palace) and the favorable element.",
    },
  },
  energy: {
    label: 'How they rest',
    question: 'How does their energy work, and what wears them out?',
    becomes: {
      id: 'rest',
      reads:
        'Human Design: the Sacral center and the definition. BaZi: the element balance. Speak of energy only, never of health or the body as a medical matter.',
    },
  },
  decide: { label: 'How they decide', question: 'How are they built to choose well?' },
  chapter: { label: 'This chapter', question: 'Why does now feel like this for them, and what is this season for?' },
  year: { label: 'The year ahead', question: 'What opens for them in the next 12 months, and what asks for care?' },
  turning: { label: 'Turning points', question: 'Which big shifts are behind them, and which are ahead?' },
  purpose: { label: 'Purpose', question: 'What does their life seem oriented toward?' },
};

const CHILD_TICKS: readonly Tick[] = ADULT.map((tick) => {
  const child = CHILD[tick.id];
  return {
    id: child.becomes?.id ?? tick.id,
    label: child.label,
    question: child.question,
    reads: child.becomes?.reads ?? tick.reads,
  };
});

/** The menu in its order: an adult's, or a parent's about their child. */
export function ticksFor(child: boolean): readonly Tick[] {
  return child ? CHILD_TICKS : ADULT;
}

export const VOICES: Readonly<Record<Voice, { label: string; prompt: string }>> = {
  gentle: {
    label: 'Gentle',
    prompt:
      'Warm and unhurried. Name hard things kindly and without flinching. End each section on a sentence the reader can carry with them, in fresh words each time, with no label in front of it.',
  },
  straight: {
    label: 'Straight talk',
    prompt:
      "Plain and direct, like a friend who won't flatter. Say the hard parts clearly, never harshly, and leave out the cushioning.",
  },
  poetic: {
    label: 'Poetic',
    prompt:
      'Lyrical and full of images, with every image resting on a cited fact. Keep each sentence clear enough to follow on a first reading.',
  },
};

const TICK_IDS: ReadonlySet<string> = new Set([...ADULT, ...CHILD_TICKS].map((tick) => tick.id));

export function isTickId(value: unknown): value is TickId {
  return typeof value === 'string' && TICK_IDS.has(value);
}

export function isVoice(value: unknown): value is Voice {
  return typeof value === 'string' && Object.hasOwn(VOICES, value);
}

/** Whole years from a local birth date to a local date, both YYYY-MM-DD: a birthday counts from its own day. */
export function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

export function isChild(birthDate: string, today: string): boolean {
  return ageOn(birthDate, today) < CHILD_UNDER;
}

/** The local date, YYYY-MM-DD, at this moment in a time zone: built from its parts, never from a locale's format. */
export function localDate(now: Date, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Why the request can't be made into a prompt, in words for the page; null when it can. */
export function requestProblem(request: ReadingRequest): string | null {
  const allowed = new Set(ticksFor(request.child).map((tick) => tick.id));
  if (request.ticks.length > MAX_TICKS) return `Choose at most ${MAX_TICKS}.`;
  if (new Set(request.ticks).size !== request.ticks.length) return 'Each one can be chosen once.';
  if (request.ticks.some((id) => !allowed.has(id))) return "That choice isn't on this menu.";
  if (request.question.trim().length > QUESTION_MAX)
    return `Keep your question to ${QUESTION_MAX} characters or fewer.`;
  if (!Object.hasOwn(VOICES, request.voice)) return 'Choose a voice.';
  return null;
}
