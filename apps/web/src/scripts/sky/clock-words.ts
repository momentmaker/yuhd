export function timeIn(date: Date, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(date);
}

export const clockTime = (date: Date, tz: string): string =>
  timeIn(date, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const shortDate = (date: Date, tz: string): string =>
  timeIn(date, tz, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** The same day and time as the visitor's own browser writes them, as the birth sentence does. */
export const theirDate = (date: Date, tz: string, locale?: string): string =>
  new Intl.DateTimeFormat(locale, {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
export const theirTime = (date: Date, tz: string, locale?: string): string =>
  new Intl.DateTimeFormat(locale, { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(date);
