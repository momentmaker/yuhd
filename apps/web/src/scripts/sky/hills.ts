type Rgb = readonly [number, number, number];
type Point = readonly [x: number, y: number];

interface Ridge {
  /** Height of the ridge line above the horizon, in px, at its mean. */
  rise: number;
  roughness: number;
  top: Rgb;
  bottom: Rgb;
  trees: number;
  seed: number;
}

const RIDGES: readonly Ridge[] = [
  { rise: 30, roughness: 10, top: [50, 58, 86], bottom: [34, 39, 60], trees: 0, seed: 3 },
  { rise: 14, roughness: 12, top: [30, 34, 51], bottom: [21, 23, 35], trees: 0.16, seed: 11 },
  { rise: -8, roughness: 10, top: [16, 17, 26], bottom: [11, 12, 18], trees: 0.42, seed: 23 },
  { rise: -30, roughness: 7, top: [7, 7, 10], bottom: [5, 5, 7], trees: 0.3, seed: 41 },
];

function noise1d(seed: number): (x: number) => number {
  const lattice = Array.from({ length: 512 }, (_, i) => {
    const s = Math.sin((i + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return s - Math.floor(s);
  });
  return (x: number) => {
    const i = Math.floor(x);
    const f = x - i;
    const a = lattice[((i % 512) + 512) % 512] ?? 0;
    const b = lattice[(((i + 1) % 512) + 512) % 512] ?? 0;
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  };
}

function fractal(seed: number): (x: number) => number {
  const n = noise1d(seed);
  return (x: number) => n(x / 140) * 0.55 + n(x / 52 + 17) * 0.28 + n(x / 19 + 41) * 0.12 + n(x / 7 + 3) * 0.05;
}

/** One ridge as shapes: its line, the trees and roofs that stand on it, and the town's lit windows, 2px square. */
export interface RidgeShapes {
  /** Where the ridge's shading starts, and the color it runs from and to. */
  shadeTop: number;
  top: Rgb;
  bottom: Rgb;
  line: Point[];
  trees: Point[][];
  roofs: Point[][];
  windows: Point[];
}

/** Where the far town stands, across the view. */
export const townAt = (width: number): number => width * 0.36;

/** The four ridges, far to near, for a view of this width and horizon. Pure: the same view gives the same hills. */
export function hillShapes(width: number, horizon: number): RidgeShapes[] {
  return RIDGES.map((ridge, index) => {
    const f = fractal(ridge.seed);
    const line: Point[] = [];
    for (let x = -4; x <= width + 4; x += 3) line.push([x, horizon - ridge.rise - f(x) * ridge.roughness * 2.2]);
    const yAt = (x: number): number =>
      line[Math.max(0, Math.min(line.length - 1, Math.round((x + 4) / 3)))]?.[1] ?? horizon;

    const trees: Point[][] = [];
    if (ridge.trees > 0) {
      const rnd = noise1d(ridge.seed + 7);
      for (let x = 0; x < width; x += 4 + rnd(x) * 7) {
        if (rnd(x * 0.013 + ridge.seed) > ridge.trees + 0.35) continue;
        const h = 5 + rnd(x * 1.7) * (index === 2 ? 13 : 8);
        const w = h * (0.32 + rnd(x * 2.3) * 0.12);
        const base = yAt(x) + 1;
        trees.push([
          [x - w, base],
          [x, base - h],
          [x + w, base],
        ]);
      }
    }

    const roofs: Point[][] = [];
    const windows: Point[] = [];
    if (index === 1) {
      for (let k = 0; k < 14; k++) {
        const x = townAt(width) - 80 + k * 12 + (k % 3) * 2;
        const base = yAt(x) + 2;
        const w = 8 + (k % 2) * 3;
        const h = 6 + (k % 3);
        roofs.push([
          [x - 1, base],
          [x - 1, base - h],
          [x + w / 2, base - h - 3.5],
          [x + w + 1, base - h],
          [x + w + 1, base],
        ]);
        if (k % 3 !== 1) {
          windows.push([x + 2, base - h + 1.5]);
          if (k % 4 === 0) windows.push([x + w - 3, base - h + 1.5]);
        }
      }
    }
    return {
      shadeTop: horizon - ridge.rise - ridge.roughness * 2.2,
      top: ridge.top,
      bottom: ridge.bottom,
      line,
      trees,
      roofs,
      windows,
    };
  });
}

const rgb = (c: Rgb, a = 1): string => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/**
 * Paints the hills under the horizon: four ridges stepping from hazy blue to near black, a treeline and a few
 * roofs on the nearer ridges, and a far town's glow with its lit windows. Pure function of size and seeds.
 */
export function paintHills(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  horizon: number,
  dpr: number,
  glow: Rgb,
): void {
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const c = canvas.getContext('2d');
  if (!c) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, width, height);

  const townX = townAt(width);
  const town = c.createRadialGradient(townX, horizon - 4, 0, townX, horizon - 4, Math.max(160, width * 0.16));
  town.addColorStop(0, rgb(glow, 0.55));
  town.addColorStop(0.45, rgb(glow, 0.16));
  town.addColorStop(1, rgb(glow, 0));
  c.fillStyle = town;
  c.fillRect(0, horizon - 220, width, 260);

  const fillShape = (points: readonly Point[]): void => {
    c.beginPath();
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
  };
  for (const ridge of hillShapes(width, horizon)) {
    const g = c.createLinearGradient(0, ridge.shadeTop, 0, height);
    g.addColorStop(0, rgb(ridge.top));
    g.addColorStop(0.35, rgb(ridge.bottom));
    g.addColorStop(1, rgb(ridge.bottom));
    c.fillStyle = g;
    fillShape([[-4, height], ...ridge.line, [width + 4, height]]);
    c.fillStyle = rgb(ridge.top);
    for (const shape of [...ridge.trees, ...ridge.roofs]) fillShape(shape);
    c.fillStyle = 'rgba(255,207,143,.92)';
    for (const [x, y] of ridge.windows) c.fillRect(x, y, 2, 2);
  }

  const grain = c.createImageData(Math.ceil(width * dpr), Math.ceil(height * dpr));
  const data = grain.data;
  let s = 7;
  for (let i = 0; i < data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = (s / 2147483647) * 255;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 9;
  }
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grain.width;
  grainCanvas.height = grain.height;
  grainCanvas.getContext('2d')?.putImageData(grain, 0, 0);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(grainCanvas, 0, 0);
  c.restore();
}
