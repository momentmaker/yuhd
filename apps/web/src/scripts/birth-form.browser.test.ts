import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BirthPlace } from '../lib/birth/resolve.ts';
import { indexPlaces } from '../lib/places/places.ts';
import type { PlacesFile } from '../lib/places/places-file.ts';
import type { Answers } from './answered-sky.ts';
import { attachBirthForm, type BirthConfirmed, prefillBirthForm, SETTLE_MS } from './birth-form.ts';

const FILE: PlacesFile = {
  meta: { source: 't', license: 't', files: [], tz: 't' },
  countries: [
    ['United States', 'US'],
    ['Japan', 'JP'],
  ],
  regions: [
    ['California', 'CA'],
    ['Illinois', 'IL'],
  ],
  zones: [
    { id: 'America/Los_Angeles', lmtUntil: Date.UTC(1883, 10, 18, 20) },
    { id: 'America/Chicago', lmtUntil: null },
    { id: 'Asia/Tokyo', lmtUntil: Date.UTC(1887, 11, 31, 15) },
  ],
  columns: {
    name: ['Tokyo', 'Los Angeles', 'Springfield'],
    region: [-1, 0, 1],
    country: [1, 0, 0],
    lat: [35690, 34052, 39802],
    lon: [139692, -118244, -89644],
    zone: [2, 0, 1],
    alternates: ['', '', ''],
  },
};

const TOKYO: BirthPlace = {
  name: 'Tokyo',
  label: 'Tokyo, Japan',
  lat: 35.69,
  lon: 139.692,
  timeZone: 'Asia/Tokyo',
  lmtUntil: Date.UTC(1887, 11, 31, 15),
};
const APIA: BirthPlace = {
  name: 'Apia',
  label: 'Apia, Tuamasaga, Samoa',
  lat: -13.8333,
  lon: -171.7667,
  timeZone: 'Pacific/Apia',
  lmtUntil: null,
};
const DHAKA: BirthPlace = {
  name: 'Dhaka',
  label: 'Dhaka, Dhaka Division, Bangladesh',
  lat: 23.7104,
  lon: 90.4074,
  timeZone: 'Asia/Dhaka',
  lmtUntil: null,
};
const KWAJALEIN: BirthPlace = {
  name: 'Kwajalein',
  label: 'Kwajalein, Marshall Islands',
  lat: 9.19,
  lon: 167.42,
  timeZone: 'Pacific/Kwajalein',
  lmtUntil: null,
};

const FORM = `
<form data-form novalidate>
  <h2 data-form-title>Now read yours.</h2>
  <p class="sentence" data-sentence>
    <label for="born-date">I was born on</label>
    <span class="blank"><span class="said" aria-hidden="true">date</span><input id="born-date" name="date" type="date" /></span>
    <span class="choice"><span class="said" aria-hidden="true"></span><select id="born-how" name="how" aria-label="How sure you are of the time">
      <option value="exact" selected>at exactly</option><option value="rough">at about</option>
      <option value="morning">in the morning (6 AM to noon)</option><option value="afternoon">in the afternoon (noon to 6 PM)</option>
      <option value="evening">in the evening (6 PM to midnight)</option><option value="night">at night (midnight to 6 AM)</option>
      <option value="unknown">at a time I don’t know</option>
    </select></span>
    <span class="blank" data-time><span class="said" aria-hidden="true">time</span><input id="born-time" name="time" type="time" aria-label="Time of birth" /></span>
    <span data-rough hidden>, give or take <span class="choice"><span class="said" aria-hidden="true"></span><select id="born-rough" name="rough" aria-label="Give or take">
      <option value="15">15 minutes</option><option value="60" selected>an hour</option><option value="180">3 hours</option>
    </select></span></span>
    <label for="born-place">in</label>
    <span class="blank"><span class="said" aria-hidden="true">city</span><input id="born-place" name="place" type="text" role="combobox" aria-expanded="false" aria-controls="place-results" aria-autocomplete="list" /></span>
  </p>
  <ul class="place-results" id="place-results" role="listbox" data-place-results hidden></ul>
  <p class="place-note" role="status" data-place-note></p>
  <div class="actions" data-form-actions><button class="go" type="submit" data-go>Read my sky</button></div>
  <div class="confirm" data-confirm hidden>
    <p data-confirm-place></p>
    <p data-confirm-text></p>
    <p data-fold hidden>
      <button type="button" data-fold-choice="earlier">The first time</button>
      <button type="button" data-fold-choice="later">The second time</button>
    </p>
    <div class="extras" data-extras>
      <span class="choice"><span class="said" aria-hidden="true"></span><select id="born-sex" name="sex" aria-label="My BaZi luck pillars">
        <option value="" selected>leave them out</option><option value="female">as female</option><option value="male">as male</option>
      </select></span>
      <span class="blank"><span class="said" aria-hidden="true">a name, if you like</span><input id="born-label" name="label" type="text" /></span>
    </div>
    <div class="actions"><button type="button" data-confirm-yes>Looks right</button><button type="button" data-confirm-change>Change</button></div>
  </div>
  <p class="form-error" data-error role="alert"></p>
</form>`;

let form: HTMLFormElement;
let confirmed: BirthConfirmed[];

const $ = <T extends Element>(selector: string): T => {
  const element = form.querySelector<T>(selector);
  if (!element) throw new Error(`missing ${selector}`);
  return element;
};
const set = (selector: string, value: string): void => {
  const input = $<HTMLInputElement>(selector);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
const pick = (selector: string, value: string): void => {
  const select = $<HTMLSelectElement>(selector);
  select.value = value;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
};
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const key = (selector: string, init: KeyboardEventInit): void => {
  $(selector).dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
};

async function search(query: string): Promise<void> {
  set('#born-place', query);
  await tick();
  await tick();
}

async function fillTokyo(): Promise<void> {
  set('#born-date', '1990-12-30');
  set('#born-time', '22:49');
  await choosePlace('tok');
}

async function choosePlace(query: string): Promise<void> {
  set('#born-place', query);
  await tick();
  await tick();
  const place = $<HTMLInputElement>('#born-place');
  place.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  place.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
}

beforeEach(() => {
  document.body.innerHTML = FORM;
  form = document.querySelector('form') as HTMLFormElement;
  confirmed = [];
  form.addEventListener('yuhd:birth', (event) => confirmed.push((event as CustomEvent<BirthConfirmed>).detail));
  attachBirthForm(form, { places: async () => indexPlaces(FILE), now: () => Date.UTC(2026, 11, 18) });
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the birth form', () => {
  it('searches places as you type and picks one from the keyboard', async () => {
    await choosePlace('spring');
    expect($<HTMLInputElement>('#born-place').value).toBe('Springfield, Illinois, United States');
    expect($<HTMLElement>('[data-place-results]').hidden).toBe(true);
    expect($<HTMLInputElement>('#born-place').getAttribute('aria-expanded')).toBe('false');
  });

  it('shows how the time was read, and confirms with everything the profile needs', async () => {
    set('#born-date', '1990-12-30');
    set('#born-time', '22:49');
    await choosePlace('tok');
    form.requestSubmit();
    await tick();
    pick('#born-sex', 'female');
    set('#born-label', 'Me');
    expect($<HTMLElement>('[data-confirm]').hidden).toBe(false);
    expect($<HTMLElement>('[data-form-actions]').hidden).toBe(true);
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe('10:49 PM, read as UTC+9 (Japan Standard Time).');
    $<HTMLButtonElement>('[data-confirm-yes]').click();
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0]).toMatchObject({
      sex: 'female',
      label: 'Me',
      details: {
        date: '1990-12-30',
        time: { kind: 'exact', time: '22:49' },
        place: { name: 'Tokyo', timeZone: 'Asia/Tokyo' },
      },
      resolved: { status: 'ok', time: { known: true, utc: '1990-12-30T13:49:00Z' } },
    });
  });

  it('asks which time when clocks fell back', async () => {
    set('#born-date', '2021-11-07');
    set('#born-time', '01:30');
    await choosePlace('los');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-fold]').hidden).toBe(false);
    expect($<HTMLButtonElement>('[data-confirm-yes]').hidden).toBe(true);
    $<HTMLButtonElement>('[data-fold-choice="later"]').click();
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe('1:30 AM, read as UTC−8 (Pacific Standard Time).');
    $<HTMLButtonElement>('[data-confirm-yes]').click();
    expect(confirmed[0]?.details.fold).toBe('later');
  });

  it('switches off the time for "at a time I don’t know" and reads the whole day', async () => {
    pick('#born-how', 'unknown');
    expect($<HTMLInputElement>('#born-time').disabled).toBe(true);
    set('#born-date', '1990-12-30');
    await choosePlace('tok');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe(
      'Time unknown, so the whole day, read as UTC+9 (Japan Standard Time).',
    );
  });

  it('reads a part of the day without a time', async () => {
    pick('#born-how', 'evening');
    expect($<HTMLInputElement>('#born-time').disabled).toBe(true);
    set('#born-date', '1990-12-30');
    await choosePlace('tok');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe(
      'Sometime in the evening (6 PM to midnight), read as UTC+9 (Japan Standard Time).',
    );
  });

  it('explains what is missing or wrong', async () => {
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe('Add the date you were born.');
    set('#born-date', '1990-12-30');
    set('#born-time', '10:00');
    set('#born-place', 'Tokyo');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe(
      'Choose your birthplace from the list. Not listed? Pick the nearest town.',
    );
    await choosePlace('los');
    set('#born-date', '2021-03-14');
    set('#born-time', '02:30');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe(
      'The clocks in Los Angeles jumped past 2:30 AM that night. Did you mean 3:30 AM?',
    );
  });

  it('forgets a shown confirmation when a detail changes', async () => {
    set('#born-date', '1990-12-30');
    set('#born-time', '22:49');
    await choosePlace('tok');
    form.requestSubmit();
    await tick();
    set('#born-time', '23:49');
    expect($<HTMLElement>('[data-confirm]').hidden).toBe(true);
    expect($<HTMLElement>('[data-form-actions]').hidden).toBe(false);
    $<HTMLButtonElement>('[data-confirm-yes]').click();
    expect(confirmed).toHaveLength(0);
  });

  it('never picks a place from an earlier search once a search finds nothing', async () => {
    set('#born-place', 'spring');
    await tick();
    await tick();
    await choosePlace('zzz');
    expect($<HTMLInputElement>('#born-place').value).toBe('zzz');
    expect($<HTMLElement>('[data-place-note]').textContent).toBe('No match. Not listed? Pick the nearest town.');
  });

  it('takes the highlighted place when you tab on, so the rest of the form is there to tab into', async () => {
    set('#born-place', 'spring');
    await tick();
    await tick();
    const place = $<HTMLInputElement>('#born-place');
    place.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    place.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(place.value).toBe('Springfield, Illinois, United States');
    expect(place.getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps a fresh list open when you come straight back to the field', async () => {
    const place = $<HTMLInputElement>('#born-place');
    place.focus();
    set('#born-place', 'tok');
    await tick();
    await tick();
    $<HTMLInputElement>('#born-date').focus();
    place.focus();
    set('#born-place', 'spring');
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(place.getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps the list shut when you move on before places load', async () => {
    $<HTMLInputElement>('#born-place').focus();
    set('#born-place', 'tok');
    $<HTMLInputElement>('#born-date').focus();
    await tick();
    await tick();
    expect($<HTMLElement>('[data-place-results]').hidden).toBe(true);
  });

  it('says when places fail to load, and tries again on the next keystroke', async () => {
    document.body.innerHTML = FORM;
    form = document.querySelector('form') as HTMLFormElement;
    let calls = 0;
    attachBirthForm(form, {
      places: async () => {
        calls += 1;
        if (calls === 1) throw new Error('offline');
        return indexPlaces(FILE);
      },
    });
    set('#born-place', 'tok');
    await tick();
    await tick();
    expect($<HTMLElement>('[data-place-note]').textContent).toBe(
      "Places didn't load. Check your connection and type again.",
    );
    await choosePlace('toky');
    expect($<HTMLInputElement>('#born-place').value).toBe('Tokyo, Japan');
  });

  it('confirms a prefilled profile without searching again', async () => {
    prefillBirthForm(form, {
      details: {
        place: TOKYO,
        date: '1990-12-30',
        time: { kind: 'rough', time: '22:00', widthMinutes: 60 },
        fold: null,
      },
      sex: 'male',
      label: 'Brother',
    });
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe(
      'Around 10:00 PM, give or take an hour, read as UTC+9 (Japan Standard Time).',
    );
    $<HTMLButtonElement>('[data-confirm-yes]').click();
    expect(confirmed[0]).toMatchObject({
      sex: 'male',
      label: 'Brother',
      details: { place: TOKYO, time: { kind: 'rough', time: '22:00', widthMinutes: 60 } },
    });
  });

  it('refuses a whole day that ran longer than 36 hours', async () => {
    prefillBirthForm(form, {
      details: { place: KWAJALEIN, date: '1969-09-30', time: { kind: 'unknown' }, fold: null },
      sex: null,
      label: '',
    });
    expect($<HTMLInputElement>('#born-time').disabled).toBe(true);
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe(
      'That day ran longer than 36 hours on the clocks there. Choose a rough time instead.',
    );
  });

  it('lists only places, and says under them where to go when yours is missing', async () => {
    await search('spring');
    const roles = [...$<HTMLElement>('[data-place-results]').children].map((li) => li.getAttribute('role'));
    expect(new Set(roles)).toEqual(new Set(['option']));
    expect($<HTMLElement>('[data-place-note]').textContent).toBe('Not listed? Pick the nearest town.');
  });

  it('empties the place note once a place is chosen', async () => {
    await choosePlace('spring');
    expect($<HTMLElement>('[data-place-note]').textContent).toBe('');
  });

  it('picks a place with the mouse', async () => {
    await search('spring');
    const option = [...$<HTMLElement>('[data-place-results]').children].find((li) =>
      li.textContent?.startsWith('Springfield'),
    );
    option?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    expect($<HTMLInputElement>('#born-place').value).toBe('Springfield, Illinois, United States');
  });

  it('closes the list on Escape', async () => {
    await search('spring');
    key('#born-place', { key: 'Escape' });
    expect($<HTMLElement>('[data-place-results]').hidden).toBe(true);
  });

  it('never takes the highlighted place on Shift+Tab', async () => {
    await search('spring');
    key('#born-place', { key: 'ArrowDown' });
    key('#born-place', { key: 'Tab', shiftKey: true });
    expect($<HTMLInputElement>('#born-place').value).toBe('spring');
  });

  it('puts the full name of the chosen place on the field', async () => {
    await choosePlace('spring');
    expect($<HTMLInputElement>('#born-place').title).toBe('Springfield, Illinois, United States');
  });

  it('names the place above the confirmation', async () => {
    await fillTokyo();
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-confirm-place]').textContent).toBe('Tokyo, Japan');
  });

  it('moves focus to "Looks right" when the reading is shown', async () => {
    await fillTokyo();
    form.requestSubmit();
    await tick();
    expect(document.activeElement).toBe($('[data-confirm-yes]'));
  });

  it('moves focus to "The first time" when clocks went back', async () => {
    set('#born-date', '2021-11-07');
    set('#born-time', '01:30');
    await choosePlace('los');
    form.requestSubmit();
    await tick();
    expect(document.activeElement).toBe($('[data-fold-choice="earlier"]'));
  });

  it('reads the first time when clocks fell back and you choose it', async () => {
    set('#born-date', '2021-11-07');
    set('#born-time', '01:30');
    await choosePlace('los');
    form.requestSubmit();
    await tick();
    $<HTMLButtonElement>('[data-fold-choice="earlier"]').click();
    expect($<HTMLElement>('[data-confirm-text]').textContent).toBe('1:30 AM, read as UTC−7 (Pacific Daylight Time).');
    $<HTMLButtonElement>('[data-confirm-yes]').click();
    expect(confirmed[0]?.details.fold).toBe('earlier');
  });

  it('keeps what you entered when you choose "Change"', async () => {
    await fillTokyo();
    form.requestSubmit();
    await tick();
    $<HTMLButtonElement>('[data-confirm-change]').click();
    const kept = ['#born-date', '#born-time', '#born-place'].map((s) => $<HTMLInputElement>(s).value);
    expect(kept).toEqual(['1990-12-30', '22:49', 'Tokyo, Japan']);
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-confirm]').hidden).toBe(false);
  });

  it('refuses a date the clocks skipped', async () => {
    prefillBirthForm(form, {
      details: { place: APIA, date: '2011-12-30', time: { kind: 'exact', time: '12:00' }, fold: null },
      sex: null,
      label: '',
    });
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe(
      'That date was skipped on the clocks in Apia. Check the date.',
    );
  });

  it('names the next day when the time after a gap is past midnight', async () => {
    prefillBirthForm(form, {
      details: { place: DHAKA, date: '2009-06-19', time: { kind: 'exact', time: '23:30' }, fold: null },
      sex: null,
      label: '',
    });
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe(
      'The clocks in Dhaka jumped past 11:30 PM that night. Did you mean 12:30 AM on June 20?',
    );
  });

  it("limits the date to the visitor's own today", () => {
    document.body.innerHTML = FORM;
    form = document.querySelector('form') as HTMLFormElement;
    const lateTonight = new Date(2026, 11, 18, 23, 30).getTime();
    attachBirthForm(form, { places: async () => indexPlaces(FILE), now: () => lateTonight });
    expect($<HTMLInputElement>('#born-date').max).toBe('2026-12-18');
  });

  it("moves the date limit on when the visitor's day has turned", () => {
    document.body.innerHTML = FORM;
    form = document.querySelector('form') as HTMLFormElement;
    let at = new Date(2026, 11, 18, 23, 30).getTime();
    attachBirthForm(form, { places: async () => indexPlaces(FILE), now: () => at });
    at = new Date(2026, 11, 19, 0, 30).getTime();
    $<HTMLInputElement>('#born-date').dispatchEvent(new FocusEvent('focus'));
    expect($<HTMLInputElement>('#born-date').max).toBe('2026-12-19');
  });

  it('asks for a rough time when "at about" has a width but no time', async () => {
    pick('#born-how', 'rough');
    set('#born-date', '1990-12-30');
    await choosePlace('tok');
    form.requestSubmit();
    await tick();
    expect($<HTMLElement>('[data-error]').textContent).toBe('Add a rough time, or pick a part of the day.');
  });

  it('clears the error as soon as you type', async () => {
    form.requestSubmit();
    await tick();
    set('#born-date', '1990-12-30');
    expect($<HTMLElement>('[data-error]').textContent).toBe('');
  });

  it('clears the error as soon as you change a choice', async () => {
    form.requestSubmit();
    await tick();
    $<HTMLSelectElement>('#born-rough').dispatchEvent(new Event('change', { bubbles: true }));
    expect($<HTMLElement>('[data-error]').textContent).toBe('');
  });
});

describe('the birth sentence', () => {
  /** The sentence as it is drawn: the words between the blanks, and in each blank its answer or its hint. */
  const drawn = (): string => {
    const copy = $<HTMLElement>('[data-sentence]').cloneNode(true) as HTMLElement;
    for (const gone of copy.querySelectorAll('input, select, [hidden]')) gone.remove();
    return (copy.textContent ?? '').replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();
  };
  const whole = (): boolean => form.classList.contains('is-whole');

  it('shows a word in each blank until it is answered, on every browser alike', () => {
    expect([drawn(), $('[data-sentence]').classList.contains('is-drawn')]).toEqual([
      'I was born on date at exactly time in city',
      true,
    ]);
  });

  it('reads as one sentence once it is answered, with the date and time as the visitor’s browser writes them', async () => {
    await fillTokyo();
    const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(
      Date.UTC(1990, 11, 30),
    );
    const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
      Date.UTC(1990, 11, 30, 22, 49),
    );
    expect(drawn()).toBe(`I was born on ${date} at exactly ${time} in Tokyo`.replace(/\s+/g, ' '));
  });

  it('says how sure the time is in its own words, asking for a time only when one is meant', () => {
    const said = ['rough', 'morning', 'night', 'unknown'].map((how) => {
      pick('#born-how', how);
      return drawn();
    });
    expect(said).toEqual([
      'I was born on date at about time, give or take an hour in city',
      'I was born on date in the morning in city',
      'I was born on date at night in city',
      'I was born on date at a time I don’t know in city',
    ]);
  });

  it('lists the hours of each part of the day, and leaves them out of the sentence', () => {
    pick('#born-how', 'night');
    expect($('#born-how').closest('.choice')?.querySelector('.said')?.textContent).toBe('at night');
  });

  it('selects a chosen city when it is gone back to, so typing puts another in its place', async () => {
    // #given a chosen city that was left
    await choosePlace('tok');
    const place = $<HTMLInputElement>('#born-place');
    place.blur();
    // #when it gets focus again
    place.focus();
    await tick();
    // #then the whole of it is selected
    expect([place.selectionStart, place.selectionEnd]).toEqual([0, place.value.length]);
  });

  it('does not take the Enter that accepts a suggested spelling of the name for “Looks right”', async () => {
    // #given the second step, and a name being written with an input method
    const confirmed: unknown[] = [];
    form.addEventListener('yuhd:birth', (event) => confirmed.push(event));
    await fillTokyo();
    form.requestSubmit();
    await tick();
    const enter = (isComposing: boolean) =>
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing });
    // #when Enter accepts its suggestion
    $('#born-label').dispatchEvent(enter(true));
    const whileWriting = confirmed.length;
    $('#born-label').dispatchEvent(enter(false));
    // #then only the Enter after it confirms
    expect([whileWriting, confirmed.length]).toEqual([0, 1]);
  });

  it('is whole only when nothing it asks for is missing', async () => {
    const states = [whole()];
    await fillTokyo();
    states.push(whole());
    set('#born-time', '');
    states.push(whole());
    pick('#born-how', 'unknown');
    states.push(whole());
    set('#born-place', 'Tok');
    states.push(whole());
    expect(states).toEqual([false, true, false, true, false]);
  });

  it('goes to the first blank that is missing when it is sent too early', async () => {
    const at: (string | undefined)[] = [];
    const send = async (): Promise<void> => {
      form.requestSubmit();
      await tick();
      at.push(document.activeElement?.id);
    };
    await send();
    set('#born-date', '1990-12-30');
    await send();
    await choosePlace('tok');
    await send();
    expect([at, $('[data-error]').textContent]).toEqual([
      ['born-date', 'born-place', 'born-time'],
      'Add the time, or change "at exactly" if you’re not sure of it.',
    ]);
  });

  it('leaves luck pillars out unless the visitor says which way they run, and keeps the confirmation open meanwhile', async () => {
    await fillTokyo();
    form.requestSubmit();
    await tick();
    set('#born-label', 'Grandmother');
    expect($<HTMLElement>('[data-confirm]').hidden).toBe(false);
    $<HTMLButtonElement>('[data-confirm-yes]').click();
    expect([confirmed[0]?.sex, confirmed[0]?.label]).toEqual([null, 'Grandmother']);
  });

  it('shows a kept birth’s own answers when it is filled in for editing', () => {
    prefillBirthForm(form, {
      details: { date: '1990-12-30', time: { kind: 'part', part: 'evening' }, place: TOKYO, fold: null },
      sex: 'female',
      label: 'Me',
    });
    expect([$<HTMLSelectElement>('#born-how').value, $<HTMLSelectElement>('#born-sex').value, whole()]).toEqual([
      'evening',
      'female',
      true,
    ]);
    expect(drawn()).toContain('in the evening in Tokyo');
  });
});

describe('the answers the sky follows', () => {
  let told: Answers[];
  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, SETTLE_MS + 60));
  beforeEach(() => {
    told = [];
    form.addEventListener('yuhd:answers', (event) => told.push((event as CustomEvent<Answers>).detail));
  });

  it('are told once a date has settled, not at each notch of a date wheel', async () => {
    for (const day of ['1990-12-28', '1990-12-29', '1990-12-30']) set('#born-date', day);
    const during = told.length;
    await settle();
    expect([during, told]).toEqual([0, [{ date: '1990-12-30', time: { kind: 'exact', time: '' }, place: null }]]);
  });

  it('are not told of a half-typed year until the date is left', async () => {
    // #given a birth whose year is being typed again
    set('#born-date', '1990-12-30');
    await settle();
    $<HTMLInputElement>('#born-date').focus();
    // #when it stands at a year that is not one yet
    set('#born-date', '0199-12-30');
    await settle();
    const typing = told.length;
    $<HTMLInputElement>('#born-date').blur();
    // #then it is told only once the date is left like that
    expect([typing, told.length]).toEqual([1, 2]);
  });

  it('are told at once when a city is chosen, and not again when nothing has changed', async () => {
    await choosePlace('tok');
    expect(told.map((answers) => answers.place?.name)).toEqual(['Tokyo']);
    $('#born-place').dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(told).toHaveLength(1);
  });

  it('are not told for the second step’s questions, which move no sky', async () => {
    await fillTokyo();
    await settle();
    form.requestSubmit();
    await tick();
    const before = told.length;
    pick('#born-sex', 'male');
    set('#born-label', 'Me');
    await settle();
    expect(told).toHaveLength(before);
  });
});
