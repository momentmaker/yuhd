/** One file in a `.zip`: its name inside the archive and its bytes. */
export type ZipFile = { name: string; bytes: Uint8Array };

const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

/** The CRC-32 a `.zip` checks each file against. */
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = (TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A local time in the two 16-bit words a `.zip` dates its files with. */
function dosTime(at: Date): { time: number; date: number } {
  return {
    time: (at.getHours() << 11) | (at.getMinutes() << 5) | Math.floor(at.getSeconds() / 2),
    date: ((at.getFullYear() - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate(),
  };
}

/** Names are UTF-8: general purpose flag bit 11. */
const UTF8 = 0x0800;
const VERSION = 20;

/**
 * A `.zip` of some files, each stored as it is (spec §3.3's Download: `prompt.md` and three PNGs, which are compressed
 * already), with no dependency: local headers and data, then the central directory, then its end record.
 */
export function zipFiles(files: readonly ZipFile[], made: Date): Uint8Array<ArrayBuffer> {
  const { time, date } = dosTime(made);
  const encoder = new TextEncoder();
  const entries = files.map((file) => ({ ...file, name: encoder.encode(file.name), crc: crc32(file.bytes) }));
  const localSize = entries.reduce((sum, e) => sum + 30 + e.name.length + e.bytes.length, 0);
  const centralSize = entries.reduce((sum, e) => sum + 46 + e.name.length, 0);
  const zip = new Uint8Array(localSize + centralSize + 22);
  const view = new DataView(zip.buffer);
  let at = 0;
  const u16 = (value: number): void => {
    view.setUint16(at, value, true);
    at += 2;
  };
  const u32 = (value: number): void => {
    view.setUint32(at, value, true);
    at += 4;
  };
  const bytes = (value: Uint8Array): void => {
    zip.set(value, at);
    at += value.length;
  };
  const offsets: number[] = [];
  for (const e of entries) {
    offsets.push(at);
    u32(0x04034b50);
    u16(VERSION);
    u16(UTF8);
    u16(0);
    u16(time);
    u16(date);
    u32(e.crc);
    u32(e.bytes.length);
    u32(e.bytes.length);
    u16(e.name.length);
    u16(0);
    bytes(e.name);
    bytes(e.bytes);
  }
  const central = at;
  entries.forEach((e, i) => {
    u32(0x02014b50);
    u16(VERSION);
    u16(VERSION);
    u16(UTF8);
    u16(0);
    u16(time);
    u16(date);
    u32(e.crc);
    u32(e.bytes.length);
    u32(e.bytes.length);
    u16(e.name.length);
    u16(0);
    u16(0);
    u16(0);
    u16(0);
    u32(0);
    u32(offsets[i] ?? 0);
    bytes(e.name);
  });
  const directory = at - central;
  u32(0x06054b50);
  u16(0);
  u16(0);
  u16(entries.length);
  u16(entries.length);
  u32(directory);
  u32(central);
  u16(0);
  return zip;
}
