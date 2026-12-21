import { type BirthDetails, type Resolved, resolveBirth, type TimeMode } from '../birth/resolve.ts';
import { newProfile, type Profile, type ProfileStore } from './profiles.ts';

export const YUHD_VERSION = 1;
const MAX_CHARS = 5_000_000;
const NOT_YUHD = "This isn't a yuhd file.";

export type ExportedProfile = Pick<Profile, 'label' | 'createdAt' | 'updatedAt' | 'details' | 'sex' | 'conventions'>;
export type ImportReady = { exported: ExportedProfile; resolved: Extract<Resolved, { status: 'ok' }> };
export type ImportDecision = 'keep-both' | 'replace';

export function exportProfiles(profiles: readonly Profile[], now: Date = new Date()): string {
  const file = {
    format: 'yuhd',
    version: YUHD_VERSION,
    exportedAt: now.toISOString(),
    profiles: profiles.map(({ label, createdAt, updatedAt, details, sex, conventions }) => ({
      label,
      createdAt,
      updatedAt,
      details,
      sex,
      conventions,
    })),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

export function exportFileName(now: Date): string {
  return `yuhd-${now.toISOString().slice(0, 10)}.yuhd`;
}

/** Hands the text to the browser as a file download under this name. */
export function saveFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  const profiles: ImportReady[] = [];
  for (const [i, item] of list.entries()) {
    if (!isExported(item)) {
      return { ok: false, reason: `Profile ${i + 1} in this file is damaged, so nothing was imported.` };
    }
    const resolved = resolveBirth(item.details, nowMs);
    if (resolved.status !== 'ok') {
      return {
        ok: false,
        reason: `Profile ${i + 1} in this file has a birth time that can't be read, so nothing was imported.`,
      };
    }
    profiles.push({ exported: item, resolved });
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
  let replaced = 0;
  for (const { exported, resolved } of ready) {
    const match = findMatch(existing, exported);
    const decision = match ? await decide(match, exported) : 'keep-both';
    const made = newProfile({ details: exported.details, resolved, sex: exported.sex, label: exported.label, now });
    if (match && decision === 'replace') {
      writes.push({ ...made, id: match.id, createdAt: match.createdAt, conventions: exported.conventions });
      replaced++;
    } else {
      writes.push({ ...made, createdAt: exported.createdAt, conventions: exported.conventions });
    }
  }
  await store.putMany(writes);
  return { added: writes.length - replaced, replaced };
}
