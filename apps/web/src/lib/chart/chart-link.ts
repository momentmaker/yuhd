import { newProfile, type Profile } from '../storage/profiles.ts';
import { exportProfiles, parseYuhdFile } from '../storage/yuhd-file.ts';

export type ChartTarget =
  { kind: 'profile'; id: string } | { kind: 'payload'; text: string } | { kind: 'damaged' } | { kind: 'active' };

const PAYLOAD = 'yuhd=';
const PROFILE_ID = /^[0-9a-f-]{36}$/;

/** Where "Open my charts" goes: the profile's ID, or, from a window that can't keep anything, its birth details. */
export function chartHref(profile: Profile, persistent: boolean, now: Date = new Date()): string {
  if (persistent) return `/chart#${profile.id}`;
  const compact = JSON.stringify(JSON.parse(exportProfiles([profile], now)));
  return `/chart#${PAYLOAD}${toBase64Url(compact)}`;
}

export function chartTarget(hash: string): ChartTarget {
  const fragment = hash.startsWith('#') ? hash.slice(1) : hash;
  if (PROFILE_ID.test(fragment)) return { kind: 'profile', id: fragment };
  if (fragment.startsWith(PAYLOAD)) {
    const text = fromBase64Url(fragment.slice(PAYLOAD.length));
    return text === null ? { kind: 'damaged' } : { kind: 'payload', text };
  }
  return { kind: 'active' };
}

/** The profile a can't-keep window carried here, checked like an imported .yuhd file; its chart is computed afresh. */
export function profileFromPayload(text: string, now: Date): Profile | null {
  const parsed = parseYuhdFile(text, now.getTime());
  const first = parsed.ok ? parsed.profiles[0] : undefined;
  if (!first) return null;
  const { exported, resolved } = first;
  return {
    ...newProfile({ details: exported.details, resolved, sex: exported.sex, label: exported.label, now }),
    createdAt: exported.createdAt,
    conventions: exported.conventions,
  };
}

function toBase64Url(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Null when the fragment is not base64url-encoded UTF-8: the link was cut short or changed on its way here. */
function fromBase64Url(value: string): string | null {
  try {
    const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}
