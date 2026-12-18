export function norm360(deg: number): number {
  const wrapped = deg % 360;
  const positive = wrapped < 0 ? wrapped + 360 : wrapped;
  return positive === 360 || positive === 0 ? 0 : positive;
}

export function angularDifference(a: number, b: number): number {
  const d = norm360(a - b);
  return d > 180 ? d - 360 : d;
}

export function arcseconds(deg: number): number {
  return deg * 3600;
}
