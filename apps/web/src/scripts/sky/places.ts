export interface Place {
  name: string;
  lat: number;
  lon: number;
  timeZone: string;
}

const p = (name: string, lat: number, lon: number, timeZone: string): Place => ({ name, lat, lon, timeZone });

/** A fixed list until place search arrives in phase 3. */
export const CITIES: readonly Place[] = [
  p('Tokyo', 35.68, 139.69, 'Asia/Tokyo'),
  p('Kyoto', 35.01, 135.77, 'Asia/Tokyo'),
  p('Osaka', 34.69, 135.5, 'Asia/Tokyo'),
  p('Sapporo', 43.06, 141.35, 'Asia/Tokyo'),
  p('Seoul', 37.57, 126.98, 'Asia/Seoul'),
  p('Beijing', 39.9, 116.41, 'Asia/Shanghai'),
  p('Shanghai', 31.23, 121.47, 'Asia/Shanghai'),
  p('Hong Kong', 22.32, 114.17, 'Asia/Hong_Kong'),
  p('Taipei', 25.03, 121.57, 'Asia/Taipei'),
  p('Singapore', 1.35, 103.82, 'Asia/Singapore'),
  p('Kuala Lumpur', 3.14, 101.69, 'Asia/Kuala_Lumpur'),
  p('Bangkok', 13.76, 100.5, 'Asia/Bangkok'),
  p('Ho Chi Minh City', 10.82, 106.63, 'Asia/Ho_Chi_Minh'),
  p('Manila', 14.6, 120.98, 'Asia/Manila'),
  p('Jakarta', -6.21, 106.85, 'Asia/Jakarta'),
  p('Delhi', 28.61, 77.21, 'Asia/Kolkata'),
  p('Mumbai', 19.08, 72.88, 'Asia/Kolkata'),
  p('Bengaluru', 12.97, 77.59, 'Asia/Kolkata'),
  p('Chennai', 13.08, 80.27, 'Asia/Kolkata'),
  p('Kolkata', 22.57, 88.36, 'Asia/Kolkata'),
  p('Varanasi', 25.32, 82.97, 'Asia/Kolkata'),
  p('Kathmandu', 27.72, 85.32, 'Asia/Kathmandu'),
  p('Colombo', 6.93, 79.86, 'Asia/Colombo'),
  p('Dhaka', 23.81, 90.41, 'Asia/Dhaka'),
  p('Karachi', 24.86, 67.0, 'Asia/Karachi'),
  p('Dubai', 25.2, 55.27, 'Asia/Dubai'),
  p('Tehran', 35.69, 51.39, 'Asia/Tehran'),
  p('Istanbul', 41.01, 28.98, 'Europe/Istanbul'),
  p('Jerusalem', 31.77, 35.21, 'Asia/Jerusalem'),
  p('Cairo', 30.04, 31.24, 'Africa/Cairo'),
  p('Lagos', 6.52, 3.38, 'Africa/Lagos'),
  p('Nairobi', -1.29, 36.82, 'Africa/Nairobi'),
  p('Johannesburg', -26.2, 28.05, 'Africa/Johannesburg'),
  p('Cape Town', -33.92, 18.42, 'Africa/Johannesburg'),
  p('Moscow', 55.76, 37.62, 'Europe/Moscow'),
  p('Athens', 37.98, 23.73, 'Europe/Athens'),
  p('Warsaw', 52.23, 21.01, 'Europe/Warsaw'),
  p('Berlin', 52.52, 13.4, 'Europe/Berlin'),
  p('Vienna', 48.21, 16.37, 'Europe/Vienna'),
  p('Rome', 41.9, 12.5, 'Europe/Rome'),
  p('Zurich', 47.38, 8.54, 'Europe/Zurich'),
  p('Amsterdam', 52.37, 4.9, 'Europe/Amsterdam'),
  p('Paris', 48.86, 2.35, 'Europe/Paris'),
  p('Madrid', 40.42, -3.7, 'Europe/Madrid'),
  p('Barcelona', 41.39, 2.17, 'Europe/Madrid'),
  p('Lisbon', 38.72, -9.14, 'Europe/Lisbon'),
  p('London', 51.51, -0.13, 'Europe/London'),
  p('Dublin', 53.35, -6.26, 'Europe/Dublin'),
  p('Edinburgh', 55.95, -3.19, 'Europe/London'),
  p('Stockholm', 59.33, 18.07, 'Europe/Stockholm'),
  p('Oslo', 59.91, 10.75, 'Europe/Oslo'),
  p('Copenhagen', 55.68, 12.57, 'Europe/Copenhagen'),
  p('Helsinki', 60.17, 24.94, 'Europe/Helsinki'),
  p('Reykjavik', 64.15, -21.94, 'Atlantic/Reykjavik'),
  p('New York', 40.71, -74.01, 'America/New_York'),
  p('Boston', 42.36, -71.06, 'America/New_York'),
  p('Washington', 38.91, -77.04, 'America/New_York'),
  p('Miami', 25.76, -80.19, 'America/New_York'),
  p('Atlanta', 33.75, -84.39, 'America/New_York'),
  p('Toronto', 43.65, -79.38, 'America/Toronto'),
  p('Montreal', 45.5, -73.57, 'America/Toronto'),
  p('Chicago', 41.88, -87.63, 'America/Chicago'),
  p('Austin', 30.27, -97.74, 'America/Chicago'),
  p('Houston', 29.76, -95.37, 'America/Chicago'),
  p('Mexico City', 19.43, -99.13, 'America/Mexico_City'),
  p('Denver', 39.74, -104.99, 'America/Denver'),
  p('Phoenix', 33.45, -112.07, 'America/Phoenix'),
  p('Los Angeles', 34.05, -118.24, 'America/Los_Angeles'),
  p('San Francisco', 37.77, -122.42, 'America/Los_Angeles'),
  p('Seattle', 47.61, -122.33, 'America/Los_Angeles'),
  p('Vancouver', 49.28, -123.12, 'America/Vancouver'),
  p('Honolulu', 21.31, -157.86, 'Pacific/Honolulu'),
  p('Anchorage', 61.22, -149.9, 'America/Anchorage'),
  p('Bogotá', 4.71, -74.07, 'America/Bogota'),
  p('Lima', -12.05, -77.04, 'America/Lima'),
  p('Santiago', -33.45, -70.67, 'America/Santiago'),
  p('Buenos Aires', -34.6, -58.38, 'America/Argentina/Buenos_Aires'),
  p('São Paulo', -23.55, -46.63, 'America/Sao_Paulo'),
  p('Rio de Janeiro', -22.91, -43.17, 'America/Sao_Paulo'),
  p('Sydney', -33.87, 151.21, 'Australia/Sydney'),
  p('Melbourne', -37.81, 144.96, 'Australia/Melbourne'),
  p('Brisbane', -27.47, 153.03, 'Australia/Brisbane'),
  p('Perth', -31.95, 115.86, 'Australia/Perth'),
  p('Auckland', -36.85, 174.76, 'Pacific/Auckland'),
];

export function findCity(name: string): Place | undefined {
  const wanted = name.trim().toLowerCase();
  return CITIES.find((c) => c.name.toLowerCase() === wanted);
}

/** The place we show "right now" for: the first city in the visitor's time zone, or one on its meridian. */
export function placeForTimeZone(timeZone: string, now = new Date()): Place {
  const city = CITIES.find((c) => c.timeZone === timeZone);
  if (city) return city;
  const offsetHours = timeZoneOffsetMinutes(now.getTime(), timeZone) / 60;
  return { name: 'your time zone', lat: 35, lon: offsetHours * 15, timeZone };
}

/** Minutes the zone's clock is ahead of UTC at the given instant. */
export function timeZoneOffsetMinutes(utcMs: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(utcMs));
  const get = (type: Intl.DateTimeFormatPartTypes): number => Number(parts.find((x) => x.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60_000);
}

/** The instant a wall-clock time happened in a time zone (the earlier one when clocks fell back). */
export function zonedTimeToUtc(
  wall: { year: number; month: number; day: number; hour: number; minute: number },
  timeZone: string,
): Date {
  const guess = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);
  const first = guess - timeZoneOffsetMinutes(guess, timeZone) * 60_000;
  const second = guess - timeZoneOffsetMinutes(first, timeZone) * 60_000;
  return new Date(Math.min(first, second));
}
