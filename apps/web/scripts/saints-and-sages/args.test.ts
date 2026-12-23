import { describe, expect, it } from 'vitest';
import { parseArgs } from './args.ts';

describe('parseArgs', () => {
  it('reads --yes, --only=<slug> and --keep=<slug>', () => {
    expect(parseArgs(['--yes', '--only=yogananda'])).toEqual({ yes: true, only: 'yogananda', keep: null });
    expect(parseArgs(['--keep=sri-yukteswar'])).toEqual({ yes: false, only: null, keep: 'sri-yukteswar' });
    expect(parseArgs([])).toEqual({ yes: false, only: null, keep: null });
  });

  it('refuses a flag whose value stands apart, so --only yogananda never drafts all three', () => {
    expect(() => parseArgs(['--yes', '--only', 'yogananda'])).toThrow(
      'Unknown argument "--only". Use --yes, --only=<slug> or --keep=<slug>.',
    );
  });

  it('refuses a flag it does not know', () => {
    expect(() => parseArgs(['--yse'])).toThrow('Unknown argument "--yse". Use --yes, --only=<slug> or --keep=<slug>.');
  });

  it('keeps on its own: --keep with anything else is refused', () => {
    expect(() => parseArgs(['--keep=yogananda', '--yes'])).toThrow('--keep takes no other argument.');
  });
});
