import { DISPOSABLE_DOMAINS } from './disposable-domains.ts';

const GMAIL = new Set(['gmail.com', 'googlemail.com']);
let disposable: Set<string> | null = null;

/**
 * A plain address: dot-separated words of the letters mail allows unquoted, and a domain of ASCII labels. Brackets,
 * quotes, commas and comments are left out, since mail reads `<ana@gmail.com>` or `ana(x)@gmail.com` as ana's own.
 */
const PLAIN = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

/**
 * The address a code is sent to: as the visitor typed it, its case and `+tag` kept, but with full-width letters made
 * plain and a trailing dot dropped, the forms mail delivers to the same inbox. Null for anything but a plain address.
 */
export function addressOf(raw: string): string | null {
  const email = raw.normalize('NFKC').trim().replace(/\.$/, '');
  return email.length <= 254 && PLAIN.test(email) ? email : null;
}

/**
 * An email as the ledger knows it (spec §3): the plain address, lowercased, any `+tag` dropped, and in Gmail the dots
 * dropped too, so one inbox can't pass as many. Null for anything that isn't a plain address.
 */
export function cleanEmail(raw: string): string | null {
  const email = addressOf(raw)?.toLowerCase();
  if (!email) return null;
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
