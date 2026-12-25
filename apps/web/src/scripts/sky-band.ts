import { type Answers, momentLine, type SkyAsked } from './answered-sky.ts';
import type { Place } from './sky/places.ts';
import { SkyRenderer } from './sky/sky-renderer.ts';
import { skyAnswers } from './sky-answers.ts';

/** The band and its horizon, in pixels; the stylesheet gives .band the same height. */
const HEIGHT = 196;
const HORIZON = 148;
/** Air kept between the band and the blank being filled. */
const AIR = 14;
/** With less than this share of the screen left, the keyboard is up. */
const KEYBOARD_SHARE = 0.75;
/** A screen lower than this, in pixels, is a phone on its side. */
const LOW_SCREEN = 500;

export type SkyBand = {
  /** Whether the band is on the screen, and so is the sky to draw. */
  inView(): boolean;
  /** Lets it draw while it is in view, or keeps it still. */
  run(awake: boolean): void;
  follow(answers: Answers): void;
  arrive(at: number, place: Place): Promise<boolean>;
  returnToTonight(): Promise<boolean>;
};

function must<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`sky band: missing ${selector}`);
  return element;
}

/**
 * On phones the page's sky is far above the form, so the form has a slim one of its own, held at the top of the screen
 * while the sentence is filled in. It is made when it first comes into view; a band that can't be made is taken away,
 * and the form goes on without it.
 */
export function skyBand(
  form: HTMLFormElement,
  options: { tonight: () => SkyAsked; still: boolean; onView: () => void },
): SkyBand {
  const band = must<HTMLElement>(form, '[data-band]');
  const line = must<HTMLElement>(band, '[data-band-line]');
  const places = must<HTMLElement>(form, '[data-place-results]');
  let renderer: SkyRenderer | null = null;
  let shown = options.tonight();
  let answers: Answers | null = null;
  let seen = false;
  let awake = true;

  function make(): SkyRenderer {
    const made = new SkyRenderer(must<HTMLCanvasElement>(band, '[data-band-sky]'), {
      reducedMotion: options.still,
      hills: must<HTMLCanvasElement>(band, '[data-band-hills]'),
      onFrame: () => {},
    });
    shown = options.tonight();
    made.setMoment(new Date(shown.at), shown.place);
    made.resize(band.clientWidth, HEIGHT, HORIZON);
    line.textContent = momentLine(shown, null);
    renderer = made;
    return made;
  }

  function draw(): void {
    if (seen && awake) renderer?.start();
    else renderer?.stop();
  }

  const sky = skyAnswers({
    tonight: options.tonight,
    now: Date.now,
    shown: () => shown,
    show(step, moving) {
      const drawn = renderer ?? make();
      shown = { at: step.at, place: step.place };
      drawn.setSkyFade(step.light);
      drawn.setTrails(moving);
      drawn.holdDaylight(moving ? step.sunAlt : null);
      drawn.setMoment(new Date(step.at), step.place, new Date(step.turnedTo));
      line.textContent = momentLine(shown, answers);
    },
    still: options.still,
  });

  function returnToTonight(): Promise<boolean> {
    answers = null;
    const { at, place } = options.tonight();
    return sky.arrive(at, place);
  }

  function filling(): HTMLElement | null {
    const blank = document.activeElement;
    return seen && blank instanceof HTMLElement && blank.matches('input, select') && form.contains(blank)
      ? blank
      : null;
  }

  /** Brings a blank right below the band, where the band holds at the top of the screen. */
  function bringBelow(blank: HTMLElement): void {
    const top = blank.getBoundingClientRect().top - band.offsetHeight - AIR;
    scrollBy({ top, behavior: 'instant' });
  }

  function uncover(): void {
    const blank = filling();
    if (blank && blank.getBoundingClientRect().top < band.getBoundingClientRect().bottom) bringBelow(blank);
  }

  /** The keyboard and the list of places take room under the blank they are for: it moves up when they run off the screen. */
  function makeRoom(): void {
    const blank = filling();
    const view = window.visualViewport;
    const foot = view ? view.offsetTop + view.height : innerHeight;
    const lowest = Math.max(blank?.getBoundingClientRect().bottom ?? 0, places.getBoundingClientRect().bottom);
    if (blank && lowest > foot) bringBelow(blank);
    else uncover();
  }

  function fitScreen(): void {
    const view = window.visualViewport;
    const keyboardUp = view !== null && view.height * view.scale < innerHeight * KEYBOARD_SHARE;
    const was = band.classList.contains('is-slim');
    const slim = band.classList.toggle('is-slim', keyboardUp || innerHeight < LOW_SCREEN);
    if (slim && !was) makeRoom();
  }

  function look(entries: IntersectionObserverEntry[]): void {
    seen = entries.at(-1)?.isIntersecting ?? false;
    try {
      if (seen && !renderer) make();
      draw();
    } catch (reason) {
      seen = false;
      band.hidden = true;
      console.error('yuhd: the sky above the form could not be drawn', reason);
    }
    options.onView();
  }

  band.hidden = false;
  fitScreen();
  new IntersectionObserver(look).observe(band);
  new ResizeObserver(() => {
    if (band.clientWidth) renderer?.resize(band.clientWidth, HEIGHT, HORIZON);
  }).observe(band);
  new ResizeObserver(makeRoom).observe(places);
  window.visualViewport?.addEventListener('resize', fitScreen);
  // Going to a blank can glide the page: where that glide stops is what counts. Scrolling after it is the visitor's own.
  let gliding = false;
  form.addEventListener('focusin', () => {
    gliding = true;
    requestAnimationFrame(uncover);
  });
  document.addEventListener('scrollend', () => {
    if (gliding) makeRoom();
    gliding = false;
  });
  for (const own of ['touchmove', 'wheel']) {
    addEventListener(
      own,
      () => {
        gliding = false;
      },
      { passive: true },
    );
  }

  return {
    inView: () => seen,
    run(on) {
      awake = on;
      draw();
    },
    follow(given) {
      answers = given;
      if (!sky.follow(given)) void returnToTonight();
      else if (renderer) line.textContent = momentLine(shown, answers);
    },
    arrive: sky.arrive,
    returnToTonight,
  };
}
