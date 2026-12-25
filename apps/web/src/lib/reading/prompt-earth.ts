import { GRAHA_NAMES, SIGN_NAMES } from '../chart/names.ts';
import type { Belonging, BelongingPlace, StrongLine } from '../earth/belonging.ts';
import { bandKm, earthBodyName, kmWords, LINE_FOR, lineName, listed, TOWARD_WORDS } from '../earth/line-words.ts';
import { BY_CHANCE, type LivedStay, linelessChapters, matchOf, yearsOf } from '../earth/lived.ts';
import { CLOSE_KM } from '../earth/strong-lines.ts';

const HEADING = 'The birth sky over the Earth';
const ROLE: Readonly<Record<BelongingPlace['slot'], string>> = {
  born: 'where they were born',
  home: 'where they live',
  one: 'a place they wonder about',
  two: 'a place they wonder about',
  three: 'a place they wonder about',
};
/** Plain spaces in a prompt: a no-break one is for a page's line ends. */
const plain = (text: string): string => text.replaceAll('\u00a0', ' ');
const possessive = (name: string): string => `${name}'s`;
const monthOf = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });

function untilWords({ earliestUtc, latestUtc }: NonNullable<StrongLine['chapterUntil']>): string {
  const [from, to] = [monthOf(earliestUtc), monthOf(latestUtc)];
  return from === to ? to : `some time from ${from} to ${to}`;
}

function lineFact(line: StrongLine, belonging: Belonging): string {
  const leads = [
    ...(line.ruler ? ['the ruling planet, lord of the ascendant'] : []),
    ...(line.chapterUntil ? [`the planet of their current chapter, until ${untilWords(line.chapterUntil)}`] : []),
  ];
  const fact = `${lineName(line)}, for ${LINE_FOR[line.body]}${leads.length > 0 ? `; ${leads.join(' and ')}` : ''}`;
  const agreeing = line.cities.filter((city) => city.agrees).map((city) => city.name);
  const after = [
    line.cities.length > 0 ? `Close to ${listed(line.cities.map((city) => city.name))}.` : '',
    line.nearest
      ? `No large city is close: the nearest is ${line.nearest.name}, ${kmWords(line.nearest.km)} away.`
      : '',
    agreeing.length > 0 && belonging.direction
      ? `BaZi's direction, ${TOWARD_WORDS[belonging.direction.toward]}, agrees for ${listed(agreeing)}.`
      : '',
  ].filter(Boolean);
  return `- ${fact} ⟦sky:strong:${line.body}⟧ ${after.join(' ')}`.trimEnd();
}

function placeFacts(place: BelongingPlace, belonging: Belonging): string[] {
  const rising = place.rising
    ? `${SIGN_NAMES[place.rising]} rising ⟦jy:rising-at:${place.slot}:${place.rising}⟧`
    : 'the rising sign there depends on the birth time.';
  const far =
    place.close.length === 0 && place.nearest
      ? ` No strong line is close: the nearest is ${possessive(earthBodyName(place.nearest.body))}, ${kmWords(place.nearest.km)} away.`
      : '';
  const from = place.toward ? ` The shortest way there from the birthplace sets out ${place.toward}.` : '';
  return [
    `- ${place.name}, ${ROLE[place.slot]}: ${rising}${far}${from}`,
    ...place.close.map(
      (body) =>
        `- ${place.name} is close to ${possessive(earthBodyName(body))} strong line ⟦sky:near:${place.slot}:${body}⟧${
          place.agrees && belonging.direction
            ? ` BaZi's direction, ${TOWARD_WORDS[belonging.direction.toward]}, agrees.`
            : ''
        }`,
    ),
  ];
}

function sureness(belonging: Belonging): string {
  if (belonging.sure === 'day')
    return "The birth time isn't known closely enough, so no line can be placed: the Earth turned under all seven bodies through that range. Say so in a sentence, and read what is left.";
  if (belonging.sure === 'range')
    return `The birth time is known only within 15 minutes, so each line is a band reaching up to ${bandKm(belonging)} either way at the equator. A place is called close only where that holds for the whole band.`;
  return `Close means within ${CLOSE_KM} km. About one large city in twelve is that close to one of a person's seven lines, so don't make a wonder of it.`;
}

function stayFact(stay: LivedStay): string {
  const lords = stay.chapters.map((lord) => GRAHA_NAMES[lord]);
  const chapter =
    lords.length === 0
      ? ''
      : lords.length === 1
        ? `, in their ${lords[0]} chapter`
        : `, across their ${listed(lords)} chapters`;
  const close = stay.close.map(({ body }) => earthBodyName(body));
  const line =
    close.length === 0
      ? ''
      : close.length === 1
        ? `, close to ${possessive(close[0] ?? '')} strong line`
        : `, close to the strong lines of ${listed(close)}`;
  const tags = [
    ...stay.close.map(({ body }) => `⟦sky:near:${stay.slot}:${body}⟧`),
    ...stay.chapters.map((lord) => `⟦jy:dasha:${lord}⟧`),
  ];
  const match = matchOf(stay);
  const lineless = linelessChapters(stay).map((lord) => GRAHA_NAMES[lord]);
  const after = [
    match ? `The line and the chapter belong to the same planet, ${earthBodyName(match.body)}: the rarer match.` : '',
    stay.nearest
      ? `No strong line is close: the nearest is ${possessive(earthBodyName(stay.nearest.body))}, ${kmWords(stay.nearest.km)} away.`
      : close.length === 0
        ? 'No strong line is close through the whole range of the birth time.'
        : '',
    lineless.length > 0
      ? `${listed(lineless)} ${lineless.length > 1 ? 'have no lines' : 'has no line'}, so no such match can be.`
      : '',
  ].filter(Boolean);
  return `- ${[`${stay.name}, ${yearsOf(stay)}${chapter}${line}`, ...tags, ...after].join(' ')}`;
}

/** Where they have lived, in the order they lived there, for the reading to look back at with them. */
function livedSection({ sure, lived, places }: Belonging): string[] {
  if (!lived) return [];
  const { stays, felt } = lived;
  const odds = sure === 'exact' ? BY_CHANCE[stays.length - 1] : undefined;
  const named = [...places, ...stays].find((at) => at.slot === felt);
  return [
    `### ${HEADING}: where they have lived`,
    '',
    `They are the one who can say whether any of this fits.${
      odds
        ? ` By chance alone, about ${odds.some} in 100 lives with ${stays.length} past place${stays.length === 1 ? '' : 's'} have one close to some strong line, and about ${odds.chapter} in 100 have one close to the line of a chapter lived through there.`
        : ''
    }`,
    '',
    ...[...stays].sort((a, b) => a.from - b.from || a.to - b.to).map(stayFact),
    ...(named ? [`- Of all their places, they say ${named.name} felt most like home.`] : []),
    '',
  ];
}

/** The seven strong lines and the visitor's places, for "Where you belong", each fact with its tag. */
export function earthSection(belonging: Belonging): string[] {
  const { lines, places, direction } = belonging;
  const above = lines.filter((line) => line.above !== null);
  const text = [
    `### ${HEADING}`,
    '',
    'At the moment of birth each body was at its highest along one line across the Earth, at its lowest along another, and rising and setting along two more. Jyotish counts each strongest at one of the four (dig bala, directional strength), so each person has seven strong lines. The rule is classical and is about a birth chart; reading places by it is a modern practice. Read a line as a way of seeing a place, never as a verdict on it.',
    '',
    sureness(belonging),
    '',
    ...lines.map((line) => lineFact(line, belonging)),
    ...above.map(
      (line) =>
        `- ${lineName(line).split(' ')[0]} stood straight above ${line.above?.name} ⟦sky:overhead:${line.body}⟧`,
    ),
    '',
    `### ${HEADING}: their places`,
    '',
    ...places.flatMap((place) => placeFacts(place, belonging)),
    direction
      ? `- BaZi's direction, for the favorable element, ${direction.element}: ${TOWARD_WORDS[direction.toward]} ⟦bz:direction:${direction.toward}⟧ ${
          direction.toward === 'center'
            ? 'Earth is the center, so it reads as staying near where they began.'
            : 'It is measured from the birthplace. The compass is tradition; choosing where to live by it is later practice.'
        }`
      : "- BaZi's direction: the favorable element depends on the birth time.",
    '- Human Design says nothing about place: the chart is the same wherever a person is born. Say so in one sentence at most.',
    '',
    ...livedSection(belonging),
  ];
  return text.map(plain);
}

/** The rules "Where you belong" adds: a place is described, never recommended. */
export const EARTH_RULES: readonly string[] = [
  '- Never tell them to move, to stay or to avoid a place, and never rank places or call one the best. Say what the traditions describe there, and leave the choice with them.',
  "- Never make a claim about a place's safety, politics, health, cost or people.",
  '- When no strong line is close to a place, say so plainly. Never stretch a distant line to reach it.',
];
/** What places lived in add to the rules: the reading looks back and asks, and never explains a life. */
export const LIVED_RULES: readonly string[] = [
  '- Of the places they have lived in, say what the tradition links to the line and the chapter, then ask whether it fits what they remember. Never say or guess what happened to them there, never explain a hard time by a line or a chapter, and never call a place a mistake.',
  '- Lead with a place whose line and chapter belong to the same planet, if there is one. A line that is only near a place they lived in is common: say it lightly. If the place that felt most like home has no strong line near it, say so plainly.',
];
/** Said with the question when they named places they have lived in. */
export const LOOK_BACK = ' Then look back, in a short passage, at the places they have lived in.';
/** What the question reads when the page couldn't work the lines out, in place of lines and signs that aren't there. */
export const READS_WITHOUT_EARTH =
  "Jyotish: the lord of the ascendant. BaZi: the favorable element. The lines of their birth sky and the sign each place would have given couldn't be worked out this time: say so in a line, and name no line, sign or direction for any place.";
