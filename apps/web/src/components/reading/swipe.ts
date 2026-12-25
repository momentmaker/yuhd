import type { Action } from 'svelte/action';

/** How far a finger must travel sideways, and how little up or down, for a swipe to turn a page. */
const ACROSS = 60;
const ALONG = 40;

/** Calls `onswipe` with 1 for a swipe to the left (the next page) and -1 for one to the right, for touch only. */
export const swipe: Action<HTMLElement, (direction: 1 | -1) => void> = (node, initial) => {
  let onswipe = initial;
  let down: { x: number; y: number } | null = null;
  const start = (event: PointerEvent): void => {
    // A drag that starts in a field is the visitor's, in their own words, and one on the globe turns the Earth: neither
    // turns the page.
    const taken =
      event.target instanceof Element &&
      event.target.closest('input, textarea, select, [contenteditable="true"], [data-own-drag]');
    down = event.pointerType === 'touch' && !taken ? { x: event.clientX, y: event.clientY } : null;
  };
  const end = (event: PointerEvent): void => {
    if (!down) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    down = null;
    if (Math.abs(dx) > ACROSS && Math.abs(dy) < ALONG) onswipe(dx < 0 ? 1 : -1);
  };
  node.addEventListener('pointerdown', start);
  node.addEventListener('pointerup', end);
  return {
    update(next) {
      onswipe = next;
    },
    destroy() {
      node.removeEventListener('pointerdown', start);
      node.removeEventListener('pointerup', end);
    },
  };
};
