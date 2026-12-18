import { forgetSky, loadKeptSky } from '../../scripts/sky/kept-sky.ts';
import { CITIES } from '../../scripts/sky/places.ts';
import { type BirthDetails, resolveBirth } from '../birth/resolve.ts';
import { newProfile, type Profile, type ProfileStore } from './profiles.ts';

function localParts(iso: string, timeZone: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** Moves the home page's old localStorage kept sky into a profile, once. */
export async function migrateKeptSky(
  store: ProfileStore,
  storage: Storage | undefined = globalThis.localStorage,
  now: Date = new Date(),
): Promise<Profile | null> {
  const kept = loadKeptSky(storage);
  if (!kept) return null;
  const city = CITIES.find((c) => c.name === kept.place);
  if (!city) return null;
  const { date, time } = localParts(kept.at, city.timeZone);
  const base: BirthDetails = {
    place: { name: city.name, label: city.name, lat: city.lat, lon: city.lon, timeZone: city.timeZone, lmtUntil: null },
    date,
    time: kept.timeKnown ? { kind: 'exact', time } : { kind: 'unknown' },
    fold: null,
  };
  let details = base;
  let resolved = resolveBirth(details, now.getTime());
  if (resolved.status === 'ambiguous') {
    details = { ...base, fold: resolved.later.utcMs === Date.parse(kept.at) ? 'later' : 'earlier' };
    resolved = resolveBirth(details, now.getTime());
  }
  if (resolved.status !== 'ok') return null;
  const profile = newProfile({ details, resolved, sex: null, label: '', now });
  await store.put(profile);
  if (!(await store.setting('activeProfile'))) await store.setSetting('activeProfile', profile.id);
  if (store.persistent) forgetSky(storage);
  return profile;
}
