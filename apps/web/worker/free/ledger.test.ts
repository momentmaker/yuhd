import { describe, expect, it } from 'vitest';
import { Ledger, type LedgerRules } from './ledger.ts';
import { memorySql } from './testing.ts';

const at = (iso: string): number => Date.parse(iso);
const MIN = 60_000;
const RULES: LedgerRules = { perDay: 8, followUps: 3, anthropicModel: 'claude-opus-5-5', openaiModel: null };
const ledger = (rules: Partial<LedgerRules> = {}): Ledger => new Ledger(memorySql(), { ...RULES, ...rules });
const hold = (l: Ledger, email: string, nowMs: number, ip = `ip-${email}`, codeHash = `hash-${email}`) =>
  l.hold({ email, ip, codeHash, nowMs });
const verify = (l: Ledger, email: string, nowMs: number, codeHash = `hash-${email}`, readingId = `r-${email}`) =>
  l.verify({ email, codeHash, readingId, nowMs });
/** A reading of `email`'s, verified at `nowMs`. */
function verified(l: Ledger, email: string, nowMs: number): string {
  hold(l, email, nowMs);
  const v = verify(l, email, nowMs);
  if (!v.ok) throw new Error(`expected ${email} verified, got ${v.kind}`);
  return v.reading;
}

/** A reading of `email`'s, verified, begun and its words come, at `nowMs`: its slot spent, its 30 days begun. */
function written(l: Ledger, email: string, nowMs: number): string {
  const id = verified(l, email, nowMs);
  l.beginReading(id, nowMs, 'p');
  l.readingStarted(id);
  return id;
}

const T = at('2026-12-24T10:30:00Z');

describe('status', () => {
  it('counts the slots opened today and not taken, and gives the next opening', () => {
    expect(ledger().status(T)).toEqual({ open: 4, next: at('2026-12-24T12:00:00Z'), paused: false });
  });
});

describe('holding a slot for a code (spec §2, §4)', () => {
  it('holds the earliest open slot for 10 minutes', () => {
    const l = ledger();
    expect([hold(l, 'a', T), l.status(T).open]).toEqual([
      { ok: true, heldUntil: T + 10 * MIN, fresh: true, recent: null },
      3,
    ]);
  });

  it('gives an email asking again while its hold lives a new code for the same slot and time, not another hold', () => {
    const l = ledger();
    hold(l, 'a', T, 'ip', 'first');
    expect([hold(l, 'a', T + MIN, 'ip', 'second'), l.status(T + MIN).open]).toEqual([
      { ok: true, heldUntil: T + 10 * MIN, fresh: false, recent: null },
      3,
    ]);
    expect(verify(l, 'a', T + MIN, 'second').ok).toBe(true);
  });

  it('sends an email at most three codes while its hold lives, a minute apart (the review’s inbox flood)', () => {
    const l = ledger();
    hold(l, 'a', T);
    const asks = [T + 30_000, T + 61_000, T + 2 * MIN + 2_000, T + 4 * MIN].map((at) => hold(l, 'a', at).ok);
    expect(asks).toEqual([false, true, true, false]);
  });

  it('keeps a code’s wrong tries when another code is sent', () => {
    const l = ledger();
    hold(l, 'a', T, 'ip', 'first');
    for (let i = 0; i < 4; i++) verify(l, 'a', T, 'wrong');
    hold(l, 'a', T + MIN + 1_000, 'ip', 'second');
    expect(verify(l, 'a', T + MIN + 1_000, 'wrong')).toEqual({ ok: false, kind: 'wrong-code', triesLeft: 0 });
  });

  it('lets a hold lapse after 10 minutes, its slot open again', () => {
    const l = ledger();
    hold(l, 'a', T);
    expect([l.status(T + 10 * MIN).open, verify(l, 'a', T + 10 * MIN)]).toEqual([4, { ok: false, kind: 'lapsed' }]);
  });

  it('gives each email one hold a UTC day, even after its hold lapsed', () => {
    const l = ledger();
    hold(l, 'a', T);
    expect(hold(l, 'a', T + 11 * MIN)).toEqual({ ok: false, kind: 'too-many' });
  });

  it('gives each IP two holds a UTC day', () => {
    const l = ledger();
    hold(l, 'a', T, 'same');
    hold(l, 'b', T, 'same');
    expect(hold(l, 'c', T, 'same')).toEqual({ ok: false, kind: 'too-many' });
  });

  it('says when the next slot opens once today’s opened slots are all held', () => {
    // #given half past midnight, when only the first slot has opened, held by one visitor
    const l = ledger();
    const early = at('2026-12-24T00:30:00Z');
    hold(l, 'a', early);
    // #then another is told when the next opens
    expect(hold(l, 'b', early)).toEqual({ ok: false, kind: 'none-open', next: at('2026-12-24T03:00:00Z') });
  });

  it('lets a hold go when its code couldn’t be sent, its slot open and the hold uncounted', () => {
    const l = ledger();
    hold(l, 'a', T);
    l.releaseHold({ email: 'a', ip: 'ip-a', nowMs: T });
    expect([l.status(T).open, hold(l, 'a', T).ok]).toEqual([4, true]);
  });
});

describe('verifying a code (spec §2, §4)', () => {
  it('gives the held slot to a reading by Claude, open for 7 days, and takes it from the pool', () => {
    const l = ledger();
    hold(l, 'a', T);
    expect([verify(l, 'a', T + MIN), l.status(T + 5 * MIN).open]).toEqual([
      { ok: true, reading: 'r-a', provider: 'anthropic', model: 'claude-opus-5-5', expires: T + MIN + 7 * 86_400_000 },
      3,
    ]);
  });

  it('holds a slot for an email within its 30 days as for any other, naming the day of its reading and of its next', () => {
    const l = ledger();
    written(l, 'a', T);
    const later = at('2027-01-10T10:00:00Z');
    expect([hold(l, 'a', later), l.status(later).open]).toEqual([
      { ok: true, heldUntil: later + 10 * MIN, fresh: true, recent: { day: '2026-12-24', again: '2027-01-23' } },
      3,
    ]);
  });

  it('gives an email within its 30 days a hold no code verifies, its tries counting down as a wrong code’s do', () => {
    const l = ledger();
    written(l, 'a', T);
    const later = at('2027-01-10T10:00:00Z');
    hold(l, 'a', later);
    hold(l, 'a', later + 2 * MIN, 'ip-a', 'second');
    expect([verify(l, 'a', later + 3 * MIN), verify(l, 'a', later + 3 * MIN, 'second')]).toEqual([
      { ok: false, kind: 'wrong-code', triesLeft: 4 },
      { ok: false, kind: 'wrong-code', triesLeft: 3 },
    ]);
  });

  it('counts the hold of an email within its 30 days against its own and its IP’s, as any other', () => {
    const l = ledger();
    written(l, 'a', T);
    const later = at('2027-01-10T10:00:00Z');
    hold(l, 'a', later, 'shared');
    hold(l, 'b', later, 'shared');
    expect([hold(l, 'c', later, 'shared'), hold(l, 'a', later + 11 * MIN, 'other')]).toEqual([
      { ok: false, kind: 'too-many' },
      { ok: false, kind: 'too-many' },
    ]);
  });

  it('gives the email another free reading 30 days on', () => {
    const l = ledger();
    written(l, 'a', T);
    expect(hold(l, 'a', at('2027-01-23T10:00:00Z')).ok).toBe(true);
  });

  it('counts down a wrong code’s tries, and after the fifth reopens the slot and drops the code', () => {
    const l = ledger();
    hold(l, 'a', T);
    const tries = [1, 2, 3, 4, 5].map(() => verify(l, 'a', T, 'wrong'));
    expect(tries.map((t) => (t.ok ? 'ok' : t.kind === 'wrong-code' ? t.triesLeft : t.kind))).toEqual([4, 3, 2, 1, 0]);
    expect([l.status(T).open, verify(l, 'a', T)]).toEqual([4, { ok: false, kind: 'lapsed' }]);
  });
});

describe('the two providers (spec §4)', () => {
  const OPENAI = { openaiModel: 'gpt-6.2-sol' };
  const noon = at('2026-12-24T03:30:00Z');

  it('gives odd slots to OpenAI once it has a model', () => {
    const l = ledger(OPENAI);
    verified(l, 'a', noon);
    hold(l, 'b', noon);
    expect(verify(l, 'b', noon)).toMatchObject({ ok: true, provider: 'openai', model: 'gpt-6.2-sol' });
  });

  it('gives OpenAI’s slot to Claude while OpenAI rests after its spend cap', () => {
    const l = ledger(OPENAI);
    verified(l, 'a', noon);
    l.pause('openai', noon);
    hold(l, 'b', noon);
    expect(verify(l, 'b', noon)).toMatchObject({ ok: true, provider: 'anthropic' });
  });

  it('pauses free readings while both rest, and serves again an hour on', () => {
    const l = ledger(OPENAI);
    l.pause('anthropic', noon);
    l.pause('openai', noon);
    expect([hold(l, 'a', noon), l.status(noon), l.status(noon + 60 * MIN).paused]).toEqual([
      { ok: false, kind: 'paused' },
      { open: 0, next: at('2026-12-24T06:00:00Z'), paused: true },
      false,
    ]);
  });
});

describe('writing the reading (spec §2)', () => {
  it('lets a verified reading begin once, telling one being written from one written', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    const first = l.beginReading(id, T, 'p');
    const during = l.beginReading(id, T, 'p');
    l.readingStarted(id);
    expect([first, during, l.beginReading(id, T, 'p'), l.beginReading('nobody', T, 'p')]).toEqual([
      { ok: true },
      { ok: false, kind: 'writing' },
      { ok: false, kind: 'written' },
      { ok: false, kind: 'token' },
    ]);
  });

  it('lets a reading that failed before any text begin again once; a second failure hands its slot back', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T, 'p');
    l.readingFailed(id, T);
    expect(l.beginReading(id, T + MIN, 'p')).toEqual({ ok: true });
    l.readingFailed(id, T + MIN);
    expect([l.beginReading(id, T + MIN, 'p'), l.status(T + MIN).open, hold(l, 'a', T + 2 * MIN).ok]).toEqual([
      { ok: false, kind: 'token' },
      4,
      true,
    ]);
  });

  it('hands back the slot of a reading not begun within 10 minutes of its code', () => {
    const l = ledger();
    verified(l, 'a', T);
    expect([l.status(T + 10 * MIN).open, hold(l, 'a', T + 10 * MIN).ok]).toEqual([4, true]);
  });

  it('hands back the slot of a reading begun but silent for 10 minutes, as a hung stream leaves one', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T + MIN, 'p');
    expect([l.status(T + 11 * MIN).open, hold(l, 'a', T + 11 * MIN).ok]).toEqual([4, true]);
  });

  it('forgets the email’s hash on a reading once its words have come, as nothing after needs it (spec §6)', () => {
    const sql = memorySql();
    const id = written(new Ledger(sql, RULES), 'a', T);
    expect(sql.exec('SELECT email FROM readings WHERE id = ?', id).toArray()).toEqual([{ email: null }]);
  });

  it('spends the slot once the reading’s words have come, whatever happens after', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T, 'p');
    l.readingStarted(id);
    l.readingFailed(id, T);
    l.handBack(id);
    expect(l.status(T + 30 * MIN).open).toBe(3);
  });
});

describe('follow-ups (spec §2)', () => {
  it('allows none before the reading has started', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    expect(l.beginFollowUp(id, T, 'p')).toEqual({ ok: false, kind: 'token' });
  });

  it('answers a follow-up only about the chart its reading was written from (the review’s four readings from one slot)', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T, 'p');
    l.readingStarted(id);
    expect([l.beginFollowUp(id, T, 'another chart'), l.beginFollowUp(id, T, 'p')]).toEqual([
      { ok: false, kind: 'chart' },
      { ok: true },
    ]);
  });

  it('allows three, and gives one back when its answer failed before it began', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T, 'p');
    l.readingStarted(id);
    const three = [1, 2, 3].map(() => l.beginFollowUp(id, T, 'p').ok);
    const fourth = l.beginFollowUp(id, T, 'p');
    l.followUpFailed(id);
    expect([three, fourth, l.beginFollowUp(id, T, 'p')]).toEqual([
      [true, true, true],
      { ok: false, kind: 'no-more' },
      { ok: true },
    ]);
  });

  it('closes them 7 days after the code was verified', () => {
    const l = ledger();
    const id = verified(l, 'a', T);
    l.beginReading(id, T, 'p');
    l.readingStarted(id);
    expect(l.beginFollowUp(id, T + 7 * 86_400_000, 'p')).toEqual({ ok: false, kind: 'token' });
  });
});

describe('a new day (spec §1.1)', () => {
  it('starts with all of its slots, none carried over', () => {
    const l = ledger();
    verified(l, 'a', T);
    expect(l.status(at('2026-12-25T21:30:00Z')).open).toBe(8);
  });
});

describe('an address asked for by mistake (a deferred minor)', () => {
  it('lets its slot go when the same IP asks for the right address in its place', () => {
    // #given the day's only open slot, held by a mistyped address
    const l = ledger({ perDay: 1 });
    hold(l, 'typo', T, 'home');
    // #when the same IP asks for the corrected address, naming the mistake
    const fixed = l.hold({ email: 'right', ip: 'home', codeHash: 'h', nowMs: T + MIN, replaces: 'typo' });
    // #then the corrected address holds the slot
    expect(fixed.ok).toBe(true);
  });

  it('keeps another IP’s hold, whatever address a request says it replaces', () => {
    const l = ledger({ perDay: 1 });
    hold(l, 'theirs', T, 'their-home');
    const other = l.hold({ email: 'mine', ip: 'my-home', codeHash: 'h', nowMs: T + MIN, replaces: 'theirs' });
    expect(other.ok ? 'held' : other.kind).toBe('none-open');
  });

  it('reads a codes table made before it kept the IP that asked', () => {
    // #given the codes table as plan 4a made it
    const sql = memorySql();
    sql.exec(
      'CREATE TABLE codes (email TEXT PRIMARY KEY, day TEXT, idx INTEGER, hash TEXT, tries INTEGER, expires INTEGER, sends INTEGER, last_sent INTEGER)',
    );
    // #when the ledger opens it and holds a slot
    const held = hold(new Ledger(sql, RULES), 'a', T);
    // #then it holds as before
    expect(held.ok).toBe(true);
  });
});

