import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Stardust from './Stardust.svelte';

describe('stardust', () => {
  it('draws its dust over the page for its time, then says it is done', async () => {
    // #given dust that lasts 120 ms
    const onend = vi.fn();
    const frame = vi.fn(() => [{ x: 10, y: 10, alpha: 0.5, found: true }]);
    const { container } = await render(Stardust, { frame, duration: 120, onend });
    // #then a canvas covers the window, out of the accessibility tree, and the dust is drawn until it ends
    const canvas = container.querySelector('canvas');
    expect([canvas?.getAttribute('aria-hidden'), canvas ? getComputedStyle(canvas).position : null]).toEqual([
      'true',
      'fixed',
    ]);
    await expect.poll(() => onend.mock.calls.length).toBe(1);
    expect(frame.mock.calls.length).toBeGreaterThan(1);
  });
});
