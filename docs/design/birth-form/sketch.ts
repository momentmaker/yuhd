import { localSiderealDegrees } from '../../../apps/web/src/scripts/sky/astro';
import { CITIES, type Place, placeForTimeZone, timeZoneOffsetMinutes, zonedTimeToUtc } from '../../../apps/web/src/scripts/sky/places';
import { type FrameInfo, SkyRenderer } from '../../../apps/web/src/scripts/sky/sky-renderer';

const $ = <T extends HTMLElement>(s: string): T => document.querySelector(s) as T;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = $('#stage');
const names = $('#names');
const moment = $('#moment');
const title = $('#title');
const form = $<HTMLFormElement>('#form');
const input = (id: string): HTMLInputElement => $<HTMLInputElement>(`#${id}`);
const pick = (id: string): HTMLSelectElement => $<HTMLSelectElement>(`#${id}`);

let version: 'a' | 'b' = location.hash === '#a' ? 'a' : 'b';
let city: Place | null = null;

// ---- the sky

const here = placeForTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
/** Where the sky is headed, and where it stands on the way: its bodies' moment, its place and the moment its dome is turned to. */
let goal = { at: Date.now(), place: here };
let now = { ...goal, orient: goal.at };
let running = 0;
let horizon = 206;

function nameBodies(info: FrameInfo): void {
  const f = form.getBoundingClientRect();
  const s = stage.getBoundingClientRect();
  const taken = [{ l: f.left - s.left - 14, r: f.right - s.left, t: f.top - s.top, b: f.bottom - s.top }];
  const words = [...info.bodies, info.sun].filter((b) => b.y < horizon - 46 && b.x > 12 && b.x < stage.clientWidth - 40);
  names.replaceChildren(
    ...words.flatMap((b) => {
      const text = b.name === 'Moon' || b.name === 'Sun' ? `the ${b.name}` : b.name;
      const gap = b.name === 'Moon' ? 24 : 13;
      const w = text.length * 8.4;
      const l = b.x + gap + w > stage.clientWidth - 6 ? b.x - gap - w : b.x + gap;
      const box = { l, r: l + w, t: b.y - 11, b: b.y + 11 };
      if (taken.some((o) => box.l < o.r && o.l < box.r && box.t < o.b && o.t < box.b)) return [];
      taken.push(box);
      const span = document.createElement('span');
      span.textContent = text;
      span.style.transform = `translate(${Math.round(l)}px, ${Math.round(b.y - 13)}px)`;
      return [span];
    }),
  );
}
const sky = new SkyRenderer($<HTMLCanvasElement>('#sky'), {
  reducedMotion: still,
  hills: $<HTMLCanvasElement>('#hills'),
  onFrame: nameBodies,
});

const ease = (u: number): number => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

/** Carries the sky from where it stands to another moment and place: bodies glide, the dome turns, the horizon tilts. */
function travel(at: number, place: Place, ms: number): Promise<void> {
  const from = now;
  goal = { at, place };
  const turn =
    ((localSiderealDegrees(new Date(from.orient), from.place.lon) - localSiderealDegrees(new Date(at), place.lon) + 900) % 360) - 180;
  const flips = from.place.lat >= 0 !== place.lat >= 0;
  const me = ++running;
  if (still) {
    now = { at, place, orient: at };
    sky.setMoment(new Date(at), place);
    return Promise.resolve();
  }
  sky.setTrails(true);
  return new Promise((done) => {
    const began = performance.now();
    const step = (t: number): void => {
      if (me !== running) return done();
      const u = Math.min(1, (t - began) / ms);
      const e = ease(u);
      const lat = flips ? (u < 0.5 ? from.place.lat : place.lat) : from.place.lat + (place.lat - from.place.lat) * e;
      if (flips) sky.setSkyFade(Math.max(0.05, Math.abs(1 - 2 * u)));
      now = { at: from.at + (at - from.at) * e, place: { ...place, lat }, orient: at + (turn / 15.041) * 3_600_000 * (1 - e) };
      sky.setMoment(new Date(now.at), now.place, new Date(now.orient));
      if (u < 1) return void requestAnimationFrame(step);
      sky.setTrails(false);
      sky.setSkyFade(1);
      sky.setMoment(new Date(at), place);
      done();
    };
    requestAnimationFrame(step);
  });
}

function fit(): void {
  const wide = innerWidth >= 900;
  const [height, at] = wide ? [640, 512] : version === 'b' ? [252, 206] : [330, 268];
  stage.style.height = `${height}px`;
  horizon = at;
  sky.resize(stage.clientWidth, height, horizon);
}

// ---- the sentence

const PARTS: Record<string, number> = { morning: 9, afternoon: 15, evening: 21, night: 3 };
const asks = (): boolean => ['exactly', 'about'].includes(pick('how').value);
const where = (): Place => city ?? goal.place;
const localClock = (): { hour: number; minute: number } => {
  const t = new Date(goal.at + timeZoneOffsetMinutes(goal.at, goal.place.timeZone) * 60_000);
  return { hour: t.getUTCHours(), minute: t.getUTCMinutes() };
};

/** The moment the sentence says so far; what it doesn't say yet stays as the sky has it. */
function said(): number | null {
  if (!input('date').value) return null;
  const [year = 2000, month = 1, day = 1] = input('date').value.split('-').map(Number);
  if (year < 1800 || year > 2100) return null;
  const how = pick('how').value;
  let clock = localClock();
  if (asks() && input('time').value) {
    const [hour = 0, minute = 0] = input('time').value.split(':').map(Number);
    clock = { hour, minute };
  } else if (how in PARTS) clock = { hour: PARTS[how] as number, minute: 0 };
  else if (how === 'unknown') clock = { hour: 12, minute: 0 };
  return zonedTimeToUtc({ year, month, day, ...clock }, where().timeZone).getTime();
}

const dateWords = (at: number, zone: string): string =>
  new Date(at).toLocaleDateString([], { dateStyle: 'medium', timeZone: zone });
const timeWords = (at: number, zone: string): string =>
  new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: zone });

function complete(): boolean {
  return said() !== null && city !== null && (!asks() || input('time').value !== '');
}

function write(): void {
  const set = (id: string, text: string, hint: string): void => {
    const blank = input(id).closest('.blank') as HTMLElement;
    blank.classList.toggle('has', text !== '');
    (blank.querySelector('.said') as HTMLElement).textContent = text || hint;
  };
  const noon = input('date').value ? Date.parse(`${input('date').value}T12:00:00Z`) : null;
  set('date', noon ? dateWords(noon, 'UTC') : '', 'date');
  const [h, m] = input('time').value.split(':').map(Number);
  set('time', input('time').value ? timeWords(Date.UTC(2000, 0, 1, h, m), 'UTC') : '', 'time');
  set('city', city?.name ?? '', 'city');
  for (const word of document.querySelectorAll<HTMLElement>('.word')) {
    const select = word.querySelector('select') as HTMLSelectElement;
    (word.querySelector('.said') as HTMLElement).textContent = select.selectedOptions[0]?.textContent ?? '';
  }
  $('#time-blank').hidden = !asks();
  $('#within-part').hidden = pick('how').value !== 'about';
  form.classList.toggle('done', complete());
}

async function follow(ms: number): Promise<void> {
  write();
  const at = said();
  if (version === 'b' && (at !== null || city)) {
    const target = at ?? goal.at;
    showMoment(target);
    await travel(target, where(), ms);
  }
}
function showMoment(at: number): void {
  const zone = where().timeZone;
  moment.textContent = `${dateWords(at, zone)}, ${timeWords(at, zone)} · ${where().name}`;
}

input('date').addEventListener('change', () => void follow(2200));
input('time').addEventListener('change', () => void follow(1700));
pick('how').addEventListener('change', () => void follow(1700));
for (const s of document.querySelectorAll('select')) s.addEventListener('change', write);

// ---- the city

const list = $('#cities');
function offer(): void {
  const q = input('city').value.trim().toLowerCase();
  const found = q ? CITIES.filter((c) => c.name.toLowerCase().startsWith(q)).slice(0, 5) : [];
  list.replaceChildren(
    ...found.map((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.name;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        choose(c);
      });
      return b;
    }),
  );
  list.hidden = found.length === 0;
}
function choose(c: Place): void {
  city = c;
  input('city').value = c.name;
  input('city').blur();
  list.hidden = true;
  void follow(2000);
}
input('city').addEventListener('input', offer);
input('city').addEventListener('focus', () => input('city').select());
input('city').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  list.querySelector('button')?.dispatchEvent(new PointerEvent('pointerdown', { cancelable: true }));
});
input('city').addEventListener('blur', () => (list.hidden = true));

// ---- the steps

type Step = 'say' | 'check' | 'yours';
function show(step: Step): void {
  form.dataset['step'] = step;
  title.innerHTML = step === 'yours' ? 'The sky when<br>you arrived.' : 'One sky,<br>three readings.';
  $('#ask').textContent = step === 'yours' ? "That's your sky." : 'Now read yours.';
}
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!complete()) {
    const next = !input('date').value ? 'date' : asks() && !input('time').value ? 'time' : 'city';
    input(next).focus();
    return;
  }
  const at = said() as number;
  const minutes = timeZoneOffsetMinutes(at, where().timeZone);
  const sign = minutes < 0 ? '−' : '+';
  const zone = `UTC${sign}${Math.floor(Math.abs(minutes) / 60)}${minutes % 60 ? `:${String(Math.abs(minutes) % 60).padStart(2, '0')}` : ''}`;
  $('#read-as').textContent = `The clocks in ${where().name} read ${zone} that day.`;
  show('check');
});
$('#yes').addEventListener('click', async () => {
  const at = said() as number;
  showMoment(at);
  if (version === 'a') await travel(at, where(), 4200);
  show('yours');
});
$('#change').addEventListener('click', () => show('say'));
$('#again').addEventListener('click', () => reset());

function reset(): void {
  form.reset();
  city = null;
  moment.textContent = '';
  show('say');
  write();
  void travel(Date.now(), here, 1200);
}
$('#example').addEventListener('click', async () => {
  const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, still ? 0 : ms));
  reset();
  await wait(1300);
  input('date').value = '1990-12-30';
  await follow(2200);
  await wait(350);
  input('time').value = '22:49';
  await follow(1700);
  await wait(350);
  city = CITIES.find((c) => c.name === 'Sydney') as Place;
  input('city').value = city.name;
  await follow(2400);
});
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-version]'))
  button.addEventListener('click', () => {
    version = button.dataset['version'] as 'a' | 'b';
    history.replaceState(null, '', `#${version}`);
    dress();
    reset();
  });
function dress(): void {
  document.body.dataset['version'] = version;
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-version]'))
    b.setAttribute('aria-pressed', String(b.dataset['version'] === version));
  fit();
}

addEventListener('resize', fit);
write();
show('say');
sky.setMoment(new Date(goal.at), goal.place);
dress();
sky.start();
