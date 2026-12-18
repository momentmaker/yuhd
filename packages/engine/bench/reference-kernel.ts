/** A fixed CPU workload. Its time on a machine, against the reference desktop's, says how fast that machine is. */
export function referenceKernel(): number {
  let a = 0x2545f491;
  let sum = 0;
  for (let i = 0; i < 4_000_000; i++) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r = ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    sum += Math.sin(r * 6.283185307179586) * Math.sqrt(r);
  }
  return sum;
}

/** Median wall time of the kernel in milliseconds, after one warm-up run. */
export function timeReferenceKernel(runs = 5): number {
  referenceKernel();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    referenceKernel();
    times.push(performance.now() - t0);
  }
  times.sort((x, y) => x - y);
  return times[Math.floor(runs / 2)] ?? Number.NaN;
}
