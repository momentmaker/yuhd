import type { BirthDetails, BirthPlace, DayPart, Reading, Resolved } from './resolve.ts';

const PARTS: Readonly<Record<DayPart, string>> = {
  night: 'at night (midnight to 6 AM)',
  morning: 'in the morning (6 AM to noon)',
  afternoon: 'in the afternoon (noon to 6 PM)',
  evening: 'in the evening (6 PM to midnight)',
};
const WIDTHS: Readonly<Record<15 | 60 | 180, string>> = { 15: '15 minutes', 60: 'an hour', 180: '3 hours' };

export function formatOffset(seconds: number): string {
  if (seconds === 0) return 'UTC';
  const sign = seconds < 0 ? '−' : '+';
  const abs = Math.abs(seconds);
  const hours = Math.floor(abs / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;
  const mm = minutes > 0 || secs > 0 ? `:${String(minutes).padStart(2, '0')}` : '';
  const ss = secs > 0 ? `:${String(secs).padStart(2, '0')}` : '';
  return `UTC${sign}${hours}${mm}${ss}`;
}

/** The zone's long English name at that instant, or null when Intl only knows a GMT form. */
export function zoneName(timeZone: string, utcMs: number): string | null {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'long' })
    .formatToParts(new Date(utcMs))
    .find((part) => part.type === 'timeZoneName')?.value;
  return name && !name.startsWith('GMT') ? name : null;
}

export function clockText(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** The time to suggest after a gap: "3:30 AM", or "12:30 AM on June 20" when it falls on the next day. */
export function suggestionText(skipped: Extract<Resolved, { status: 'skipped' }>): string {
  const clock = clockText(skipped.suggestion);
  if (!skipped.suggestionDate) return clock;
  const [year = 0, month = 1, day = 1] = skipped.suggestionDate.split('-').map(Number);
  const date = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
    Date.UTC(year, month - 1, day),
  );
  return `${clock} on ${date}`;
}

function offsetText(reading: Reading, place: BirthPlace): string {
  if (reading.basis === 'local-mean-time') {
    return `${place.name}'s local mean time, ${formatOffset(reading.offsetSeconds)}`;
  }
  const name = zoneName(place.timeZone, reading.utcMs);
  return `${formatOffset(reading.offsetSeconds)}${name ? ` (${name})` : ''}`;
}

function readAs(resolved: Extract<Resolved, { status: 'ok' }>, place: BirthPlace): string {
  const start = offsetText(resolved.start, place);
  const end = offsetText(resolved.end, place);
  return start === end ? `read as ${start}` : `read as ${start} at the start and ${end} at the end`;
}

export function confirmationSentence(details: BirthDetails, resolved: Extract<Resolved, { status: 'ok' }>): string {
  const reading = readAs(resolved, details.place);
  const time = details.time;
  switch (time.kind) {
    case 'exact':
      return `${clockText(time.time)}, ${reading}.`;
    case 'rough':
      return `Around ${clockText(time.time)}, give or take ${WIDTHS[time.widthMinutes]}, ${reading}.`;
    case 'part':
      return `Sometime ${PARTS[time.part]}, ${reading}.`;
    case 'unknown':
      return `Time unknown, so the whole day, ${reading}.`;
  }
}
