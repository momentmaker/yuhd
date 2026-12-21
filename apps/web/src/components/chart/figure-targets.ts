import { type Point, pointsAlong } from '../../scripts/sky/stardust';

const SHAPES = 'path, line, rect, circle, ellipse, polygon, polyline';

/** Points along everything a chart figure draws, in the figure box's own coordinates, for stardust to settle on. */
export function figureTargets(root: Element, origin: { left: number; top: number }, count: number): Point[] {
  const segments: [Point, Point][] = [];
  const local = (x: number, y: number): Point => ({ x: x - origin.left, y: y - origin.top });
  for (const shape of root.querySelectorAll<SVGGeometryElement>(SHAPES)) {
    if (shape.closest('defs, mask, clipPath')) continue;
    const toScreen = shape.getScreenCTM();
    if (!toScreen) continue;
    const length = shape.getTotalLength();
    if (!(length > 0)) continue;
    const steps = Math.max(2, Math.ceil(length / 6));
    let previous: Point | null = null;
    for (let i = 0; i <= steps; i += 1) {
      const at = shape.getPointAtLength((length * i) / steps);
      const screen = new DOMPoint(at.x, at.y).matrixTransform(toScreen);
      const point = local(screen.x, screen.y);
      if (previous) segments.push([previous, point]);
      previous = point;
    }
  }
  for (const box of root.querySelectorAll('[data-gather-box]')) {
    const r = box.getBoundingClientRect();
    const corners = [local(r.left, r.top), local(r.right, r.top), local(r.right, r.bottom), local(r.left, r.bottom)];
    corners.forEach((corner, i) => {
      const next = corners[(i + 1) % 4];
      if (next) segments.push([corner, next]);
    });
  }
  return pointsAlong(segments, count);
}
