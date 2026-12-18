import { writeFileSync } from 'node:fs';
import { loadRuntime } from '../src/core/runtime.ts';
import { momentFromUnixMs } from '../src/core/time.ts';
import { activationsAt, chartFromActivations, designMoment } from '../src/hd/human-design.ts';
import type { HdSide } from '../src/hd/types.ts';
import { mulberry32 } from '../test/helpers/random.ts';

type City = { city: string; zone: string; lat: number; lon: number };
const CITIES: readonly City[] = [
  { city: 'London, United Kingdom', zone: 'Europe/London', lat: 51.507, lon: -0.128 },
  { city: 'New York, United States', zone: 'America/New_York', lat: 40.713, lon: -74.006 },
  { city: 'Mexico City, Mexico', zone: 'America/Mexico_City', lat: 19.433, lon: -99.133 },
  { city: 'Lima, Peru', zone: 'America/Lima', lat: -12.046, lon: -77.043 },
  { city: 'Buenos Aires, Argentina', zone: 'America/Argentina/Buenos_Aires', lat: -34.604, lon: -58.382 },
  { city: 'Cape Town, South Africa', zone: 'Africa/Johannesburg', lat: -33.925, lon: 18.424 },
  { city: 'Nairobi, Kenya', zone: 'Africa/Nairobi', lat: -1.286, lon: 36.817 },
  { city: 'Cairo, Egypt', zone: 'Africa/Cairo', lat: 30.044, lon: 31.236 },
  { city: 'Mumbai, India', zone: 'Asia/Kolkata', lat: 19.076, lon: 72.878 },
  { city: 'Tokyo, Japan', zone: 'Asia/Tokyo', lat: 35.676, lon: 139.65 },
  { city: 'Sydney, Australia', zone: 'Australia/Sydney', lat: -33.869, lon: 151.209 },
  { city: 'Auckland, New Zealand', zone: 'Pacific/Auckland', lat: -36.848, lon: 174.763 },
];
const ERAS: readonly [number, number][] = [
  [1800, 1850],
  [1850, 1900],
  [1900, 1950],
  [1950, 2000],
  [2000, 2027],
];
const MINIMUM = 20;
const MAX_CANDIDATES = 300_000;
const REQUIRED_TAGS = 5 + 8 + ERAS.length + 2 + 1;

function localTime(unixMs: number, zone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(unixMs));
}

const { core } = await loadRuntime();
const random = mulberry32(20261217);
const covered = new Set<string>();
const pairs = new Set<string>();
const picked: object[] = [];

for (let i = 0; i < MAX_CANDIDATES; i++) {
  if (covered.size >= REQUIRED_TAGS && picked.length >= MINIMUM) break;
  const [fromYear, toYear] = ERAS[i % ERAS.length];
  const from = fromYear === 1800 ? Date.UTC(1800, 3, 1) : Date.UTC(fromYear, 0, 1);
  const unixMs = Math.floor((from + random() * (Date.UTC(toYear, 0, 1) - from)) / 60_000) * 60_000;
  const city = CITIES[Math.floor(random() * CITIES.length)];
  const birth = momentFromUnixMs(unixMs);
  const designJd = designMoment(core, birth).jdUt;
  const trueActs = [
    ...activationsAt(core, birth.jdUt, 'personality', 'true'),
    ...activationsAt(core, designJd, 'design', 'true'),
  ];
  const meanActs = [
    ...activationsAt(core, birth.jdUt, 'personality', 'mean'),
    ...activationsAt(core, designJd, 'design', 'mean'),
  ];
  const chart = chartFromActivations(trueActs, null);
  const nodeSplitSides: HdSide[] = trueActs
    .filter((a, k) => a.body === 'north-node' && a.line !== meanActs[k].line)
    .map((a) => a.side);
  const tags = [
    `type:${chart.type}`,
    `authority:${chart.authority}`,
    `era:${fromYear}`,
    `hemisphere:${city.lat > 0 ? 'N' : 'S'}`,
    ...(nodeSplitSides.length > 0 ? ['node-split'] : []),
  ];
  const pair = `${chart.type}@${fromYear}`;
  const addsTag = tags.some((tag) => !covered.has(tag));
  const addsPair = covered.size >= REQUIRED_TAGS && !pairs.has(pair);
  if (!addsTag && !addsPair) continue;
  for (const tag of tags) covered.add(tag);
  pairs.add(pair);
  picked.push({
    id: `jovian-${String(picked.length + 1).padStart(2, '0')}`,
    utc: new Date(unixMs).toISOString().replace('.000Z', 'Z'),
    ...city,
    localTime: localTime(unixMs, city.zone),
    expected: { type: chart.type, authority: chart.authority },
    nodeSplitSides,
  });
}

if (covered.size < REQUIRED_TAGS) throw new Error(`coverage incomplete: ${[...covered].sort().join(', ')}`);
if (picked.length < MINIMUM) throw new Error(`only ${picked.length} targets; raise the search size`);
writeFileSync(
  new URL('../test/fixtures/jovian-targets.json', import.meta.url),
  `${JSON.stringify({ targets: picked }, null, 2)}\n`,
);
console.log(`wrote ${picked.length} targets covering ${covered.size} tags`);
