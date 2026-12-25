import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Answers, SkyAsked } from './answered-sky.ts';
import type { Place } from './sky/places.ts';
import type { Step } from './sky/travel.ts';
import { type SkyAnswers, skyAnswers, TRAVEL_MS } from './sky-answers.ts';

const KYOTO: Place = { name: 'Kyoto', lat: 35.01, lon: 135.77, timeZone: 'Asia/Tokyo' };
const SYDNEY: Place = { name: 'Sydney', lat: -33.87, lon: 151.21, timeZone: 'Australia/Sydney' };
const TONIGHT = { at: Date.parse('2026-12-24T12:00:00Z'), place: KYOTO };
const BIRTH: Answers = {
  date: '1990-12-30',
  time: { kind: 'exact', time: '22:49' },
  place: { ...SYDNEY, label: 'Sydney, Australia', lmtUntil: null },
};
const BIRTH_AT = Date.parse('1990-12-30T11:49:00Z');
const HOUR_MS = 3_600_000;

/** Frames that come when the test says so, on the test's own clock. */
let clock: number;
let queued: ((now: number) => void)[];
const pass = async (ms: number): Promise<void> => {
  for (const until = clock + ms; clock < until; ) {
    clock += 20;
    for (const due of queued.splice(0)) due(clock);
    await Promise.resolve();
  }
};

let page: SkyAsked;
let shown: { step: Step; moving: boolean }[];
const sky = (over: Partial<Parameters<typeof skyAnswers>[0]> = {}): SkyAnswers =>
  skyAnswers({
    tonight: () => TONIGHT,
    now: () => TONIGHT.at,
    shown: () => page,
    show: (step, moving) => {
      page = { at: step.at, place: step.place };
      shown.push({ step, moving });
    },
    still: false,
    frame: (run) => void queued.push(run),
    clock: () => clock,
    ...over,
  });

beforeEach(() => {
  clock = 0;
  queued = [];
  shown = [];
  page = TONIGHT;
});
afterEach(() => void vi.restoreAllMocks());

describe('the sky following the birth sentence', () => {
  it('goes to the answer and comes to rest there, at the moment and place the chart is for', async () => {
    // #when the whole sentence is answered
    sky().follow(BIRTH);
    await pass(TRAVEL_MS + 40);
    // #then its last step stands at the birth
    const last = shown.at(-1);
    expect([last?.moving, last?.step.at, last?.step.place.name]).toEqual([false, BIRTH_AT, 'Sydney']);
  });

  it('carries on from where it is when another answer comes on the way', async () => {
    // #given a sky half way to the date
    const answers = sky();
    answers.follow({ ...BIRTH, place: null });
    await pass(TRAVEL_MS / 2);
    const before = page.at;
    // #when the city is answered
    answers.follow(BIRTH);
    await pass(20);
    // #then one frame moves it by hours at most, where a jump would be years
    expect(Math.abs(page.at - before)).toBeLessThan(24 * HOUR_MS);
  });

  it('starts from the moment the page shows, where the ruler may have left it', async () => {
    // #given a ruler moved two days on
    page = { at: TONIGHT.at + 48 * HOUR_MS, place: KYOTO };
    // #when an answer comes
    sky().follow(BIRTH);
    await pass(20);
    // #then it sets off from there
    expect(Math.abs(page.at - (TONIGHT.at + 48 * HOUR_MS))).toBeLessThan(24 * HOUR_MS);
  });

  it('stays where it is for answers that ask for no sky, and says so', async () => {
    const asks = sky().follow({ date: '', time: { kind: 'unknown' }, place: null });
    await pass(100);
    expect([asks, shown]).toEqual([false, []]);
  });

  it('does not set off again for the sky it already shows', async () => {
    // #given a sky at rest at the birth
    const answers = sky();
    answers.follow(BIRTH);
    await pass(TRAVEL_MS + 40);
    const frames = shown.length;
    // #when the same answers come again
    answers.follow(BIRTH);
    await pass(200);
    // #then nothing is drawn
    expect(shown).toHaveLength(frames);
  });

  it('changes without moving where motion is reduced', () => {
    sky({ still: true }).follow(BIRTH);
    expect(shown.map(({ step, moving }) => [step.at, moving])).toEqual([[BIRTH_AT, false]]);
  });

  it('gives up after one report when the sky can’t be drawn, and still says it arrived', async () => {
    // #given a sky that throws
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    const answers = sky({
      show: () => {
        throw new Error('no canvas');
      },
    });
    // #when it is asked twice
    answers.follow(BIRTH);
    await pass(100);
    const arrived = await answers.arrive(BIRTH_AT, SYDNEY);
    // #then the form can go on
    expect([said.mock.calls.length, arrived]).toEqual([1, true]);
  });
});

describe('the sky arriving at a confirmed birth', () => {
  it('is there at once when it already stands there', async () => {
    page = { at: BIRTH_AT, place: SYDNEY };
    await expect(sky().arrive(BIRTH_AT, SYDNEY)).resolves.toBe(true);
    expect(shown).toEqual([]);
  });

  it('goes the rest of the way first when it does not', async () => {
    // #given a sky an hour away, as after the second of two repeated hours is chosen
    page = { at: BIRTH_AT, place: SYDNEY };
    let arrived = false;
    void sky()
      .arrive(BIRTH_AT + HOUR_MS, SYDNEY)
      .then(() => {
        arrived = true;
      });
    // #when it is on its way, then done
    await pass(40);
    const early = arrived;
    await pass(TRAVEL_MS);
    // #then it only says so at the end
    expect([early, arrived, page.at]).toEqual([false, true, BIRTH_AT + HOUR_MS]);
  });

  it('says it did not arrive when an answer turned it elsewhere', async () => {
    // #given a sky on its way back to tonight
    page = { at: BIRTH_AT, place: SYDNEY };
    const answers = sky();
    const back = answers.arrive(TONIGHT.at, KYOTO);
    await pass(100);
    // #when a new answer comes
    answers.follow({ ...BIRTH, date: '1991-12-30' });
    await pass(40);
    // #then the way back was not finished
    await expect(back).resolves.toBe(false);
  });
});
