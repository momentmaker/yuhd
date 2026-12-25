import type { FactKind } from '../lib/chart/facts.ts';
import type { NowKind } from '../lib/chart/now.ts';

/** The kinds of fact a reading can cite: the chart page's rows, its now strip, and a few only a reading names. */
export type WhatKind =
  | FactKind
  | NowKind
  | 'jy-lord'
  | 'jy-transit'
  | 'jy-contact'
  | 'jy-rising-at'
  | 'bz-ten-god'
  | 'bz-hidden'
  | 'bz-direction'
  | 'sky-strong'
  | 'sky-near'
  | 'sky-overhead';

/** One plain line per kind of fact: what it is, not what it means for you (that is a meaning, part 3c). */
export const WHAT_THIS_IS: Readonly<Record<WhatKind, string>> = {
  'hd-type':
    'Your type is the broad way you meet the world in Human Design. Each type comes with a strategy for making choices.',
  'hd-authority':
    "Authority is how you're built to decide: the inner signal Human Design says to trust when a choice is yours.",
  'hd-profile':
    'Your profile is a pair of line numbers, one from the Sun at your birth and one from the Sun about three months before.',
  'hd-definition':
    'Definition says how your defined centers connect: all in one piece, or in separate groups that other people bridge.',
  'hd-center':
    'Human Design draws nine centers. Each one is defined or open, depending on which channels your chart completes.',
  'hd-channel': 'A channel joins two centers. It is complete when both of its gates are active in your chart.',
  'hd-cross': 'Your incarnation cross is the four gates of your Sun and Earth, at birth and about three months before.',
  'hd-activation':
    'Each body at your birth, and about three months before it, stands in one of 64 gates and one of its six lines.',
  'jy-ascendant':
    'The ascendant is the sign rising in the east at the moment you were born. Jyotish counts your houses from it.',
  'jy-graha':
    'Jyotish reads nine grahas: seven planets and the two lunar nodes, Rahu and Ketu. Each sits in a sign, a nakshatra and a house.',
  'jy-varga':
    'Divisional charts split each sign into equal parts and place each graha again by those parts. The D9 splits a sign into nine, the D10 into ten.',
  'bz-pillar':
    'BaZi turns the year, month, day and hour of your birth into four pillars, each one heavenly stem over one earthly branch.',
  'bz-day-master':
    "The stem of your day pillar is your day master, BaZi's picture of you. Everything else in the chart is read against it.",
  'bz-strength':
    'Strength weighs how much of your chart supports your day master against how much drains or checks it.',
  'bz-balance': 'The five elements, counted across your pillars and the stems hidden in their branches.',
  'bz-favorable': 'The favorable element is the one that would bring your chart closest to balance.',
  'bz-clash': 'A clash is two branches in your chart that stand opposite each other in the cycle of twelve.',
  'bz-luck':
    'Luck pillars are ten-year chapters after your birth. Which way they run depends on your year stem and your sex.',
  'jy-maha':
    'Vimshottari dashas divide a life into periods ruled by the nine grahas. The maha dasha is the long chapter you are in now.',
  'jy-antar': 'Each maha dasha holds nine shorter antar dashas, one for each graha, in a fixed order.',
  'jy-pratyantar': 'Each antar dasha divides again into pratyantar dashas, a few weeks to a few months long.',
  'bz-luck-now': 'The ten-year luck pillar you are in now, read against your four birth pillars.',
  'bz-annual': 'Every year has its own pillar too, read against your chart and your current luck pillar.',
  'jy-lord':
    "Each house is ruled by the graha that rules its sign. That graha is the house's lord, and Jyotish reads the house through it.",
  'jy-transit':
    'A transit is where a graha moves through the sky now, counted from your ascendant and your Moon. Jupiter and Saturn move slowly, so theirs last months or years.',
  'jy-contact':
    'A contact is a day when Jupiter or Saturn reaches the exact place of a point in your birth chart, or comes back to its own: a return.',
  'bz-ten-god':
    'Each stem in your chart stands to your day master as one of ten gods: a peer, an output, wealth, an authority or a resource.',
  'bz-hidden':
    'Each earthly branch holds one to three stems inside it. BaZi reads these hidden stems beside the ones on top.',
  'sky-turning':
    'Turning points are dates when a long period changes, or when a slow planet returns to, or reaches the point opposite, where it stood at your birth.',
  'jy-rising-at':
    'The sign that was on the eastern horizon at that place at the moment of your birth. It changes with place, so each city would have given you its own.',
  'bz-direction':
    "Each of BaZi's five elements has a direction, and earth has the center. The direction of your favorable element is measured from where you were born.",
  'sky-strong':
    'A strong line runs through every place where a planet stood, as you were born, at the point of the sky where Jyotish counts it strongest.',
  'sky-near':
    'Close to a strong line means within 200 km of it. About one large city in twelve is that close to one of yours.',
  'sky-overhead':
    'The place a planet stood straight above at the moment of your birth. There is one such place on Earth for each.',
};
