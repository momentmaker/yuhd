import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { BirthPlace } from '../lib/birth/resolve.ts';
import { indexPlaces } from '../lib/places/places.ts';
import type { PlacesFile } from '../lib/places/places-file.ts';
import { attachBirthForm, type BirthConfirmed, prefillBirthForm } from './birth-form.ts';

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
  <p class="sentence">
    <input id="born-date" name="date" type="date" />
    <input id="born-time" name="time" type="time" />
    <input id="born-place" name="place" type="text" role="combobox" aria-expanded="false" aria-controls="place-results" aria-autocomplete="list" />
  </p>
  <ul class="place-results" id="place-results" role="listbox" data-place-results hidden></ul>
  <p class="place-note" role="status" data-place-note></p>
  <fieldset class="time-mode">
    <label><input type="radio" name="mode" value="exact" checked /> exact</label>
    <label><input type="radio" name="mode" value="rough" /> roughly</label>
    <label><input type="radio" name="mode" value="unknown" /> I don't know</label>
  </fieldset>
  <p class="rough" data-rough hidden><select id="born-rough" name="rough">
    <option value="15">15</option><option value="60" selected>60</option><option value="180">180</option>
    <option value="night">night</option><option value="morning">morning</option>
    <option value="afternoon">afternoon</option><option value="evening">evening</option>
  </select></p>
  <fieldset class="sex">
    <label><input type="radio" name="sex" value="female" /> female</label>
    <label><input type="radio" name="sex" value="male" /> male</label>
    <label><input type="radio" name="sex" value="" checked /> skip</label>
  </fieldset>
  <p class="label-field"><input id="born-label" name="label" type="text" /></p>
  <div class="actions" data-form-actions><button class="go" type="submit" data-go>Read my sky</button></div>
  <div class="confirm" data-confirm hidden>
    <p data-confirm-place></p>
    <p data-confirm-text></p>
    <p data-fold hidden>
      <button type="button" data-fold-choice="earlier">The first time</button>
      <button type="button" data-fold-choice="later">The second time</button>
    </p>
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
    $<HTMLInputElement>('input[name="sex"][value="female"]').click();
    set('#born-label', 'Me');
    form.requestSubmit();
    await tick();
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

  it('switches off the time for "I don\'t know" and reads the whole day', async () => {
    $<HTMLInputElement>('input[name="mode"][value="unknown"]').click();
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
    $<HTMLInputElement>('input[name="mode"][value="rough"]').click();
    expect($<HTMLElement>('[data-rough]').hidden).toBe(false);
    const rough = $<HTMLSelectElement>('#born-rough');
    rough.value = 'evening';
    rough.dispatchEvent(new Event('change', { bubbles: true }));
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

  it('asks for a rough time when "roughly" has a width but no time', async () => {
    $<HTMLInputElement>('input[name="mode"][value="rough"]').click();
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

describe('the words an iPhone shows in an empty date or time box', () => {
  const waiting = (): boolean[] =>
    ['#born-date', '#born-time'].map((selector) => $(selector).hasAttribute('data-empty'));

  it('stand only while a box is empty', () => {
    // #given a form no one has filled in
    const states = [waiting()];
    // #when a date is given, then a time, then the date is cleared
    set('#born-date', '1990-12-30');
    states.push(waiting());
    set('#born-time', '22:49');
    states.push(waiting());
    set('#born-date', '');
    states.push(waiting());
    // #then each box waits exactly while it is empty
    expect(states).toEqual([
      [true, true],
      [false, true],
      [false, false],
      [true, false],
    ]);
  });

  it('are gone from a form filled in from a kept birth', () => {
    prefillBirthForm(form, {
      details: { date: '1990-12-30', time: { kind: 'exact', time: '22:49' }, place: KWAJALEIN, fold: null },
      sex: null,
      label: '',
    });
    expect(waiting()).toEqual([false, false]);
  });
});
