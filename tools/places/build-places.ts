import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { lmtUntil } from '../../apps/web/src/lib/birth/zone-offset.ts';
import {
  buildPlacesFile,
  curatedNames,
  type Exonyms,
  parseAdmin1,
  parseCities,
  parseCountries,
  serializePlaces,
} from '../../apps/web/src/lib/places/build.ts';

// usage: node tools/places/build-places.ts [--update-lock]
const CACHE = new URL('./.cache/', import.meta.url);
const LOCK = new URL('./sources.json', import.meta.url);
const EXONYMS = new URL('./exonyms.json', import.meta.url);
const OUT = new URL('../../apps/web/src/data/places.json', import.meta.url);
const SOURCES = [
  { file: 'cities15000.zip', url: 'https://download.geonames.org/export/dump/cities15000.zip' },
  { file: 'admin1CodesASCII.txt', url: 'https://download.geonames.org/export/dump/admin1CodesASCII.txt' },
  { file: 'countryInfo.txt', url: 'https://download.geonames.org/export/dump/countryInfo.txt' },
] as const;
const MAX_GZIP_BYTES = 700_000;
type Lock = { file: string; sha256: string; retrieved: string }[];

const updateLock = process.argv.includes('--update-lock');
mkdirSync(CACHE, { recursive: true });
const lock: Lock = existsSync(LOCK) ? (JSON.parse(readFileSync(LOCK, 'utf8')) as Lock) : [];
const files: Lock = [];
for (const source of SOURCES) {
  const path = new URL(source.file, CACHE);
  const pinned = lock.find((entry) => entry.file === source.file);
  if (!existsSync(path)) {
    const response = await fetch(source.url);
    if (!response.ok) throw new Error(`${source.url}: HTTP ${response.status}`);
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
  }
  const sha256 = createHash('sha256').update(readFileSync(path)).digest('hex');
  if (pinned && pinned.sha256 !== sha256 && !updateLock) {
    throw new Error(
      `${source.file} changed since ${pinned.retrieved}; rerun with --update-lock to accept the new dump`,
    );
  }
  const retrieved = pinned?.sha256 === sha256 ? pinned.retrieved : new Date().toISOString().slice(0, 10);
  files.push({ file: source.file, sha256, retrieved });
}
if (updateLock || lock.length === 0) writeFileSync(LOCK, `${JSON.stringify(files, null, 2)}\n`);

const citiesText = execFileSync('unzip', ['-p', new URL('cities15000.zip', CACHE).pathname, 'cities15000.txt'], {
  maxBuffer: 128 * 1024 * 1024,
}).toString('utf8');
const cities = parseCities(citiesText);
const file = buildPlacesFile({
  cities,
  curated: curatedNames(JSON.parse(readFileSync(EXONYMS, 'utf8')) as Exonyms, cities),
  admin1: parseAdmin1(readFileSync(new URL('admin1CodesASCII.txt', CACHE), 'utf8')),
  countries: parseCountries(readFileSync(new URL('countryInfo.txt', CACHE), 'utf8')),
  lmtUntil,
  meta: {
    source: 'GeoNames cities15000',
    license: 'CC BY 4.0, geonames.org',
    files,
    tz: process.versions.tz ?? 'unknown',
  },
});
const text = serializePlaces(file);
writeFileSync(OUT, text);
const gzipBytes = gzipSync(text, { level: 9 }).length;
console.log(
  `wrote ${file.columns.name.length} places, ${file.zones.length} zones (tzdata ${file.meta.tz}), ${gzipBytes} bytes gzip -9`,
);
if (gzipBytes > MAX_GZIP_BYTES) {
  console.error(`places.json is ${gzipBytes} bytes gzip -9, over the ${MAX_GZIP_BYTES} byte budget`);
  process.exit(1);
}
