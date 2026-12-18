/** Zodiac wheels drawn the astrological way: 0° at the left, longitude growing counterclockwise. */
export function wheelPoint(lonDeg: number, radius: number): { x: number; y: number } {
  const theta = ((180 + lonDeg) * Math.PI) / 180;
  return { x: radius * Math.cos(theta), y: -radius * Math.sin(theta) };
}

export function sectorPath(from: number, to: number, inner: number, outer: number): string {
  const a = wheelPoint(from, outer);
  const b = wheelPoint(to, outer);
  const c = wheelPoint(to, inner);
  const d = wheelPoint(from, inner);
  const large = to - from > 180 ? 1 : 0;
  const f = (n: number): string => n.toFixed(2);
  return `M${f(a.x)} ${f(a.y)} A${outer} ${outer} 0 ${large} 0 ${f(b.x)} ${f(b.y)} L${f(c.x)} ${f(c.y)} A${inner} ${inner} 0 ${large} 1 ${f(d.x)} ${f(d.y)} Z`;
}

/** Rotation that lays text along the radius and keeps it upright. */
export function radialRotation(lonDeg: number): number {
  const screen = -(180 + lonDeg);
  const norm = ((screen % 360) + 360) % 360;
  return norm > 90 && norm < 270 ? norm - 180 : norm;
}
