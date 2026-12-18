import { bisectInstant } from '../core/bisect.ts';

const RESOLUTION_SECONDS = 1;

export function findValueChanges(
  valueAt: (jd: number) => string,
  fromJd: number,
  toJd: number,
  stepDays: number,
): { jd: number; value: string }[] {
  const changes: { jd: number; value: string }[] = [];
  let a = fromJd;
  let va = valueAt(a);
  while (a < toJd) {
    const b = Math.min(a + stepDays, toJd);
    const vb = valueAt(b);
    if (vb !== va) {
      const jd = bisectInstant((x) => valueAt(x) === va, a, b, RESOLUTION_SECONDS);
      const value = valueAt(jd);
      changes.push({ jd, value });
      a = jd;
      va = value;
      continue;
    }
    a = b;
  }
  return changes;
}

export function findAngleCrossings(
  diffAt: (jd: number) => number,
  fromJd: number,
  toJd: number,
  stepDays: number,
): number[] {
  const hits: number[] = [];
  let a = fromJd;
  let da = diffAt(a);
  while (a < toJd) {
    const b = Math.min(a + stepDays, toJd);
    const db = diffAt(b);
    if (Math.sign(da) !== Math.sign(db) && Math.abs(da - db) < 180) {
      const side = Math.sign(da);
      hits.push(bisectInstant((x) => Math.sign(diffAt(x)) === side, a, b, RESOLUTION_SECONDS));
    }
    a = b;
    da = db;
  }
  return hits;
}
