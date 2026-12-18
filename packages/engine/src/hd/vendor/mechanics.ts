/*
 * Human Design mechanics adapted to TypeScript from natalengine 1.6.1,
 * src/calculators/humandesign.js (https://github.com/Unforced-Dev/natalengine).
 * Kept: gate wheel, gate order, lines, gate centers, channels, the motor-to-throat
 * search, definition counting and the cross angle. Descriptions are not vendored.
 * Renamed to yuhd names: "solar" is "solar-plexus".
 *
 * MIT License
 *
 * Copyright (c) 2024 unforced
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import { norm360 } from '../../core/angles.ts';
import { EngineError } from '../../core/errors.ts';
import type { Center, Channel, CrossAngle } from '../types.ts';

export const GATE_WHEEL_OFFSET = 358.25;
export const GATE_SPAN = 5.625;
export const LINE_SPAN = 0.9375;

export const GATE_ORDER: readonly number[] = [
  25, 17, 21, 51, 42, 3, 27, 24, 2, 23, 8, 20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56, 31, 33, 7, 4, 29, 59, 40, 64, 47,
  6, 46, 18, 48, 57, 32, 50, 28, 44, 1, 43, 14, 34, 9, 5, 26, 11, 10, 58, 38, 54, 61, 60, 41, 19, 13, 49, 30, 55, 37,
  63, 22, 36,
];

const CENTER_GATES: Readonly<Record<Center, readonly number[]>> = {
  head: [61, 63, 64],
  ajna: [4, 11, 17, 24, 43, 47],
  throat: [8, 12, 16, 20, 23, 31, 33, 35, 45, 56, 62],
  g: [1, 2, 7, 10, 13, 15, 25, 46],
  heart: [21, 26, 40, 51],
  sacral: [3, 5, 9, 14, 27, 29, 34, 42, 59],
  spleen: [18, 28, 32, 44, 48, 50, 57],
  'solar-plexus': [6, 22, 30, 36, 37, 49, 55],
  root: [19, 38, 39, 41, 52, 53, 54, 58, 60],
};

const GATE_CENTER = new Map<number, Center>(
  (Object.entries(CENTER_GATES) as [Center, readonly number[]][]).flatMap(([center, gates]) =>
    gates.map((gate): [number, Center] => [gate, center]),
  ),
);

export const CHANNELS: readonly Channel[] = [
  [1, 8],
  [2, 14],
  [3, 60],
  [4, 63],
  [5, 15],
  [6, 59],
  [7, 31],
  [9, 52],
  [10, 20],
  [10, 34],
  [10, 57],
  [11, 56],
  [12, 22],
  [13, 33],
  [16, 48],
  [17, 62],
  [18, 58],
  [19, 49],
  [20, 34],
  [20, 57],
  [21, 45],
  [23, 43],
  [24, 61],
  [25, 51],
  [26, 44],
  [27, 50],
  [28, 38],
  [29, 46],
  [30, 41],
  [32, 54],
  [34, 57],
  [35, 36],
  [37, 40],
  [39, 55],
  [42, 53],
  [47, 64],
];

const MOTORS: ReadonlySet<Center> = new Set<Center>(['sacral', 'heart', 'solar-plexus', 'root']);

function wheelOffset(lon: number): number {
  return norm360(norm360(lon) - GATE_WHEEL_OFFSET);
}

export function gateOf(lon: number): number {
  return GATE_ORDER[Math.min(Math.floor(wheelOffset(lon) / GATE_SPAN), 63)] as number;
}

export function lineOf(lon: number): number {
  return Math.min(Math.floor((wheelOffset(lon) % GATE_SPAN) / LINE_SPAN) + 1, 6);
}

export function centerOfGate(gate: number): Center {
  const center = GATE_CENTER.get(gate);
  if (!center) throw new EngineError('internal', `gate ${gate} has no center`);
  return center;
}

export function channelCenters(channel: Channel): [Center, Center] {
  return [centerOfGate(channel[0]), centerOfGate(channel[1])];
}

function adjacency(channels: readonly Channel[]): Map<Center, Set<Center>> {
  const links = new Map<Center, Set<Center>>();
  for (const channel of channels) {
    const [a, b] = channelCenters(channel);
    links.set(a, (links.get(a) ?? new Set()).add(b));
    links.set(b, (links.get(b) ?? new Set()).add(a));
  }
  return links;
}

function reachable(start: Center, links: Map<Center, Set<Center>>): Set<Center> {
  const seen = new Set<Center>([start]);
  const queue: Center[] = [start];
  while (queue.length > 0) {
    const current = queue.shift() as Center;
    for (const next of links.get(current) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

export function motorReachesThroat(channels: readonly Channel[]): boolean {
  const links = adjacency(channels);
  if (!links.has('throat')) return false;
  return [...reachable('throat', links)].some((center) => MOTORS.has(center));
}

export function countComponents(centers: ReadonlySet<Center>, channels: readonly Channel[]): number {
  const links = adjacency(channels);
  const seen = new Set<Center>();
  let components = 0;
  for (const center of centers) {
    if (seen.has(center)) continue;
    components += 1;
    for (const member of reachable(center, links)) seen.add(member);
  }
  return components;
}

export function crossAngleOf(personalityLine: number, designLine: number): CrossAngle {
  const profile = `${personalityLine}/${designLine}`;
  if (profile === '4/1') return 'jx';
  if (['5/1', '5/2', '6/2', '6/3'].includes(profile)) return 'lax';
  return 'rax';
}
