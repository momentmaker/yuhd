/** Dark seas of the near side, as [x, y, radius] on a unit disc, north up. Placed after the real maria. */
export const MARIA: ReadonlyArray<[number, number, number]> = [
  [-0.28, -0.38, 0.24],
  [0.1, -0.32, 0.16],
  [0.3, -0.05, 0.2],
  [0.62, -0.18, 0.12],
  [-0.52, 0.02, 0.3],
  [-0.2, 0.32, 0.18],
  [0.12, 0.28, 0.14],
  [0.42, 0.3, 0.12],
  [-0.05, -0.02, 0.1],
];

/** A full-moon disc with limb darkening and soft maria, drawn once and reused. */
export function moonTexture(size = 160): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  const r = size / 2;
  c.translate(r, r);
  const limb = c.createRadialGradient(-r * 0.15, -r * 0.15, 0, 0, 0, r);
  limb.addColorStop(0, '#fbf6e8');
  limb.addColorStop(0.7, '#eee6d2');
  limb.addColorStop(1, '#c7bea9');
  c.fillStyle = limb;
  c.beginPath();
  c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.clip();
  c.filter = `blur(${size / 40}px)`;
  for (const [x, y, rad] of MARIA) {
    const g = c.createRadialGradient(x * r, y * r, 0, x * r, y * r, rad * r);
    g.addColorStop(0, 'rgba(120,118,112,.42)');
    g.addColorStop(1, 'rgba(120,118,112,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x * r, y * r, rad * r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  return canvas;
}

/**
 * Draws the Moon at its phase: the lit side toward the Sun, a soft terminator, and the night side faintly lit
 * by earthshine.
 */
export function drawMoon(
  ctx: CanvasRenderingContext2D,
  texture: HTMLCanvasElement,
  x: number,
  y: number,
  r: number,
  towardSun: number,
  elongationDeg: number,
  alpha: number,
): void {
  const halo = ctx.createRadialGradient(x, y, r, x, y, r * 6);
  const lit = (1 - Math.cos((elongationDeg * Math.PI) / 180)) / 2;
  halo.addColorStop(0, `rgba(255,244,222,${0.18 * alpha * (0.3 + lit)})`);
  halo.addColorStop(1, 'rgba(255,244,222,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(texture, x - r, y - r, r * 2, r * 2);
  ctx.translate(x, y);
  ctx.rotate(towardSun);
  const rx = r * Math.cos((elongationDeg * Math.PI) / 180);
  ctx.filter = `blur(${Math.max(0.8, r / 10)}px)`;
  ctx.fillStyle = 'rgba(10,14,28,.86)';
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, -Math.PI / 2, Math.PI / 2, true);
  ctx.ellipse(0, 0, Math.abs(rx), r + 2, 0, Math.PI / 2, -Math.PI / 2, rx > 0);
  ctx.fill();
  ctx.restore();
}
