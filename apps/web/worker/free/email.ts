import { DISPOSABLE_DOMAINS } from './disposable-domains.ts';

const GMAIL = new Set(['gmail.com', 'googlemail.com']);
let disposable: Set<string> | null = null;

/**
 * An email as the ledger knows it (spec §3): lowercased, any `+tag` dropped, and in Gmail the dots dropped too, so one
 * inbox can't pass as many. Null for anything that isn't an address.
 */
export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  const at = email.lastIndexOf('@');
  let local = email.slice(0, at).split('+')[0] ?? '';
  let domain = email.slice(at + 1);
  if (GMAIL.has(domain)) {
    local = local.replaceAll('.', '');
    domain = 'gmail.com';
  }
  return local ? `${local}@${domain}` : null;
}

/** Whether an email's domain, or a domain it sits under, is on the disposable blocklist (spec §6). */
export function isDisposable(email: string): boolean {
  disposable ??= new Set(DISPOSABLE_DOMAINS.split('\n'));
  const parts = email.slice(email.lastIndexOf('@') + 1).split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    if (disposable.has(parts.slice(i).join('.'))) return true;
  }
  return false;
}
