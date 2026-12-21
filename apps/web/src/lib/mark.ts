/**
 * The mark: ゆ drawn with the sky's lines. A stem on the east, the Sun's day as a loop rising from it, the meridian
 * through the loop, and the Sun (Ember) at noon where the two cross. Constructed in docs/design/logo-yu/sketch.html
 * (variant C, and its small cut D for favicons); the paths below are that construction, rounded.
 */

/** The box the mark is drawn in, stroke included. */
export const MARK_VIEW_BOX = '10 0 87 100';

/** The Sun's day: the loop the stem's diagonal rises into, as an upright ellipse. */
export const MARK_LOOP = { cx: 64, cy: 47, rx: 28.5, ry: 27 } as const;

export const MARK_MERIDIAN_X = 54;

/** Noon: where the meridian crosses the top of the loop. */
export const MARK_SUN = { cx: 54.05, cy: 21.7 } as const;

/** The full mark, for the nav and the app icons: the loop ends in ゆ's tail and the meridian in its foot sweep. */
export const MARK_PATHS = {
  loop: 'M 14 14 L 14 71 Q 14 76 18 68.5 L 39.3 33.5 A 28.5 27 0 0 1 91.5 39.9 A 28.5 27 0 0 1 50 70.5 C 44.8 67.7 42 67 39 62',
  meridian: 'M 54 4 L 54 84 C 54 91 47 95 38 97',
} as const;

/** The small cut, for favicons: no tail and no sweep, which blur at 16px. */
export const MARK_SMALL_PATHS = {
  loop: 'M 14 14 L 14 71 Q 14 76 18 68.5 L 39.3 33.5 A 28.5 27 0 0 1 91.2 38.8 A 28.5 27 0 0 1 52.1 71.5',
  meridian: 'M 54 4 L 54 94',
} as const;
