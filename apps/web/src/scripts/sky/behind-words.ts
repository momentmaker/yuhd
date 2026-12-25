import type { Point, Rect } from './sky-renderer.ts';

/** How much of a body's light is left right behind words, more behind a title's large letters. */
const LEFT_BEHIND = 0.12;
const LEFT_BEHIND_TITLE = 0.5;
/** Lines this tall, in pixels, are a title's. */
const TITLE_LINE = 64;
/** How far from the words, in pixels, a body's light is whole again. */
const CLEAR_AT = 40;

/** The light a body keeps where it stands: whole in the open sky, little behind the page's words. */
export function behindWords(body: Point, boxes: Rect[]): number {
  let light = 1;
  for (const box of boxes) {
    if (box.strong) continue;
    const dx = Math.max(box.left - body.x, 0, body.x - box.right);
    const dy = Math.max(box.top - body.y, 0, body.y - box.bottom);
    const left = box.bottom - box.top > TITLE_LINE ? LEFT_BEHIND_TITLE : LEFT_BEHIND;
    light = Math.min(light, left + (1 - left) * (Math.hypot(dx, dy) / CLEAR_AT));
  }
  return light;
}
