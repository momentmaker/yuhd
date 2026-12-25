import { describe, expect, it } from 'vitest';
import { placeLabels, type SizedLabel } from './labels.ts';

const SIZE = { width: 400, height: 300 };
const label = (key: string, x: number, y: number, over: Partial<SizedLabel> = {}): SizedLabel => ({
  key,
  text: key,
  kind: 'body',
  x,
  y,
  gap: 10,
  width: 60,
  height: 20,
  ...over,
});
const box = (at: { left: number; top: number }) => ({ ...at, right: at.left + 60, bottom: at.top + 20 });

describe('placeLabels', () => {
  it('sets a label to the right of its point, or to the left when the right has no room', () => {
    const placed = placeLabels([label('a', 100, 100), label('b', 380, 200)], SIZE, []);
    expect(placed.get('a')?.left).toBe(110);
    expect(placed.get('b')?.left).toBe(310);
  });

  it('never sets two labels over each other, the first having the pick', () => {
    // #given five names wanting the same spot
    const labels = ['a', 'b', 'c', 'd', 'e'].map((key) => label(key, 200, 150));
    // #when they are placed
    const boxes = [...placeLabels(labels, SIZE, []).values()].map(box);
    // #then those that found room are apart, and the fifth is left out
    expect(boxes).toHaveLength(4);
    boxes.forEach((a, i) => {
      for (const b of boxes.slice(i + 1)) {
        expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).toBe(false);
      }
    });
  });

  it('keeps off the marks of others, never its own', () => {
    const marks = [
      { x: 100, y: 100, r: 6 },
      { x: 130, y: 100, r: 6 },
    ];
    expect(placeLabels([label('a', 100, 100)], SIZE, marks).get('a')?.left).toBe(30);
  });
});
