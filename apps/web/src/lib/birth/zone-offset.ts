const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timeZone, format);
  }
  return format;
}

/** Seconds the zone's clocks were ahead of UTC at an instant (taken to the whole second). */
export function zoneOffsetSeconds(timeZone: string, utcMs: number): number {
  const ms = Math.floor(utcMs / 1000) * 1000;
  const parts = formatter(timeZone).formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - ms) / 1000);
}

const FROM = Date.UTC(1700, 0, 1);

/**
 * When the zone first changed away from the offset tzdata gives it in 1700 (its local mean time), to the second;
 * null when the offset never changes (zones such as Etc/UTC).
 */
export function lmtUntil(timeZone: string): number | null {
  const base = zoneOffsetSeconds(timeZone, FROM);
  let before = FROM;
  for (let year = 1701; year <= 2100; year++) {
    const at = Date.UTC(year, 0, 1);
    if (zoneOffsetSeconds(timeZone, at) !== base) {
      let lo = before;
      let hi = at;
      while (hi - lo > 1000) {
        const mid = lo + Math.floor((hi - lo) / 2000) * 1000;
        if (zoneOffsetSeconds(timeZone, mid) === base) lo = mid;
        else hi = mid;
      }
      return hi;
    }
    before = at;
  }
  return null;
}
