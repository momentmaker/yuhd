import { clockText, confirmationSentence, suggestionText } from '../lib/birth/confirm';
import {
  type BirthDetails,
  type DayPart,
  type InvalidReason,
  type Resolved,
  resolveBirth,
  type TimeMode,
} from '../lib/birth/resolve';
import type { Place, PlaceIndex } from '../lib/places/places';

export type Sex = 'female' | 'male';
export type BirthConfirmed = {
  details: BirthDetails;
  resolved: Extract<Resolved, { status: 'ok' }>;
  sex: Sex | null;
  label: string;
};

const DAY_PARTS: readonly string[] = ['night', 'morning', 'afternoon', 'evening'];
const NOT_LISTED = 'Not listed? Pick the nearest town.';
const INVALID: Readonly<Record<Exclude<InvalidReason, 'date-skipped'>, string>> = {
  date: "That date doesn't exist. Check the day and month.",
  time: 'Add the time, or choose "roughly" or "I don\'t know".',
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
  const rough = must<HTMLElement>(form, '[data-rough]');
  const roughSelect = must<HTMLSelectElement>(form, '#born-rough');
  const labelInput = must<HTMLInputElement>(form, '#born-label');
  const formActions = must<HTMLElement>(form, '[data-form-actions]');
  const confirm = must<HTMLElement>(form, '[data-confirm]');
  const confirmPlace = must<HTMLElement>(form, '[data-confirm-place]');
  const confirmText = must<HTMLElement>(form, '[data-confirm-text]');
  const fold = must<HTMLElement>(form, '[data-fold]');
  const foldChoices = [...form.querySelectorAll<HTMLButtonElement>('[data-fold-choice]')];
  const yes = must<HTMLButtonElement>(form, '[data-confirm-yes]');
  const change = must<HTMLButtonElement>(form, '[data-confirm-change]');
  const error = must<HTMLElement>(form, '[data-error]');

  let index: PlaceIndex | null = null;
  let loading: Promise<PlaceIndex> | null = null;
  let shown: Place[] = [];
  let active = -1;
  let chosen: Place | null = null;
  let pending: { details: BirthDetails; sex: Sex | null; label: string } | null = null;
  let ready: BirthConfirmed | null = null;

  const mode = (): string => form.querySelector<HTMLInputElement>('input[name="mode"]:checked')?.value ?? 'exact';
  const sex = (): Sex | null => {
    const value = form.querySelector<HTMLInputElement>('input[name="sex"]:checked')?.value;
    return value === 'female' || value === 'male' ? value : null;
  };

  function limitDateToToday(): void {
    date.max = localDate(now());
  }

  function syncTimeMode(): void {
    const m = mode();
    rough.hidden = m !== 'rough';
    time.disabled = m === 'unknown' || (m === 'rough' && DAY_PARTS.includes(roughSelect.value));
  }

  /** Marks the date and the time while each is empty: an iPhone shows nothing there, so the stylesheet puts a word in. */
  function syncEmpty(): void {
    for (const input of [date, time]) input.toggleAttribute('data-empty', input.value === '');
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
    showResults(found);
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

  form.addEventListener('change', () => {
    error.textContent = '';
    syncTimeMode();
  });

  form.addEventListener('input', () => {
    error.textContent = '';
    if (!confirm.hidden) closeConfirmation();
  });

  function timeMode(): TimeMode {
    const m = mode();
    if (m === 'unknown') return { kind: 'unknown' };
    if (m === 'rough') {
      const value = roughSelect.value;
      if (DAY_PARTS.includes(value)) return { kind: 'part', part: value as DayPart };
      return { kind: 'rough', time: time.value, widthMinutes: Number(value) as 15 | 60 | 180 };
    }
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
      ready = { ...pending, resolved };
    }
    formActions.hidden = true;
    confirm.hidden = false;
    (yes.hidden ? foldChoices[0] : yes)?.focus();
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    ready = null;
    if (date.value === '') {
      error.textContent = 'Add the date you were born.';
      return;
    }
    if (!chosen) {
      error.textContent = 'Choose your birthplace from the list. Not listed? Pick the nearest town.';
      return;
    }
    const details: BirthDetails = {
      place: {
        name: chosen.name,
        label: chosen.label,
        lat: chosen.lat,
        lon: chosen.lon,
        timeZone: chosen.timeZone,
        lmtUntil: chosen.lmtUntil,
      },
      date: date.value,
      time: timeMode(),
      fold: null,
    };
    const resolved = resolveBirth(details, now());
    if (resolved.status === 'invalid') {
      error.textContent = invalidText(resolved.reason, details);
      return;
    }
    if (resolved.status === 'skipped') {
      error.textContent = `The clocks in ${details.place.name} jumped past ${clockText(time.value)} that night. Did you mean ${suggestionText(resolved)}?`;
      return;
    }
    pending = { details, sex: sex(), label: labelInput.value.trim() };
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
    const detail = ready;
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
  });

  date.addEventListener('focus', limitDateToToday);
  form.addEventListener('input', syncEmpty);
  form.addEventListener('change', syncEmpty);
  // A page come back to has its boxes filled again with no event of their own.
  addEventListener('pageshow', syncEmpty);
  limitDateToToday();
  syncTimeMode();
  syncEmpty();
}

/** Fills the form from a saved profile's birth details (editing). */
export function prefillBirthForm(
  form: HTMLFormElement,
  value: { details: BirthDetails; sex: Sex | null; label: string },
): void {
  const { details } = value;
  must<HTMLInputElement>(form, '#born-date').value = details.date;
  const time = details.time;
  const modeValue = time.kind === 'exact' ? 'exact' : time.kind === 'unknown' ? 'unknown' : 'rough';
  must<HTMLInputElement>(form, `input[name="mode"][value="${modeValue}"]`).checked = true;
  if (time.kind === 'exact' || time.kind === 'rough') must<HTMLInputElement>(form, '#born-time').value = time.time;
  if (time.kind === 'rough') must<HTMLSelectElement>(form, '#born-rough').value = String(time.widthMinutes);
  if (time.kind === 'part') must<HTMLSelectElement>(form, '#born-rough').value = time.part;
  const place = must<HTMLInputElement>(form, '#born-place');
  place.value = details.place.label;
  place.dataset['prefilled'] = JSON.stringify(details.place);
  must<HTMLInputElement>(form, `input[name="sex"][value="${value.sex ?? ''}"]`).checked = true;
  must<HTMLInputElement>(form, '#born-label').value = value.label;
  form.dispatchEvent(new Event('change', { bubbles: true }));
  form.dispatchEvent(new Event('yuhd:prefilled'));
}
