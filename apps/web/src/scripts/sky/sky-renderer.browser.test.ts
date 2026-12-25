import { afterEach, expect, it } from 'vitest';
import type { Place } from './places.ts';
import { SkyRenderer } from './sky-renderer.ts';

const KYOTO: Place = { name: 'Kyoto', lat: 35.01, lon: 135.77, timeZone: 'Asia/Tokyo' };
const SYDNEY: Place = { name: 'Sydney', lat: -33.87, lon: 151.21, timeZone: 'Australia/Sydney' };
const NIGHT = new Date('2026-12-24T12:00:00Z');

const canvases: HTMLCanvasElement[] = [];
function sky(width: number, height: number, horizon: number): SkyRenderer {
  const [canvas, hills] = [document.createElement('canvas'), document.createElement('canvas')];
  canvases.push(canvas, hills);
  document.body.append(canvas, hills);
  const renderer = new SkyRenderer(canvas, { reducedMotion: true, hills, onFrame: () => {} });
  renderer.setMoment(NIGHT, KYOTO);
  renderer.resize(width, height, horizon);
  return renderer;
}
afterEach(() => {
  for (const canvas of canvases.splice(0)) canvas.remove();
});

it('turns to face north as soon as its way crosses the equator, not when it stops', () => {
  // #given a sky on its way
  const renderer = sky(1200, 560, 500);
  renderer.setTrails(true);
  // #when it is south of the equator
  renderer.setMoment(NIGHT, SYDNEY);
  // #then north stands in the middle
  expect(renderer.project(0, 0).x).toBe(600);
});

it('shows the whole dome in a slim view, framed the same whatever is up', () => {
  // #given the slim sky above the form
  const renderer = sky(390, 190, 150);
  // #then the zenith is in view and south stands in the middle
  expect([renderer.project(180, 90).y > 0, renderer.project(180, 0).x]).toEqual([true, 195]);
});
