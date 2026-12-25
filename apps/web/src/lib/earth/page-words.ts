import { SIGN_NAMES } from '../chart/names.ts';
import type { Belonging, BelongingPlace, StrongLine } from './belonging.ts';
import {
  ANGLE_WORDS,
  bandKm,
  earthBodyName,
  kmWords,
  LINE_FOR,
  listed,
  PLACE_ROLE,
  TOWARD_WORDS,
} from './line-words.ts';
import { skyThere } from './sky-there.ts';
import type { EarthBody } from './strong-lines.ts';

/** What the globe and its list say on the page, from the same facts the prompt gives a model. */
type Clocked = { name: string; timeZone: string };

const upper = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
/** Browsers part the hour from its AM or PM with different spaces; here a line never breaks between them. */
const clock = (at: Date, timeZone: string): string =>
  at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone }).replace(/\s/gu, '\u00a0');
const about = (belonging: Belonging): string => (belonging.sure === 'exact' ? '' : 'about ');

export function globeCaption(belonging: Belonging, at: Date, born: Clocked): string {
  if (belonging.sure === 'day') return 'the earth on the day you were born, its hour not certain';
  return `the earth as you were born, ${about(belonging)}${clock(at, born.timeZone)} in ${born.name}`;
}

export const standingCaption = (belonging: Belonging, at: Date, place: Clocked): string =>
  `${place.name}, ${about(belonging)}${clock(at, place.timeZone)}, the moment you were born`;

export function globeWords(belonging: Belonging, selected: EarthBody | null): string {
  if (belonging.sure === 'day') {
    return 'Without a birth time known within 15 minutes there are no lines: the Earth kept turning under all seven. What stays is the latitude each one passed straight over.';
  }
  const line = belonging.lines.find(({ body }) => body === selected);
  if (line) {
    const where = belonging.sure === 'range' ? 'somewhere in this band' : 'everywhere on this line';
    const above = line.above ? ` It stood straight above ${line.above.name}.` : '';
    return `${upper(earthBodyName(line.body))} was ${ANGLE_WORDS[line.angle]} ${where}, where Jyotish counts it strongest: for ${LINE_FOR[line.body]}.${above}`;
  }
  if (belonging.sure === 'range') {
    return `The range of your birth time moves every line by up to ${bandKm(belonging)} each way, so each is drawn as wide as that. A city is called close only where the whole band is.`;
  }
  return 'Seven lines: where each planet stood at its strongest as you were born. Choose one, or turn the Earth.';
}

export function lineCitiesWords(line: StrongLine, belonging: Belonging): string {
  if (line.cities.length === 0) {
    return line.nearest
      ? `Far from large cities. The nearest is ${line.nearest.name}, ${kmWords(line.nearest.km)} away.`
      : 'No large city is close through the whole of its band.';
  }
  const agreeing = line.cities.filter((city) => city.agrees).map((city) => city.name);
  const both =
    agreeing.length > 0 && belonging.direction
      ? `. ${listed(agreeing)} also ${agreeing.length > 1 ? 'lie' : 'lies'} ${TOWARD_WORDS[belonging.direction.toward]}, your BaZi direction: two traditions point the same way`
      : '';
  return `${listed(line.cities.map((city) => city.name))}${both}`;
}

function yearsOf({ earliestUtc, latestUtc }: NonNullable<StrongLine['chapterUntil']>): string {
  const [from, to] = [new Date(earliestUtc).getUTCFullYear(), new Date(latestUtc).getUTCFullYear()];
  return from === to ? String(from) : `${from} or ${to}`;
}

/** Why a line comes first: it is the ruling planet's, the current chapter's, or both. */
export function lineTag(line: StrongLine): string | null {
  const chapter = line.chapterUntil ? `your chapter until ${yearsOf(line.chapterUntil)}` : null;
  if (!line.ruler) return chapter;
  return chapter ? `your ruling planet, and ${chapter}` : 'your ruling planet';
}

export function placeWords(place: BelongingPlace, belonging: Belonging): string {
  const rising = place.rising ? `${SIGN_NAMES[place.rising]} rising.` : 'Its rising sign depends on the birth time.';
  const possessive = (body: EarthBody): string => `${earthBodyName(body)}'s line`;
  const [only] = place.close;
  const lines =
    place.close.length > 1
      ? ` Close to the strong lines of ${listed(place.close.map(earthBodyName))}.`
      : only
        ? ` Close to ${possessive(only)}, for ${LINE_FOR[only]}.`
        : place.nearest
          ? ` No strong line is close: ${possessive(place.nearest.body)} is nearest, ${kmWords(place.nearest.km)} away.`
          : '';
  const both =
    place.agrees && belonging.direction
      ? ` It also lies ${TOWARD_WORDS[belonging.direction.toward]} of your birthplace, your BaZi direction: two traditions point the same way.`
      : '';
  return `${PLACE_ROLE[place.slot]}. ${rising}${lines}${both}`;
}

/** What BaZi says of where to be, on the page. */
export function directionWords(belonging: Belonging): string {
  const { direction } = belonging;
  if (!direction) return 'gives a direction from the favorable element, and yours depends on the birth time.';
  if (direction.toward === 'center') {
    return 'points home: your favorable element is earth, the center, so it reads as staying near where you began.';
  }
  return `points ${TOWARD_WORDS[direction.toward]} from your birthplace, the way of ${direction.element}, your favorable element. The compass is tradition; choosing where to live by it is later practice.`;
}

/** The sky a place would have given at the birth: what stood over it, and the sign that was rising. */
export function skyWords(place: BelongingPlace, belonging: Belonging): string {
  const { up, down, edge } = skyThere(belonging.lines, belonging.sweepDeg, place);
  const names = (bodies: readonly EarthBody[]): string => upper(listed(bodies.map(earthBodyName)));
  const verb = (bodies: readonly EarthBody[]): string => (bodies.length > 1 ? 'were' : 'was');
  return [
    up.length > 0 ? `${names(up)} stood over ${place.name}.` : `None of the seven stood over ${place.name}.`,
    edge.length > 0 ? `${names(edge)} ${verb(edge)} on the horizon.` : '',
    down.length > 0 ? `${names(down)} ${verb(down)} below the horizon.` : '',
    place.rising ? `In Jyotish, ${SIGN_NAMES[place.rising]} was rising.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
