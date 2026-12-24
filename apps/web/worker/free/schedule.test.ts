import { describe, expect, it } from 'vitest';
import { preferredProvider, released, slotTimes, utcDay } from './schedule.ts';

const at = (iso: string): number => Date.parse(iso);

describe('the schedule (spec §1.1: one slot every three hours from 00:00 UTC)', () => {
  it('opens eight slots a day, one every three hours', () => {
    const times = slotTimes('2026-12-24', 8).map((t) => new Date(t).toISOString().slice(11, 16));
    expect(times).toEqual(['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00']);
  });

  it('counts the slots opened by now and gives the next opening', () => {
    // #given 10:30 UTC, after the 09:00 slot
    const now = released(at('2026-12-24T10:30:00Z'), 8);
    // #then four have opened and the next is at noon
    expect([now.day, now.count, new Date(now.next).toISOString()]).toEqual([
      '2026-12-24',
      4,
      '2026-12-24T12:00:00.000Z',
    ]);
  });

  it('opens a slot at the very moment its time comes', () => {
    expect(released(at('2026-12-24T03:00:00Z'), 8).count).toBe(2);
  });

  it('gives tomorrow’s first slot as the next once all of today’s have opened', () => {
    expect(new Date(released(at('2026-12-24T22:00:00Z'), 8).next).toISOString()).toBe('2026-12-25T00:00:00.000Z');
  });

  it('turns the day at 00:00 UTC, whatever the visitor’s own time', () => {
    expect([utcDay(at('2026-12-24T23:59:59Z')), utcDay(at('2026-12-25T00:00:00Z'))]).toEqual([
      '2026-12-24',
      '2026-12-25',
    ]);
  });

  it('gives even slots to Claude and odd slots to OpenAI once it has a model, and every slot to Claude before', () => {
    expect([0, 1, 2, 3].map((i) => preferredProvider(i, true))).toEqual(['anthropic', 'openai', 'anthropic', 'openai']);
    expect([0, 1, 2, 3].map((i) => preferredProvider(i, false))).toEqual([
      'anthropic',
      'anthropic',
      'anthropic',
      'anthropic',
    ]);
  });
});
