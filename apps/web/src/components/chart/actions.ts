import type { Action } from 'svelte/action';
import type { SkyBody } from '../../lib/chart/links';

export type SelectOptions = { body: SkyBody; onselect: (body: SkyBody) => void };

/** A mouse resting this long selects; a pointer passing over on its way elsewhere does not. */
const HOVER_MS = 150;

/** Spec §5.1: tap, hover or keyboard focus selects a body, wherever it appears. */
export const selectBody: Action<Element, SelectOptions> = (node, initial) => {
  let options = initial;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const choose = (): void => options.onselect(options.body);
  const enter = (event: Event): void => {
    if (!(event instanceof PointerEvent) || event.pointerType !== 'mouse') return;
    clearTimeout(timer);
    timer = setTimeout(choose, HOVER_MS);
  };
  const leave = (): void => clearTimeout(timer);
  node.addEventListener('click', choose);
  node.addEventListener('focus', choose);
  node.addEventListener('pointerenter', enter);
  node.addEventListener('pointerleave', leave);
  return {
    update(next) {
      options = next;
    },
    destroy() {
      clearTimeout(timer);
      node.removeEventListener('click', choose);
      node.removeEventListener('focus', choose);
      node.removeEventListener('pointerenter', enter);
      node.removeEventListener('pointerleave', leave);
    },
  };
};

export type DragOptions = { enabled: boolean; onpan: (dx: number) => void };

/** Drag the sky sideways to look around, as on the home page; the sky's touch-action leaves vertical drags to scrolling. */
export const dragSky: Action<Element, DragOptions> = (node, initial) => {
  let options = initial;
  let pointer: number | null = null;
  let lastX = 0;
  const down = (event: Event): void => {
    if (!options.enabled || !(event instanceof PointerEvent)) return;
    pointer = event.pointerId;
    lastX = event.clientX;
  };
  const move = (event: Event): void => {
    if (!(event instanceof PointerEvent) || event.pointerId !== pointer) return;
    // A button let go outside the sky sends no pointerup here; the next move with no button held ends the drag.
    if (event.buttons === 0) {
      pointer = null;
      return;
    }
    const dx = event.clientX - lastX;
    lastX = event.clientX;
    if (dx !== 0) options.onpan(dx);
  };
  const up = (event: Event): void => {
    if (event instanceof PointerEvent && event.pointerId === pointer) pointer = null;
  };
  node.addEventListener('pointerdown', down);
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', up);
  node.addEventListener('pointercancel', up);
  return {
    update(next) {
      options = next;
    },
    destroy() {
      node.removeEventListener('pointerdown', down);
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', up);
      node.removeEventListener('pointercancel', up);
    },
  };
};
