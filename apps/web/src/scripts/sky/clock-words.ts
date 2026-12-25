export function timeIn(date: Date, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(date);
}

export const clockTime = (date: Date, tz: string): string =>
  timeIn(date, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const shortDate = (date: Date, tz: string): string =>
  timeIn(date, tz, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
