import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

/**
 * Writes the globe's coastlines into src/data/land.json from world-atlas (ISC), which packs Natural Earth's 1:110m land
 * (public domain). Each ring is one flat list of longitude and latitude in tenths of a degree. Run by hand:
 *
 *   node scripts/land.ts
 */
const SOURCE = 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json';
const SHA256 = 'ead5f68119c49a9250902e7da303bcb209341bbb8fefe7369a439b48b704658a';
const OUT = new URL('../src/data/land.json', import.meta.url);

type Point = [lon: number, lat: number];
type Topology = {
  transform: { scale: Point; translate: Point };
  arcs: Point[][];
  objects: { land: { geometries: { type: 'MultiPolygon'; arcs: number[][][] }[] } };
};

const response = await fetch(SOURCE);
if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`);
const file = Buffer.from(await response.arrayBuffer());
const sum = createHash('sha256').update(file).digest('hex');
if (sum !== SHA256) throw new Error(`${SOURCE} is not the file this script was written for (${sum})`);
const { transform, arcs, objects } = JSON.parse(file.toString('utf8')) as Topology;

/** TopoJSON stores each arc as steps from its first point, on a whole-number grid. */
const lines = arcs.map((steps) => {
  let [x, y] = [0, 0];
  return steps.map(([dx, dy]): Point => {
    x += dx;
    y += dy;
    return [x * transform.scale[0] + transform.translate[0], y * transform.scale[1] + transform.translate[1]];
  });
});
/** An arc by its number; one below zero is the arc `~number`, walked backward. */
const arcAt = (index: number): Point[] => (index < 0 ? [...(lines[~index] ?? [])].reverse() : (lines[index] ?? []));

const rings = objects.land.geometries
  .flatMap((geometry) => geometry.arcs.flat())
  .map((ring) => {
    const points = ring.flatMap((index, i) => arcAt(index).slice(i === 0 ? 0 : 1));
    const flat = points.flatMap(([lon, lat]) => [Math.round(lon * 10), Math.round(lat * 10)]);
    // Rounding can bring neighbors together: one of each stays.
    return flat.filter((_, i) => {
      const at = i - (i % 2);
      return at === 0 || flat[at] !== flat[at - 2] || flat[at + 1] !== flat[at - 1];
    });
  });
writeFileSync(OUT, `${JSON.stringify(rings)}\n`);
console.log(`wrote ${rings.length} rings, ${rings.flat().length / 2} points, to ${OUT.pathname}`);
