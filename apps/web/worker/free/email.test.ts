import { describe, expect, it } from 'vitest';
import { cleanEmail, isDisposable } from './email.ts';

describe('cleanEmail (spec §3)', () => {
  it('lowercases an address and trims the spaces around it', () => {
    expect(cleanEmail('  Ana@Example.COM ')).toBe('ana@example.com');
  });

  it('drops a +tag, so one inbox can’t pass as many', () => {
    expect(cleanEmail('ana+yuhd2@example.com')).toBe('ana@example.com');
  });

  it('drops the dots in a Gmail address, and reads googlemail.com as gmail.com', () => {
    expect([cleanEmail('a.n.a@gmail.com'), cleanEmail('A.na+x@googlemail.com')]).toEqual([
      'ana@gmail.com',
      'ana@gmail.com',
    ]);
  });

  it('keeps the dots everywhere else, where they make a different inbox', () => {
    expect(cleanEmail('a.n.a@example.com')).toBe('a.n.a@example.com');
  });

  it('gives nothing for text that isn’t an address', () => {
    expect(
      ['', 'ana', 'ana@', '@example.com', 'ana@example', 'a na@example.com', '+x@example.com'].map(cleanEmail),
    ).toEqual([null, null, null, null, null, null, null]);
  });
});

describe('isDisposable (spec §6)', () => {
  it('refuses a domain on the blocklist, and any domain under one', () => {
    expect([isDisposable('ana@mailinator.com'), isDisposable('ana@eu.mailinator.com')]).toEqual([true, true]);
  });

  it('lets an ordinary mail domain through', () => {
    expect([isDisposable('ana@gmail.com'), isDisposable('ana@yuhd.com')]).toEqual([false, false]);
  });
});
