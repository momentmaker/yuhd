import { describe, expect, it } from 'vitest';
import { activeShowers } from './meteors';

const names = (date: Date): string[] => activeShowers(date).map((a) => a.shower.name);

describe('meteor showers', () => {
  it('has the Geminids and the first Ursids on 17 December', () => {
    expect(names(new Date(Date.UTC(2026, 11, 17)))).toEqual(['Geminids', 'Ursids']);
  });

  it('peaks the Perseids on 12 August', () => {
    const [perseids] = activeShowers(new Date(Date.UTC(2026, 7, 12)));
    expect(perseids?.shower.name).toBe('Perseids');
    expect(perseids?.strength).toBe(1);
  });

  it('carries the Quadrantids across the new year', () => {
    expect(names(new Date(Date.UTC(2027, 0, 2)))).toEqual(['Quadrantids']);
  });

  it('is quiet in early March', () => {
    expect(names(new Date(Date.UTC(2026, 2, 5)))).toEqual([]);
  });
});
