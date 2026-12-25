import { type Answers, answeredSky, type SkyAsked } from './answered-sky.ts';
import type { Place } from './sky/places.ts';
import { type Stand, type Step, standAt, travel } from './sky/travel.ts';

const clamp = (share: number): number => Math.min(1, Math.max(0, share));

/** How long the sky takes to reach an answer. */
export const TRAVEL_MS = 2000;

export type SkyAnswers = {
  /** Takes the sky to what the answers ask for so far; false when they ask for none. */
  follow(answers: Answers): boolean;
  /** Takes it to one moment and place, at once when it is there already; false when a new answer came first. */
  arrive(at: number, place: Place): Promise<boolean>;
  /** Stops it where it stands. */
  stop(): void;
};

type Options = {
  tonight: () => SkyAsked;
  now: () => number;
  /** The moment and place the sky shows while it is at rest. */
  shown: () => SkyAsked;
  /** Shows one step of the way; `moving` is false for the last. */
  show: (step: Step, moving: boolean) => void;
  still: boolean;
  frame?: (run: (now: number) => void) => void;
  clock?: () => number;
};

const same = (a: SkyAsked, b: SkyAsked): boolean =>
  a.at === b.at && a.place.lat === b.place.lat && a.place.lon === b.place.lon;

/**
 * The sky that answers the birth sentence: it goes to each answer as it is given, from wherever it stands. A sky that
 * can't be drawn is logged and left alone, so the form never depends on it.
 */
export function skyAnswers(options: Options): SkyAnswers {
  const frame = options.frame ?? ((run) => void requestAnimationFrame(run));
  const clock = options.clock ?? (() => performance.now());
  /** Where it stands on its way, and where it is going; null at rest. */
  let under: { stand: Stand; goal: SkyAsked } | null = null;
  let way = 0;
  let broken = false;

  function show(step: Step, moving: boolean): void {
    try {
      options.show(step, moving);
    } catch (reason) {
      broken = true;
      console.error('yuhd: the sky could not follow the birth sentence', reason);
    }
  }

  function go(goal: SkyAsked): Promise<boolean> {
    const mine = ++way;
    const from = under?.stand ?? standAt(options.shown().at, options.shown().place);
    const step = travel(from, goal);
    if (options.still && !broken) show(step(1), false);
    if (options.still || broken) return Promise.resolve(true);
    under = { stand: from, goal };
    return new Promise((done) => {
      const began = clock();
      const next = (now: number): void => {
        if (mine !== way) {
          done(false);
          return;
        }
        const share = clamp((now - began) / TRAVEL_MS);
        const reached = step(share);
        under = share < 1 ? { stand: reached, goal } : null;
        show(reached, share < 1);
        if (share < 1 && !broken) {
          frame(next);
          return;
        }
        under = null;
        done(true);
      };
      frame(next);
    });
  }

  return {
    follow(answers) {
      const goal = answeredSky(answers, options.tonight(), options.now());
      if (goal && !same(goal, under?.goal ?? options.shown())) void go(goal);
      return goal !== null;
    },
    arrive: (at, place) => (!under && same(options.shown(), { at, place }) ? Promise.resolve(true) : go({ at, place })),
    stop() {
      way += 1;
      under = null;
    },
  };
}
