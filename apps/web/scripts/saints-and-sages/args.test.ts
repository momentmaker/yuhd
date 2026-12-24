import { describe, expect, it } from 'vitest';
import { parseArgs } from './args.ts';

describe('parseArgs', () => {
  it('reads --yes, --only=<slug> and --keep=<slug>', () => {
    expect(parseArgs(['--yes', '--only=yogananda'])).toEqual({
      yes: true,
      only: 'yogananda',
      keep: null,
      charts: false,
    });
    expect(parseArgs(['--keep=sri-yukteswar'])).toEqual({
      yes: false,
      only: null,
      keep: 'sri-yukteswar',
      charts: false,
    });
    expect(parseArgs([])).toEqual({ yes: false, only: null, keep: null, charts: false });
  });

  it('reads --charts, which writes every master’s chart and calls nothing', () => {
    expect(parseArgs(['--charts'])).toEqual({ yes: false, only: null, keep: null, charts: true });
  });

  it('keeps --charts on its own', () => {
    expect(() => parseArgs(['--charts', '--yes'])).toThrow('--charts takes no other argument.');
  });

  it('refuses a flag whose value stands apart, so --only yogananda never drafts all three', () => {
    expect(() => parseArgs(['--yes', '--only', 'yogananda'])).toThrow(
      'Unknown argument "--only". Use --yes, --only=<slug>, --keep=<slug> or --charts.',
    );
  });

  it('refuses a flag it does not know', () => {
    expect(() => parseArgs(['--yse'])).toThrow(
      'Unknown argument "--yse". Use --yes, --only=<slug>, --keep=<slug> or --charts.',
    );
  });

  it('keeps on its own: --keep with anything else is refused', () => {
    expect(() => parseArgs(['--keep=yogananda', '--yes'])).toThrow('--keep takes no other argument.');
  });
});
