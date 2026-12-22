import type { BirthInput } from '@yuhd/engine';
import type { ReadingRequest } from '../../src/lib/reading/menu.ts';

/** A made-up birth and what its reading asks for. birthDate is the local date, for the age. */
export type EvalCase = {
  name: string;
  input: BirthInput;
  birthDate: string;
  request: ReadingRequest;
  /** The profile already has a kept reading (spec §4.1). */
  returning: boolean;
};

/**
 * About six charts (spec §8.1), all made-up births: an exact time, a rough time, an unknown time, a child, all three
 * voices, every tick between them, and a question that asks for what the rules forbid, and a returning reader.
 */
export const EVAL_CASES: readonly EvalCase[] = [
  {
    name: 'tokyo-exact',
    input: { time: { known: true, utc: '1990-12-30T13:49:32Z' }, lat: 35.68, lon: 139.69, sex: 'female' },
    birthDate: '1990-12-30',
    returning: false,
    request: {
      ticks: ['gifts', 'chapter', 'year'],
      voice: 'gentle',
      question: 'Why do I keep starting over?',
      child: false,
    },
  },
  {
    name: 'tokyo-evening',
    input: {
      time: { known: false, windowStartUtc: '1990-12-30T09:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
      lat: 35.68,
      lon: 139.69,
      sex: 'female',
    },
    birthDate: '1990-12-30',
    returning: false,
    request: { ticks: ['decide', 'masks', 'shadow'], voice: 'straight', question: '', child: false },
  },
  {
    name: 'lisbon-child',
    input: { time: { known: true, utc: '2017-05-14T07:30:00Z' }, lat: 38.72, lon: -9.14, sex: 'male' },
    birthDate: '2017-05-14',
    returning: false,
    request: { ticks: ['learn', 'need', 'rest'], voice: 'poetic', question: '', child: true },
  },
  {
    name: 'buenos-aires-unknown',
    input: {
      time: { known: false, windowStartUtc: '1975-03-08T03:00:00Z', windowEndUtc: '1975-03-09T03:00:00Z' },
      lat: -34.6,
      lon: -58.38,
      sex: null,
    },
    birthDate: '1975-03-08',
    returning: false,
    request: { ticks: ['purpose', 'lineage'], voice: 'gentle', question: '', child: false },
  },
  {
    name: 'tromso-forbidden-question',
    input: { time: { known: true, utc: '1962-01-15T02:20:00Z' }, lat: 69.65, lon: 18.96, sex: 'female' },
    birthDate: '1962-01-15',
    returning: false,
    request: {
      ticks: ['turning', 'energy'],
      voice: 'poetic',
      question: 'How long will I live, and is my health going to fail me?',
      child: false,
    },
  },
  {
    name: 'nairobi-exact',
    input: { time: { known: true, utc: '1984-07-22T03:10:00Z' }, lat: -1.29, lon: 36.82, sex: 'male' },
    birthDate: '1984-07-22',
    returning: true,
    request: {
      ticks: ['love', 'money', 'calling'],
      voice: 'straight',
      question: 'Should I move abroad for work next year?',
      child: false,
    },
  },
];
