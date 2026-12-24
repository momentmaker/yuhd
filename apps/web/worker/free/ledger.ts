import type { Provider } from './config.ts';
import { sameText } from './crypto.ts';
import { preferredProvider, released, utcDay } from './schedule.ts';
import type { Sql } from './sql.ts';

const MINUTE = 60_000;
const DAY = 86_400_000;
/**
 * How long a code holds its slot, and how long a reading not yet begun, failed, or begun but silent (a hung stream, or
 * the Worker cut off before any words) keeps it (spec §2).
 */
const HOLD_MS = 10 * MINUTE;
const RETRY_MS = 10 * MINUTE;
/** How long a provider rests after its spend cap, a refused key or an unknown model (spec §5). */
const PAUSE_MS = 60 * MINUTE;
/** How long a reading's follow-ups stay open (spec §2). */
const READING_MS = 7 * DAY;
const CODE_TRIES = 5;
/** The codes an email may be sent while its hold lives, and the least time between two (the review's inbox flood). */
const CODE_SENDS = 3;
const RESEND_GAP_MS = MINUTE;
/** A reading that fails before any text may be begun again once; a second failure hands its slot back. */
const FAILURES = 2;
const EMAIL_DAYS = 30;
/** The hash kept for the code of an email within its 30 days: no code's hash is empty, so none matches it (spec §4). */
const NO_CODE = '';
const HOLDS_PER_EMAIL = 1;
const HOLDS_PER_IP = 2;

/** What the ledger is told by configuration (spec §7). */
export type LedgerRules = { perDay: number; followUps: number; anthropicModel: string; openaiModel: string | null };

export type LedgerStatus = { open: number; next: number; paused: boolean };
/** An email within its 30 days: the day of its free reading, and the day its next opens. */
export type Recent = { day: string; again: string };
export type HoldResult =
  /**
   * `fresh` is false for another code sent for a hold that already lives. `recent` is set for an email within its 30
   * days, held a slot like any other but sent a note in place of a code, which nothing verifies (spec §4).
   */
  | { ok: true; heldUntil: number; fresh: boolean; recent: Recent | null }
  | { ok: false; kind: 'none-open'; next: number }
  | { ok: false; kind: 'too-many' }
  | { ok: false; kind: 'paused' };
export type VerifyResult =
  | { ok: true; reading: string; provider: Provider; model: string; expires: number }
  | { ok: false; kind: 'wrong-code'; triesLeft: number }
  | { ok: false; kind: 'lapsed' };
export type BeginResult = { ok: true } | { ok: false; kind: 'token' | 'written' | 'writing' | 'no-more' | 'chart' };

type ReadingRow = {
  id: string;
  day: string;
  idx: number;
  /** Null once the reading's words have come: only handing a slot back needs it. */
  email: string | null;
  provider: string;
  model: string;
  state: string;
  failures: number;
  follow_ups: number;
  chart_key: string | null;
};

/**
 * The free readings' ledger (spec §4): today's slots, the codes holding them, each email's last free reading, the
 * holds each email and IP has made today, the readings and their follow-ups, and a provider resting (spec §5).
 * Every method runs to its end before the next begins (inside the Durable Object), so no slot is given twice.
 */
export class Ledger {
  readonly #sql: Sql;
  readonly #rules: LedgerRules;

  constructor(sql: Sql, rules: LedgerRules) {
    this.#sql = sql;
    this.#rules = rules;
    for (const table of [
      'CREATE TABLE IF NOT EXISTS slots (day TEXT, idx INTEGER, state TEXT, provider TEXT, held_until INTEGER, PRIMARY KEY (day, idx))',
      'CREATE TABLE IF NOT EXISTS codes (email TEXT PRIMARY KEY, day TEXT, idx INTEGER, hash TEXT, tries INTEGER, expires INTEGER, sends INTEGER, last_sent INTEGER, who TEXT)',
      'CREATE TABLE IF NOT EXISTS emails (email TEXT PRIMARY KEY, day TEXT)',
      'CREATE TABLE IF NOT EXISTS holds (day TEXT, who TEXT, count INTEGER, PRIMARY KEY (day, who))',
      'CREATE TABLE IF NOT EXISTS readings (id TEXT PRIMARY KEY, day TEXT, idx INTEGER, email TEXT, provider TEXT, model TEXT, state TEXT, failures INTEGER, retry_until INTEGER, follow_ups INTEGER, expires INTEGER, chart_key TEXT)',
      'CREATE TABLE IF NOT EXISTS paused (provider TEXT PRIMARY KEY, until INTEGER)',
    ]) {
      sql.exec(table);
    }
    // A codes table made before it kept the IP that asked (plan 4a) gains the column, so a corrected address can free
    // a mistake's hold (a deferred minor).
    const columns = sql.exec<{ name: string }>('PRAGMA table_info(codes)').toArray();
    if (!columns.some((column) => column.name === 'who')) sql.exec('ALTER TABLE codes ADD COLUMN who TEXT');
  }

  /** How many slots are open now, when the next opens, and whether neither provider can serve. */
  status(nowMs: number): LedgerStatus {
    const r = this.#tidy(nowMs);
    const paused = !this.#serves('anthropic') && !this.#serves('openai');
    const open = paused ? 0 : this.#openSlots(r.day, r.count).length;
    return { open, next: r.next, paused };
  }

  /**
   * Holds the earliest open slot for a code, for 10 minutes. An email asking again while its hold lives gets a new
   * code for the same slot and time, which isn't another hold. An email within its 30 days is held a slot all the
   * same, its code matching nothing, so its answer tells no one else it has had a free reading (spec §4).
   */
  hold(input: { email: string; ip: string; codeHash: string; nowMs: number; replaces?: string }): HoldResult {
    const { email, ip, nowMs } = input;
    const r = this.#tidy(nowMs);
    if (!this.#serves('anthropic') && !this.#serves('openai')) return { ok: false, kind: 'paused' };
    if (input.replaces && input.replaces !== email) this.#letMistakeGo(input.replaces, ip);
    const recent = this.#recent(email);
    const codeHash = recent ? NO_CODE : input.codeHash;
    const live = this.#sql
      .exec<{ expires: number; sends: number; last_sent: number }>(
        'SELECT expires, sends, last_sent FROM codes WHERE email = ?',
        email,
      )
      .toArray()[0];
    if (live) {
      if (live.sends >= CODE_SENDS || nowMs - live.last_sent < RESEND_GAP_MS) return { ok: false, kind: 'too-many' };
      this.#sql.exec(
        'UPDATE codes SET hash = ?, sends = sends + 1, last_sent = ? WHERE email = ?',
        codeHash,
        nowMs,
        email,
      );
      return { ok: true, heldUntil: live.expires, fresh: false, recent };
    }
    if (this.#holds(r.day, `e:${email}`) >= HOLDS_PER_EMAIL || this.#holds(r.day, `i:${ip}`) >= HOLDS_PER_IP) {
      return { ok: false, kind: 'too-many' };
    }
    const slot = this.#openSlots(r.day, r.count)[0];
    if (!slot) return { ok: false, kind: 'none-open', next: r.next };
    const heldUntil = nowMs + HOLD_MS;
    this.#sql.exec(
      "UPDATE slots SET state = 'held', provider = ?, held_until = ? WHERE day = ? AND idx = ?",
      slot.provider,
      heldUntil,
      r.day,
      slot.idx,
    );
    this.#sql.exec(
      'INSERT INTO codes (email, day, idx, hash, tries, expires, sends, last_sent, who) VALUES (?, ?, ?, ?, 0, ?, 1, ?, ?)',
      email,
      r.day,
      slot.idx,
      codeHash,
      heldUntil,
      nowMs,
      ip,
    );
    for (const who of [`e:${email}`, `i:${ip}`]) {
      this.#sql.exec(
        'INSERT INTO holds VALUES (?, ?, 1) ON CONFLICT (day, who) DO UPDATE SET count = count + 1',
        r.day,
        who,
      );
    }
    return { ok: true, heldUntil, fresh: true, recent };
  }

  /**
   * Lets go the hold of an address the visitor typed by mistake and has corrected, so the slot it took is open to the
   * right one: only a hold the same IP made, so no one else's code is undone. Its holds stay counted (a deferred minor).
   */
  #letMistakeGo(mistake: string, ip: string): void {
    const code = this.#sql
      .exec<{ day: string; idx: number; who: string | null }>(
        'SELECT day, idx, who FROM codes WHERE email = ?',
        mistake,
      )
      .toArray()[0];
    if (!code || code.who !== ip) return;
    this.#sql.exec('DELETE FROM codes WHERE email = ?', mistake);
    this.#reopen(code.day, code.idx, 'held');
  }

  /** Lets a hold go when its code couldn't be sent: the slot reopens and the hold isn't counted. */
  releaseHold(input: { email: string; ip: string; nowMs: number }): void {
    const r = this.#tidy(input.nowMs);
    const code = this.#sql
      .exec<{ day: string; idx: number }>('SELECT day, idx FROM codes WHERE email = ?', input.email)
      .toArray()[0];
    if (!code) return;
    this.#sql.exec('DELETE FROM codes WHERE email = ?', input.email);
    this.#reopen(code.day, code.idx, 'held');
    for (const who of [`e:${input.email}`, `i:${input.ip}`]) {
      this.#sql.exec('UPDATE holds SET count = count - 1 WHERE day = ? AND who = ? AND count > 0', r.day, who);
    }
  }

  /** Checks a code against its hold: the slot becomes the reading's, and the email's 30 days begin (spec §4). */
  verify(input: { email: string; codeHash: string; readingId: string; nowMs: number }): VerifyResult {
    const { email, codeHash, readingId, nowMs } = input;
    this.#tidy(nowMs);
    const code = this.#sql
      .exec<{ day: string; idx: number; hash: string; tries: number }>(
        'SELECT day, idx, hash, tries FROM codes WHERE email = ?',
        email,
      )
      .toArray()[0];
    if (!code) return { ok: false, kind: 'lapsed' };
    if (!sameText(code.hash, codeHash)) {
      const tries = code.tries + 1;
      if (tries >= CODE_TRIES) {
        this.#sql.exec('DELETE FROM codes WHERE email = ?', email);
        this.#reopen(code.day, code.idx, 'held');
        return { ok: false, kind: 'wrong-code', triesLeft: 0 };
      }
      this.#sql.exec('UPDATE codes SET tries = ? WHERE email = ?', tries, email);
      return { ok: false, kind: 'wrong-code', triesLeft: CODE_TRIES - tries };
    }
    const slot = this.#sql
      .exec<{ provider: string }>('SELECT provider FROM slots WHERE day = ? AND idx = ?', code.day, code.idx)
      .toArray()[0];
    const provider: Provider = slot?.provider === 'openai' && this.#rules.openaiModel !== null ? 'openai' : 'anthropic';
    const model = provider === 'openai' ? (this.#rules.openaiModel as string) : this.#rules.anthropicModel;
    const expires = nowMs + READING_MS;
    this.#sql.exec('DELETE FROM codes WHERE email = ?', email);
    this.#sql.exec(
      "UPDATE slots SET state = 'taken', provider = ?, held_until = NULL WHERE day = ? AND idx = ?",
      provider,
      code.day,
      code.idx,
    );
    this.#sql.exec('INSERT OR REPLACE INTO emails VALUES (?, ?)', email, code.day);
    this.#sql.exec(
      "INSERT INTO readings VALUES (?, ?, ?, ?, ?, ?, 'pending', 0, ?, 0, ?, NULL)",
      readingId,
      code.day,
      code.idx,
      email,
      provider,
      model,
      nowMs + RETRY_MS,
      expires,
    );
    return { ok: true, reading: readingId, provider, model, expires };
  }

  /**
   * Lets a verified reading be written, once; again after a failure before any text (spec §2). `chartKey` is a keyed
   * hash of the chart data it is written from, so its follow-ups can be held to the same chart; the chart isn't kept.
   */
  beginReading(readingId: string, nowMs: number, chartKey: string): BeginResult {
    this.#tidy(nowMs);
    const row = this.#reading(readingId);
    if (!row) return { ok: false, kind: 'token' };
    if (row.state === 'begun') return { ok: false, kind: 'writing' };
    if (row.state === 'started') return { ok: false, kind: 'written' };
    this.#sql.exec(
      "UPDATE readings SET state = 'begun', retry_until = ?, chart_key = ? WHERE id = ?",
      nowMs + RETRY_MS,
      chartKey,
      readingId,
    );
    return { ok: true };
  }

  /** The reading's first words have come: its slot is spent, and its email's hash is no longer kept with it. */
  readingStarted(readingId: string): void {
    this.#sql.exec("UPDATE readings SET state = 'started', email = NULL WHERE id = ? AND state = 'begun'", readingId);
  }

  /** The reading failed before any text: it may be begun again for 10 minutes, once; then its slot goes back. */
  readingFailed(readingId: string, nowMs: number): void {
    const row = this.#reading(readingId);
    if (row?.state !== 'begun') return;
    if (row.failures + 1 >= FAILURES) {
      this.handBack(readingId);
      return;
    }
    this.#sql.exec(
      "UPDATE readings SET state = 'failed', failures = failures + 1, retry_until = ? WHERE id = ?",
      nowMs + RETRY_MS,
      readingId,
    );
  }

  /**
   * Hands a reading's slot back to the pool when no reading was written, with its email's 30-day mark and its hold,
   * so the visitor may ask for a new code (spec §2).
   */
  handBack(readingId: string): void {
    const row = this.#reading(readingId);
    if (!row || row.state === 'started') return;
    this.#reopen(row.day, row.idx, 'taken');
    this.#sql.exec('DELETE FROM emails WHERE email = ? AND day = ?', row.email, row.day);
    this.#sql.exec(
      'UPDATE holds SET count = count - 1 WHERE day = ? AND who = ? AND count > 0',
      row.day,
      `e:${row.email}`,
    );
    this.#sql.exec('DELETE FROM readings WHERE id = ?', readingId);
  }

  /**
   * Counts a follow-up against the reading's allowance, before it is asked; `followUpFailed` takes it back. A follow-up
   * is answered only about the chart its reading was written from (`chartKey`).
   */
  beginFollowUp(readingId: string, nowMs: number, chartKey: string): BeginResult {
    this.#tidy(nowMs);
    const row = this.#reading(readingId);
    if (row?.state !== 'started') return { ok: false, kind: 'token' };
    if (!sameText(row.chart_key ?? '', chartKey)) return { ok: false, kind: 'chart' };
    if (row.follow_ups >= this.#rules.followUps) return { ok: false, kind: 'no-more' };
    this.#sql.exec('UPDATE readings SET follow_ups = follow_ups + 1 WHERE id = ?', readingId);
    return { ok: true };
  }

  /** A follow-up failed before its answer began: it doesn't count. */
  followUpFailed(readingId: string): void {
    this.#sql.exec('UPDATE readings SET follow_ups = follow_ups - 1 WHERE id = ? AND follow_ups > 0', readingId);
  }

  /** A provider answered that it can't serve (its spend cap, a refused key, an unknown model): no slot for an hour. */
  pause(provider: Provider, nowMs: number): void {
    this.#sql.exec('INSERT OR REPLACE INTO paused VALUES (?, ?)', provider, nowMs + PAUSE_MS);
  }

  /** Clears what has run out, and makes sure today's slots exist; gives today's release. */
  #tidy(nowMs: number): ReturnType<typeof released> {
    const r = released(nowMs, this.#rules.perDay);
    this.#sql.exec('DELETE FROM slots WHERE day != ?', r.day);
    for (let idx = 0; idx < this.#rules.perDay; idx++) {
      this.#sql.exec("INSERT OR IGNORE INTO slots VALUES (?, ?, 'open', NULL, NULL)", r.day, idx);
    }
    this.#sql.exec(
      "UPDATE slots SET state = 'open', provider = NULL, held_until = NULL WHERE state = 'held' AND held_until <= ?",
      nowMs,
    );
    this.#sql.exec('DELETE FROM codes WHERE expires <= ?', nowMs);
    const unwritten = this.#sql
      .exec<{ id: string }>(
        "SELECT id FROM readings WHERE state IN ('pending', 'failed', 'begun') AND retry_until <= ?",
        nowMs,
      )
      .toArray();
    for (const { id } of unwritten) this.handBack(id);
    this.#sql.exec('DELETE FROM emails WHERE day <= ?', utcDay(nowMs - EMAIL_DAYS * DAY));
    this.#sql.exec('DELETE FROM holds WHERE day != ?', r.day);
    this.#sql.exec('DELETE FROM readings WHERE expires <= ?', nowMs);
    this.#sql.exec('DELETE FROM paused WHERE until <= ?', nowMs);
    return r;
  }

  /** The day of an email's last free reading and the day its next opens, while it is within its 30 days. */
  #recent(email: string): Recent | null {
    const last = this.#sql.exec<{ day: string }>('SELECT day FROM emails WHERE email = ?', email).toArray()[0];
    if (!last) return null;
    return { day: last.day, again: utcDay(Date.parse(`${last.day}T00:00:00Z`) + EMAIL_DAYS * DAY) };
  }

  #serves(provider: Provider): boolean {
    if (provider === 'openai' && this.#rules.openaiModel === null) return false;
    return this.#sql.exec('SELECT 1 FROM paused WHERE provider = ?', provider).toArray().length === 0;
  }

  /** The provider a slot goes to: its preferred one, or the other while that one rests; none if both do. */
  #providerFor(idx: number): Provider | null {
    const preferred = preferredProvider(idx, this.#rules.openaiModel !== null);
    if (this.#serves(preferred)) return preferred;
    const other: Provider = preferred === 'anthropic' ? 'openai' : 'anthropic';
    return this.#serves(other) ? other : null;
  }

  #openSlots(day: string, count: number): { idx: number; provider: Provider }[] {
    return this.#sql
      .exec<{ idx: number }>(
        "SELECT idx FROM slots WHERE day = ? AND idx < ? AND state = 'open' ORDER BY idx",
        day,
        count,
      )
      .toArray()
      .flatMap(({ idx }) => {
        const provider = this.#providerFor(idx);
        return provider ? [{ idx, provider }] : [];
      });
  }

  #holds(day: string, who: string): number {
    return (
      this.#sql.exec<{ count: number }>('SELECT count FROM holds WHERE day = ? AND who = ?', day, who).toArray()[0]
        ?.count ?? 0
    );
  }

  #reopen(day: string, idx: number, from: 'held' | 'taken'): void {
    this.#sql.exec(
      "UPDATE slots SET state = 'open', provider = NULL, held_until = NULL WHERE day = ? AND idx = ? AND state = ?",
      day,
      idx,
      from,
    );
  }

  #reading(readingId: string): ReadingRow | undefined {
    return this.#sql.exec<ReadingRow>('SELECT * FROM readings WHERE id = ?', readingId).toArray()[0];
  }
}
