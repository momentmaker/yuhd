import type { BirthInput, ConventionsOverride } from '@yuhd/engine';
import { type BirthDetails, type Resolved, resolveBirth, type TimeMode } from '../birth/resolve.ts';
import { type ConventionSystem, DEFAULTS } from '../chart/conventions.ts';
import { isTickId, isVoice, placesFrom, type ReadingRequest, requestProblem } from '../reading/menu.ts';
import type { ReadingRecord, ReadingSource, ThreadTurn } from '../reading/record.ts';
import { newProfile, type Profile, type ProfileStore } from './profiles.ts';

/** Version 2 carries each profile's kept readings (spec §6.2); version 1 files still import. */
export const YUHD_VERSION = 2;
/** The longest reading, prompt or follow-up a file may carry: the paste box's own limit (spec §3.4). */
const MAX_TEXT = 200_000;
/** Past this a file is no backup yuhd wrote: room for about 3,000 readings as long as real ones, prompts included. */
const MAX_CHARS = 100_000_000;
const NOT_YUHD = "This isn't a yuhd file.";

export type ExportedProfile = Pick<Profile, 'label' | 'createdAt' | 'updatedAt' | 'details' | 'sex' | 'conventions'>;
/** A kept reading in a file: no ids (a device gives its own) and no ID set (rebuilt, never trusted). */
export type ExportedReading = Omit<ReadingRecord, 'id' | 'profileId' | 'state' | 'ids'>;
export type ImportReady = {
  exported: ExportedProfile;
  resolved: Extract<Resolved, { status: 'ok' }>;
  readings: ExportedReading[];
};
export type ImportDecision = 'keep-both' | 'replace';

const SYSTEMS: readonly ConventionSystem[] = ['jyotish', 'humanDesign', 'bazi'];
const TIME_FIELDS: Readonly<Record<TimeMode['kind'], readonly string[]>> = {
  exact: ['kind', 'time'],
  rough: ['kind', 'time', 'widthMinutes'],
  part: ['kind', 'part'],
  unknown: ['kind'],
};

/** The fields named in `keys`, in the value's own order so a profile's export still matches it: a file plants no other. */
function only<T>(value: T, keys: readonly string[]): T {
  return Object.fromEntries(Object.entries(value as object).filter(([key]) => keys.includes(key))) as T;
}

function ownDetails(d: BirthDetails): BirthDetails {
  return {
    ...only(d, ['place', 'date', 'time', 'fold']),
    place: only(d.place, ['name', 'label', 'lat', 'lon', 'timeZone', 'lmtUntil']),
    time: only(d.time, TIME_FIELDS[d.time.kind]),
  };
}

function ownConventions(c: ConventionsOverride): ConventionsOverride {
  return Object.fromEntries(
    Object.entries(only(c, SYSTEMS)).map(([system, chosen]) => [
      system,
      only(chosen, Object.keys(DEFAULTS[system as ConventionSystem])),
    ]),
  );
}

function ownInput(i: BirthInput): BirthInput {
  return {
    ...only(i, ['time', 'lat', 'lon', 'sex']),
    time: only(i.time, i.time.known ? ['known', 'utc'] : ['known', 'windowStartUtc', 'windowEndUtc']),
  };
}

/** A profile's own fields, at every depth. */
function exportedProfile(p: ExportedProfile): ExportedProfile {
  return {
    label: p.label,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    details: ownDetails(p.details),
    sex: p.sex,
    conventions: ownConventions(p.conventions),
  };
}

/** A request's own fields; its places are cleaned the same way, and left out where it has none. */
function ownRequest(request: ReadingRequest): ReadingRequest {
  const places = placesFrom(request.places);
  return {
    ...only(request, ['ticks', 'voice', 'question', 'child']),
    ticks: [...request.ticks],
    question: request.question.trim(),
    ...(places ? { places } : {}),
  };
}

/** Only a reading's own fields, named one by one at every depth: nothing else on the record, or in a file, is carried over. */
function exportedReading(r: ExportedReading): ExportedReading {
  return {
    createdAt: r.createdAt,
    keptAt: r.keptAt,
    request: r.request && ownRequest(r.request),
    promptDate: r.promptDate,
    asOfUtc: r.asOfUtc,
    promptVersion: r.promptVersion,
    engineVersion: r.engineVersion,
    input: ownInput(r.input),
    conventions: ownConventions(r.conventions),
    prompt: r.prompt,
    source: only(r.source, r.source.path === 'copy' ? ['path'] : ['path', 'provider', 'model']),
    text: r.text,
    thread: r.thread.map((turn) => only(turn, ['role', 'text', 'at'])),
    stoppedEarly: r.stoppedEarly,
  };
}

/** The profiles and, under each, its kept readings; waiting prompts stay on the device. */
export function exportProfiles(
  profiles: readonly Profile[],
  now: Date = new Date(),
  readings: readonly ReadingRecord[] = [],
): string {
  const file = {
    format: 'yuhd',
    version: YUHD_VERSION,
    exportedAt: now.toISOString(),
    profiles: profiles.map(({ id, label, createdAt, updatedAt, details, sex, conventions }) => ({
      label,
      createdAt,
      updatedAt,
      details,
      sex,
      conventions,
      readings: readings.filter((r) => r.profileId === id && r.state === 'kept').map(exportedReading),
    })),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

export function exportFileName(now: Date): string {
  return `yuhd-${now.toISOString().slice(0, 10)}.yuhd`;
}

/** Hands the file to the browser as a download under this name. */
export function saveBlob(name: string, file: Blob): void {
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Hands the text to the browser as a file download under this name. */
export function saveFile(name: string, text: string): void {
  saveBlob(name, new Blob([text], { type: 'application/json' }));
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isDate = (v: unknown): boolean => isString(v) && !Number.isNaN(Date.parse(v));

function isTimeZone(v: unknown): boolean {
  if (!isString(v)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: v });
    return true;
  } catch {
    return false;
  }
}

function isTimeMode(v: unknown): v is TimeMode {
  if (!isObject(v)) return false;
  switch (v['kind']) {
    case 'exact':
      return isString(v['time']);
    case 'rough':
      return isString(v['time']) && [15, 60, 180].includes(v['widthMinutes'] as number);
    case 'part':
      return ['night', 'morning', 'afternoon', 'evening'].includes(v['part'] as string);
    case 'unknown':
      return true;
    default:
      return false;
  }
}

function isDetails(v: unknown): v is BirthDetails {
  if (!isObject(v) || !isObject(v['place'])) return false;
  const p = v['place'];
  return (
    isString(p['name']) &&
    isString(p['label']) &&
    isNumber(p['lat']) &&
    Math.abs(p['lat']) <= 90 &&
    isNumber(p['lon']) &&
    Math.abs(p['lon']) <= 180 &&
    isTimeZone(p['timeZone']) &&
    (p['lmtUntil'] === null || isNumber(p['lmtUntil'])) &&
    isString(v['date']) &&
    isTimeMode(v['time']) &&
    (v['fold'] === null || v['fold'] === 'earlier' || v['fold'] === 'later')
  );
}

function isConventions(v: unknown): boolean {
  if (!isObject(v)) return false;
  return Object.entries(v).every(
    ([key, value]) =>
      ['jyotish', 'humanDesign', 'bazi'].includes(key) &&
      isObject(value) &&
      Object.values(value).every((x) => isString(x) || isNumber(x)),
  );
}

const isText = (v: unknown, max = MAX_TEXT): v is string => isString(v) && v.length <= max;
/** A calendar date that exists: 2026-02-31 does not, though Date.parse rolls it into March. */
const isLocalDate = (v: unknown): boolean =>
  isString(v) &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  isDate(v) &&
  new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
/** An instant as yuhd writes one, a date and a time: "1" parses as a date too, but no device wrote it. */
const isInstant = (v: unknown): v is string => isString(v) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v) && isDate(v);
/** Another device's clock may run ahead of this one: a reading made up to a week "later" still imports. */
const CLOCK_SLACK_MS = 7 * 86_400_000;

function isBirthInput(v: unknown): v is BirthInput {
  if (!isObject(v) || !isObject(v['time'])) return false;
  const t = v['time'];
  const time =
    t['known'] === true
      ? isInstant(t['utc'])
      : t['known'] === false &&
        isInstant(t['windowStartUtc']) &&
        isInstant(t['windowEndUtc']) &&
        Date.parse(t['windowEndUtc']) >= Date.parse(t['windowStartUtc']);
  return (
    time &&
    isNumber(v['lat']) &&
    Math.abs(v['lat']) <= 90 &&
    isNumber(v['lon']) &&
    Math.abs(v['lon']) <= 180 &&
    (v['sex'] === null || v['sex'] === 'female' || v['sex'] === 'male')
  );
}

function isRequest(v: unknown): v is ReadingRequest {
  if (!isObject(v)) return false;
  const { ticks, voice, question, child } = v;
  if (!Array.isArray(ticks) || !ticks.every(isTickId) || !isVoice(voice) || !isString(question)) return false;
  const places = placesFrom(v['places']);
  if (typeof child !== 'boolean' || places === null) return false;
  return requestProblem({ ticks, voice, question, child, ...(places ? { places } : {}) }) === null;
}

function isSource(v: unknown): v is ReadingSource {
  if (!isObject(v)) return false;
  if (v['path'] === 'copy') return true;
  return (v['path'] === 'own-key' || v['path'] === 'free') && isText(v['provider'], 200) && isText(v['model'], 200);
}

function isTurn(v: unknown): v is ThreadTurn {
  return isObject(v) && (v['role'] === 'visitor' || v['role'] === 'reader') && isText(v['text']) && isInstant(v['at']);
}

/** When the birth began: its instant, or the start of its range. */
const birthStartMs = (input: BirthInput): number =>
  Date.parse(input.time.known ? input.time.utc : input.time.windowStartUtc);

/** A kept reading as yuhd writes one, with dates that exist and a timing taken between the birth and now. */
function isExportedReading(v: unknown, nowMs: number): v is ExportedReading {
  return (
    isObject(v) &&
    isInstant(v['createdAt']) &&
    isInstant(v['keptAt']) &&
    (v['request'] === null || isRequest(v['request'])) &&
    isLocalDate(v['promptDate']) &&
    isBirthInput(v['input']) &&
    isInstant(v['asOfUtc']) &&
    Date.parse(v['asOfUtc']) >= birthStartMs(v['input']) &&
    Date.parse(v['asOfUtc']) <= nowMs + CLOCK_SLACK_MS &&
    (v['promptVersion'] === null || (Number.isInteger(v['promptVersion']) && Number(v['promptVersion']) >= 1)) &&
    isText(v['engineVersion'], 40) &&
    isConventions(v['conventions']) &&
    (v['prompt'] === null || isText(v['prompt'])) &&
    isSource(v['source']) &&
    isText(v['text']) &&
    v['text'].trim() !== '' &&
    Array.isArray(v['thread']) &&
    v['thread'].every(isTurn) &&
    typeof v['stoppedEarly'] === 'boolean'
  );
}

/** A file's readings for one profile: none before version 2; null when any is damaged. */
function readingsIn(item: Record<string, unknown>, version: number, nowMs: number): ExportedReading[] | null {
  if (version < 2) return [];
  const list = item['readings'];
  return Array.isArray(list) && list.every((reading) => isExportedReading(reading, nowMs)) ? list : null;
}

function isExported(v: unknown): v is ExportedProfile {
  return (
    isObject(v) &&
    isString(v['label']) &&
    v['label'].length <= 60 &&
    isDate(v['createdAt']) &&
    isDate(v['updatedAt']) &&
    (v['sex'] === null || v['sex'] === 'female' || v['sex'] === 'male') &&
    isConventions(v['conventions']) &&
    isDetails(v['details'])
  );
}

export function parseYuhdFile(
  text: string,
  nowMs: number = Date.now(),
): { ok: true; profiles: ImportReady[] } | { ok: false; reason: string } {
  if (text.length > MAX_CHARS) return { ok: false, reason: 'This file is too large to be a yuhd file.' };
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, reason: NOT_YUHD };
  }
  if (!isObject(file) || file['format'] !== 'yuhd' || !isNumber(file['version'])) {
    return { ok: false, reason: NOT_YUHD };
  }
  if (file['version'] > YUHD_VERSION) {
    return {
      ok: false,
      reason: 'This file was made by a newer yuhd. Reload the page to get the latest version, then try again.',
    };
  }
  const list = file['profiles'];
  if (!Array.isArray(list) || list.length === 0) return { ok: false, reason: 'This file has no profiles in it.' };
  const version = Number(file['version']);
  const profiles: ImportReady[] = [];
  for (const [i, item] of list.entries()) {
    const readings = isExported(item) ? readingsIn(item, version, nowMs) : null;
    if (!isExported(item) || !readings) {
      return { ok: false, reason: `Profile ${i + 1} in this file is damaged, so nothing was imported.` };
    }
    const exported = exportedProfile(item);
    const resolved = resolveBirth(exported.details, nowMs);
    if (resolved.status !== 'ok') {
      return {
        ok: false,
        reason: `Profile ${i + 1} in this file has a birth time that can't be read, so nothing was imported.`,
      };
    }
    profiles.push({ exported, resolved, readings: readings.map(exportedReading) });
  }
  return { ok: true, profiles };
}

export function findMatch(
  existing: readonly Profile[],
  incoming: Pick<ExportedProfile, 'label' | 'sex' | 'details'>,
): Profile | undefined {
  const key = JSON.stringify([incoming.label, incoming.sex, incoming.details]);
  return existing.find((p) => JSON.stringify([p.label, p.sex, p.details]) === key);
}

export async function importProfiles(
  store: ProfileStore,
  ready: readonly ImportReady[],
  decide: (existing: Profile, incoming: ExportedProfile) => ImportDecision | Promise<ImportDecision>,
  now: Date = new Date(),
): Promise<{ added: number; replaced: number }> {
  const existing = await store.list();
  const writes: Profile[] = [];
  const readingWrites: ReadingRecord[] = [];
  let replaced = 0;
  for (const { exported, resolved, readings } of ready) {
    const match = findMatch(existing, exported);
    const decision = match ? await decide(match, exported) : 'keep-both';
    const made = newProfile({ details: exported.details, resolved, sex: exported.sex, label: exported.label, now });
    const replacing = match && decision === 'replace' ? match : null;
    if (replacing) {
      writes.push({ ...made, id: replacing.id, createdAt: replacing.createdAt, conventions: exported.conventions });
      replaced++;
    } else {
      writes.push({ ...made, createdAt: exported.createdAt, conventions: exported.conventions });
    }
    const profileId = replacing?.id ?? made.id;
    // Replacing a profile with its own export brings back no second copy of a reading it already has.
    const kept = replacing ? await store.readings(replacing.id) : [];
    for (const reading of readings) {
      if (kept.some((k) => k.createdAt === reading.createdAt && k.text === reading.text)) continue;
      readingWrites.push({
        ...exportedReading(reading),
        id: crypto.randomUUID(),
        profileId,
        state: 'kept',
        ids: null,
        imported: true,
      });
    }
  }
  await store.putMany(writes, readingWrites);
  return { added: writes.length - replaced, replaced };
}
