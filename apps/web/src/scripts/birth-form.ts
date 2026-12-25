import { clockText, confirmationSentence, suggestionText } from '../lib/birth/confirm';
import {
  type BirthDetails,
  type BirthPlace,
  type DayPart,
  EARLIEST_DATE,
  type InvalidReason,
  type Resolved,
  resolveBirth,
  type TimeMode,
} from '../lib/birth/resolve';
import type { Place, PlaceIndex } from '../lib/places/places';
import type { Answers } from './answered-sky';

export type Sex = 'female' | 'male';
export type BirthConfirmed = {
  details: BirthDetails;
  resolved: Extract<Resolved, { status: 'ok' }>;
  sex: Sex | null;
  label: string;
};

/** How long a date or a time rests before the sky follows it: an iPhone's wheels report every notch as they turn. */
export const SETTLE_MS = 450;
const DAY_PARTS: readonly string[] = ['night', 'morning', 'afternoon', 'evening'];
const NOT_LISTED = 'Not listed? Pick the nearest town.';
const INVALID: Readonly<Record<Exclude<InvalidReason, 'date-skipped'>, string>> = {
  date: "That date doesn't exist. Check the day and month.",
  time: 'Add the time, or change "at exactly" if you’re not sure of it.',
  'too-early': 'Choose a date from 1800 on.',
  future: 'Choose a moment that has already happened.',
  'too-long': 'That day ran longer than 36 hours on the clocks there. Choose a rough time instead.',
};

function invalidText(reason: InvalidReason, details: BirthDetails): string {
  if (reason === 'date-skipped') return `That date was skipped on the clocks in ${details.place.name}. Check the date.`;
  if (reason === 'time' && details.time.kind === 'rough') return 'Add a rough time, or pick a part of the day.';
  return INVALID[reason];
}

/** The visitor's own calendar date, as a date input reads it. */
function localDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A date or a time as the visitor's own browser writes it; what isn't one stays as it was typed. */
function inTheirWords(value: string, at: number, options: Intl.DateTimeFormatOptions): string {
  return Number.isNaN(at) ? value : new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(at);
}
const dateWords = (value: string): string =>
  inTheirWords(value, Date.parse(`${value}T12:00Z`), { dateStyle: 'medium' });
const timeWords = (value: string): string =>
  inTheirWords(value, Date.parse(`2000-01-01T${value}Z`), { hour: 'numeric', minute: '2-digit' });

/** Places listed where a finger picks them: taller rows, and room for them above the keyboard. */
const TOUCH_RESULTS = 5;
const touches = (): boolean => matchMedia('(pointer: coarse)').matches;

/** The words drawn in a field's blank. */
const saidOf = (input: HTMLInputElement): HTMLElement =>
  must<HTMLElement>(input.closest('.blank') ?? document.createElement('span'), '.said');

const placeOf = ({ name, label, lat, lon, timeZone, lmtUntil }: Place): BirthPlace => ({
  name,
  label,
  lat,
  lon,
  timeZone,
  lmtUntil,
});

/** Writes each choice's words where the sentence is drawn, without the hours its list gives in brackets. */
function drawChoices(form: HTMLFormElement): void {
  for (const choice of form.querySelectorAll('.choice')) {
    const words = choice.querySelector('select')?.selectedOptions[0]?.textContent?.trim() ?? '';
    must<HTMLElement>(choice, '.said').textContent = words.replace(/\s*\(.*\)$/, '');
  }
}

function must<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`birth form: missing ${selector}`);
  return element;
}

export function attachBirthForm(
  form: HTMLFormElement,
  options: { places: () => Promise<PlaceIndex>; now?: () => number },
): void {
  const now = options.now ?? Date.now;
  const date = must<HTMLInputElement>(form, '#born-date');
  const time = must<HTMLInputElement>(form, '#born-time');
  const placeInput = must<HTMLInputElement>(form, '#born-place');
  const results = must<HTMLUListElement>(form, '[data-place-results]');
  const note = must<HTMLElement>(form, '[data-place-note]');
  const sentence = must<HTMLElement>(form, '[data-sentence]');
  const how = must<HTMLSelectElement>(form, '#born-how');
  const timeBlank = must<HTMLElement>(form, '[data-time]');
  const rough = must<HTMLElement>(form, '[data-rough]');
  const roughSelect = must<HTMLSelectElement>(form, '#born-rough');
  const sexSelect = must<HTMLSelectElement>(form, '#born-sex');
  const labelInput = must<HTMLInputElement>(form, '#born-label');
  const formActions = must<HTMLElement>(form, '[data-form-actions]');
  const confirm = must<HTMLElement>(form, '[data-confirm]');
  const confirmPlace = must<HTMLElement>(form, '[data-confirm-place]');
  const confirmText = must<HTMLElement>(form, '[data-confirm-text]');
  const fold = must<HTMLElement>(form, '[data-fold]');
  const extras = must<HTMLElement>(form, '[data-extras]');
  const foldChoices = [...form.querySelectorAll<HTMLButtonElement>('[data-fold-choice]')];
  const yes = must<HTMLButtonElement>(form, '[data-confirm-yes]');
  const change = must<HTMLButtonElement>(form, '[data-confirm-change]');
  const error = must<HTMLElement>(form, '[data-error]');

  let index: PlaceIndex | null = null;
  let loading: Promise<PlaceIndex> | null = null;
  let shown: Place[] = [];
  let active = -1;
  let chosen: Place | null = null;
  let pending: { details: BirthDetails } | null = null;
  let ready: BirthConfirmed | null = null;

  const asksTime = (): boolean => how.value === 'exact' || how.value === 'rough';
  const sex = (): Sex | null => (sexSelect.value === 'female' || sexSelect.value === 'male' ? sexSelect.value : null);
  /** The words each blank waits with, as the page writes them. */
  const hints = new Map([date, time, placeInput, labelInput].map((input) => [input, saidOf(input).textContent ?? '']));

  function limitDateToToday(): void {
    date.max = localDate(now());
  }

  function syncTimeMode(): void {
    rough.hidden = how.value !== 'rough';
    timeBlank.hidden = !asksTime();
    time.disabled = !asksTime();
  }

  /** Draws the sentence as it stands: each blank's answer, or the word it waits with, and whether nothing is missing. */
  function draw(): void {
    const answers = new Map([
      [date, date.value && dateWords(date.value)],
      [time, time.value && timeWords(time.value)],
      [placeInput, chosen?.name ?? placeInput.value],
      [labelInput, labelInput.value],
    ]);
    for (const [input, answer] of answers) {
      saidOf(input).textContent = answer || (hints.get(input) ?? '');
      input.closest('.blank')?.classList.toggle('is-answered', answer !== '');
    }
    placeInput.closest('.blank')?.classList.toggle('is-chosen', chosen !== null);
    drawChoices(form);
    const dated = date.value >= EARLIEST_DATE;
    form.classList.toggle('is-whole', dated && chosen !== null && (!asksTime() || time.value !== ''));
  }

  let told = '';
  let settling: ReturnType<typeof setTimeout> | undefined;
  /** Tells the page the answers so far, for its sky, whenever they have changed. */
  function tell(): void {
    clearTimeout(settling);
    const detail: Answers = { date: date.value, time: timeMode(), place: chosen ? placeOf(chosen) : null };
    const said = JSON.stringify(detail);
    if (said === told) return;
    told = said;
    form.dispatchEvent(new CustomEvent<Answers>('yuhd:answers', { detail, bubbles: true }));
  }

  /** A date half typed, or emptied to be typed again, is no answer until it is left. */
  function settle(): void {
    if (date.value >= EARLIEST_DATE || document.activeElement !== date) tell();
  }

  function say(text: string): void {
    if (note.textContent !== text) note.textContent = text;
  }

  function closeResults(): void {
    results.hidden = true;
    results.replaceChildren();
    placeInput.setAttribute('aria-expanded', 'false');
    placeInput.removeAttribute('aria-activedescendant');
    shown = [];
    active = -1;
    say('');
  }

  function showResults(found: Place[]): void {
    shown = found;
    active = -1;
    placeInput.removeAttribute('aria-activedescendant');
    results.replaceChildren(
      ...found.map((place, i) => {
        const li = document.createElement('li');
        li.id = `place-option-${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        li.textContent = place.label;
        li.addEventListener('mousedown', (event) => {
          event.preventDefault();
          choose(place);
          if (touches()) placeInput.blur();
        });
        return li;
      }),
    );
    results.hidden = found.length === 0;
    placeInput.setAttribute('aria-expanded', String(found.length > 0));
    say(NOT_LISTED);
  }

  function highlight(next: number): void {
    const items = [...results.children];
    active = Math.max(0, Math.min(items.length - 1, next));
    items.forEach((item, i) => {
      item.setAttribute('aria-selected', String(i === active));
    });
    const current = items[active];
    if (current) placeInput.setAttribute('aria-activedescendant', current.id);
  }

  function setChosen(place: Place | null): void {
    chosen = place;
    placeInput.title = place?.label ?? '';
  }

  function choose(place: Place): void {
    setChosen(place);
    placeInput.value = place.label;
    closeResults();
    draw();
    tell();
  }

  function message(text: string): void {
    closeResults();
    say(text);
  }

  placeInput.addEventListener('input', async () => {
    setChosen(null);
    const query = placeInput.value;
    const typing = document.activeElement === placeInput;
    if (query.trim() === '') {
      closeResults();
      return;
    }
    if (!index) {
      message('Loading places…');
      try {
        loading ??= options.places();
        index = await loading;
      } catch {
        loading = null;
        message("Places didn't load. Check your connection and type again.");
        return;
      }
    }
    if (placeInput.value !== query) return;
    if (typing && document.activeElement !== placeInput) {
      closeResults();
      return;
    }
    const found = index.search(query);
    if (found.length === 0) {
      message(`No match. ${NOT_LISTED}`);
      return;
    }
    showResults(touches() ? found.slice(0, TOUCH_RESULTS) : found);
  });

  placeInput.addEventListener('keydown', (event) => {
    if (results.hidden || shown.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      highlight(active + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      highlight(active - 1);
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      const place = shown[active];
      if (place) choose(place);
    } else if (event.key === 'Escape') {
      closeResults();
    } else if (event.key === 'Tab') {
      const place = event.shiftKey ? undefined : shown[active];
      if (place) choose(place);
      else closeResults();
    }
  });
  // A chosen city shows only its name; its text is selected, so typing puts another in its place.
  for (const back of ['focus', 'click']) {
    placeInput.addEventListener(back, () => {
      if (chosen) setTimeout(() => placeInput.select());
    });
  }
  placeInput.addEventListener('blur', () => {
    setTimeout(() => {
      if (document.activeElement !== placeInput) closeResults();
    }, 120);
  });

  function closeConfirmation(): void {
    confirm.hidden = true;
    formActions.hidden = false;
    ready = null;
    pending = null;
  }

  /** The second step's questions change neither the sky nor what was confirmed. */
  const inExtras = (event: Event): boolean => event.target instanceof Node && extras.contains(event.target);

  form.addEventListener('change', (event) => {
    error.textContent = '';
    syncTimeMode();
    draw();
    if (inExtras(event)) return;
    if (event.target instanceof HTMLSelectElement) tell();
  });

  form.addEventListener('input', (event) => {
    error.textContent = '';
    draw();
    if (inExtras(event)) return;
    if (!confirm.hidden) closeConfirmation();
    clearTimeout(settling);
    if (event.target === date || event.target === time) settling = setTimeout(settle, SETTLE_MS);
  });

  function timeMode(): TimeMode {
    if (how.value === 'unknown') return { kind: 'unknown' };
    if (DAY_PARTS.includes(how.value)) return { kind: 'part', part: how.value as DayPart };
    if (how.value === 'rough')
      return { kind: 'rough', time: time.value, widthMinutes: Number(roughSelect.value) as 15 | 60 | 180 };
    return { kind: 'exact', time: time.value };
  }

  function showConfirmation(resolved: Resolved): void {
    if (!pending) return;
    error.textContent = '';
    confirmPlace.textContent = pending.details.place.label;
    if (resolved.status === 'ambiguous') {
      confirmText.textContent = `${clockText(time.value)} happened twice that night in ${pending.details.place.name}, when the clocks went back. Which one was it?`;
      fold.hidden = false;
      yes.hidden = true;
    } else if (resolved.status === 'ok') {
      confirmText.textContent = confirmationSentence(pending.details, resolved);
      fold.hidden = true;
      yes.hidden = false;
      ready = { ...pending, resolved, sex: sex(), label: '' };
    }
    extras.hidden = yes.hidden;
    formActions.hidden = true;
    confirm.hidden = false;
    (yes.hidden ? foldChoices[0] : yes)?.focus();
  }

  /** Says what is missing or wrong, and goes to the blank it is about. */
  function ask(input: HTMLInputElement, words: string): void {
    error.textContent = words;
    input.focus();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    ready = null;
    if (date.value === '') {
      ask(date, 'Add the date you were born.');
      return;
    }
    if (!chosen) {
      ask(placeInput, 'Choose your birthplace from the list. Not listed? Pick the nearest town.');
      return;
    }
    const details: BirthDetails = {
      place: placeOf(chosen),
      date: date.value,
      time: timeMode(),
      fold: null,
    };
    const resolved = resolveBirth(details, now());
    if (resolved.status === 'invalid') {
      ask(resolved.reason === 'time' ? time : date, invalidText(resolved.reason, details));
      return;
    }
    if (resolved.status === 'skipped') {
      ask(
        time,
        `The clocks in ${details.place.name} jumped past ${clockText(time.value)} that night. Did you mean ${suggestionText(resolved)}?`,
      );
      return;
    }
    pending = { details };
    showConfirmation(resolved);
  });

  for (const button of foldChoices) {
    button.addEventListener('click', () => {
      if (!pending) return;
      const choice = button.dataset['foldChoice'] === 'later' ? 'later' : 'earlier';
      pending = { ...pending, details: { ...pending.details, fold: choice } };
      showConfirmation(resolveBirth(pending.details, now()));
    });
  }

  yes.addEventListener('click', () => {
    if (!ready) return;
    const detail = { ...ready, sex: sex(), label: labelInput.value.trim() };
    closeConfirmation();
    form.dispatchEvent(new CustomEvent<BirthConfirmed>('yuhd:birth', { detail, bubbles: true }));
  });

  change.addEventListener('click', () => {
    closeConfirmation();
    date.focus();
  });

  form.addEventListener('yuhd:prefilled', () => {
    const saved = placeInput.dataset['prefilled'];
    if (saved) setChosen(JSON.parse(saved) as Place);
    draw();
  });

  date.addEventListener('focus', limitDateToToday);
  // Leaving a date or a time settles it at once.
  form.addEventListener('focusout', (event) => {
    if (event.target === date || event.target === time) tell();
  });
  // Leaving a blank can shorten the sentence by a line. It keeps its height while the pointer is down, so the button
  // pressed is still under it when it is let go.
  form.addEventListener('pointerdown', (event) => {
    if (event.target instanceof Node && sentence.contains(event.target)) return;
    sentence.style.height = `${sentence.getBoundingClientRect().height}px`;
  });
  for (const over of ['pointerup', 'pointercancel']) {
    addEventListener(over, () =>
      setTimeout(() => {
        sentence.style.height = '';
      }),
    );
  }
  labelInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    yes.click();
  });
  // A page come back to has its boxes filled again with no event of their own.
  addEventListener('pageshow', draw);
  limitDateToToday();
  syncTimeMode();
  draw();
  // Only now that the script draws them do the native fields go unseen under their words.
  for (const drawn of [sentence, extras]) drawn.classList.add('is-drawn');
}

/** Fills the form from a saved profile's birth details (editing). */
export function prefillBirthForm(
  form: HTMLFormElement,
  value: { details: BirthDetails; sex: Sex | null; label: string },
): void {
  const { details } = value;
  must<HTMLInputElement>(form, '#born-date').value = details.date;
  const time = details.time;
  must<HTMLSelectElement>(form, '#born-how').value = time.kind === 'part' ? time.part : time.kind;
  if (time.kind === 'exact' || time.kind === 'rough') must<HTMLInputElement>(form, '#born-time').value = time.time;
  if (time.kind === 'rough') must<HTMLSelectElement>(form, '#born-rough').value = String(time.widthMinutes);
  const place = must<HTMLInputElement>(form, '#born-place');
  place.value = details.place.label;
  place.dataset['prefilled'] = JSON.stringify(details.place);
  must<HTMLSelectElement>(form, '#born-sex').value = value.sex ?? '';
  must<HTMLInputElement>(form, '#born-label').value = value.label;
  form.dispatchEvent(new Event('change', { bubbles: true }));
  form.dispatchEvent(new Event('yuhd:prefilled'));
}
