/** Words that make a question one about a place, whatever else it asks. */
const PLACE_WORDS = [
  /\bmov(e|ing)\b(?!\s+(on|forward|past|beyond|through)\b)/,
  /\b(relocat|emigrat|immigrat)\w*/,
  /\bsettl(e|ing) (down )?(in|somewhere)\b/,
  /\b(city|cities|country|countries|town|hometown|abroad|overseas)\b/,
  /\bwhere\b.*\b(live|living|belong|settle|home|move|stay|in the world|on earth|suited)\b/,
  /\b(go|going|moving) (back )?home\b/,
];

/**
 * Whether a visitor's question sounds like one about where to live, so the menu can offer the map of their birth sky.
 * It is only ever an offer, so a miss costs a visitor nothing the menu doesn't already show, and a false alarm a line.
 */
export function asksAboutPlace(question: string): boolean {
  const words = question.toLowerCase();
  return PLACE_WORDS.some((pattern) => pattern.test(words));
}
