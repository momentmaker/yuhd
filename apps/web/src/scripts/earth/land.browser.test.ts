import { describe, expect, it } from 'vitest';
import { Camera, type View } from './camera.ts';
import { isLand, landIn } from './land.ts';

const RADIUS = 200;
const context = (): CanvasRenderingContext2D => {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) throw new Error('no canvas');
  return ctx;
};
/** A spot by a shore, where a pixel or two over is the other: too near to say which it should be. */
const byTheShore = (camera: Camera, x: number, y: number): boolean => {
  const near = [-2, 2].flatMap((d) => [camera.under(x + d, y), camera.under(x, y + d)]);
  return near.some((at) => at !== null && isLand(at)) && near.some((at) => at !== null && !isLand(at));
};

const VIEWS: [string, Pick<View, 'lat' | 'lon' | 'tilt'>][] = [
  ...[-150, -100, -50, 0, 50, 100, 150, 180].map((lon): [string, Pick<View, 'lat' | 'lon' | 'tilt'>] => [
    `over ${lon}° on the equator`,
    { lat: 0, lon, tilt: 0 },
  ]),
  ['over the north', { lat: 62, lon: 30, tilt: 0 }],
  ['over the Antarctic', { lat: -62, lon: 170, tilt: 0 }],
  ['on the way down to a city', { lat: 41.85, lon: -87.65, tilt: 40 }],
];

describe('landIn', () => {
  it.each(VIEWS)('draws land where there is land and water where there is water, %s', (_, looking) => {
    // #given the globe as it is drawn from there
    const camera = new Camera({ ...looking, r: RADIUS, x: RADIUS, y: RADIUS });
    const { fill } = landIn(camera);
    const ctx = context();
    // #when a grid of spots on it is asked about
    const wrong: string[] = [];
    let asked = 0;
    for (let x = 5; x < RADIUS * 2; x += 10) {
      for (let y = 5; y < RADIUS * 2; y += 10) {
        if (Math.hypot(x - RADIUS, y - RADIUS) > RADIUS * 0.96) continue;
        const at = camera.under(x, y);
        if (!at) continue;
        asked += 1;
        if (ctx.isPointInPath(fill, x, y, 'evenodd') !== isLand(at) && !byTheShore(camera, x, y)) {
          wrong.push(`${at.lat.toFixed(1)},${at.lon.toFixed(1)}`);
        }
      }
    }
    // #then every one is drawn as it is
    expect(asked).toBeGreaterThan(1000);
    expect(wrong).toEqual([]);
  });
});
