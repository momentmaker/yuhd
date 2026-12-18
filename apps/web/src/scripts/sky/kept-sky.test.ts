import { describe, expect, it } from 'vitest';
import { forgetSky, keepSky, loadKeptSky } from './kept-sky';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('kept sky', () => {
  it('keeps, loads and forgets a birth moment', () => {
    const storage = new MemoryStorage();
    const sky = { at: '1990-05-16T23:30:00.000Z', place: 'Kyoto', timeKnown: true };
    expect(keepSky(sky, storage)).toBe(true);
    expect(loadKeptSky(storage)).toEqual(sky);
    forgetSky(storage);
    expect(loadKeptSky(storage)).toBeNull();
  });

  it('ignores anything that is not a kept sky', () => {
    const storage = new MemoryStorage();
    storage.setItem('yuhd.kept-sky.v1', '{"at":"not a date","place":"x","timeKnown":true}');
    expect(loadKeptSky(storage)).toBeNull();
    storage.setItem('yuhd.kept-sky.v1', 'not json');
    expect(loadKeptSky(storage)).toBeNull();
  });
});
