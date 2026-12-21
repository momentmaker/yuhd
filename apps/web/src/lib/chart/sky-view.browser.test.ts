import { afterEach, describe, expect, it } from 'vitest';
import type { Horizontal } from './birth-sky.ts';
import { moonPhasePath, type Point, skyLayout, towardSun } from './sky-view.ts';

const SVG = 'http://www.w3.org/2000/svg';
const CENTER: Point = { x: 60, y: 60 };
const R = 40;
const LAYOUT = skyLayout(
  { width: 1440, height: 900 },
  { lat: 35.68, selected: null, failed: false, window: false, pan: 0 },
);

function shadingFor(
  lit: number,
  moon: Horizontal,
  sun: Horizontal,
): { shaded: (at: Point) => boolean; sunward: number } {
  const svg = document.createElementNS(SVG, 'svg');
  const path = document.createElementNS(SVG, 'path');
  const sunward = towardSun(LAYOUT, moon, sun);
  path.setAttribute('d', moonPhasePath(CENTER, R, lit, sunward));
  svg.append(path);
  document.body.append(svg);
  return { shaded: (at) => path.isPointInFill(at), sunward };
}

/** The point at this fraction of the radius from the Moon's center, toward the Sun (negative: away from it). */
function along(sunward: number, fraction: number): Point {
  return { x: CENTER.x + fraction * R * Math.cos(sunward), y: CENTER.y + fraction * R * Math.sin(sunward) };
}

afterEach(() => {
  for (const svg of document.querySelectorAll('svg')) svg.remove();
});

describe('the Moon’s phase on the sky', () => {
  it('lights a waxing crescent on the side toward the Sun, which has set to its right', () => {
    const { shaded, sunward } = shadingFor(0.2, { az: 230, alt: 25 }, { az: 250, alt: -8 });
    expect(Math.cos(sunward)).toBeGreaterThan(0);
    expect(shaded(along(sunward, 0.85))).toBe(false);
    expect(shaded(along(sunward, 0.4))).toBe(true);
    expect(shaded(along(sunward, -0.85))).toBe(true);
  });

  it('shades a waning gibbous Moon on the side away from the Sun, which is rising to its left', () => {
    const { shaded, sunward } = shadingFor(0.75, { az: 200, alt: 40 }, { az: 115, alt: -5 });
    expect(Math.cos(sunward)).toBeLessThan(0);
    const away = along(sunward, -0.85);
    expect(away.x).toBeGreaterThan(CENTER.x);
    expect(shaded(away)).toBe(true);
    expect(shaded(along(sunward, -0.3))).toBe(false);
    expect(shaded(along(sunward, 0.85))).toBe(false);
  });
});
