import { describe, expect, it } from 'vitest';
import { crc32, zipFiles } from './zip.ts';

const text = (s: string) => new TextEncoder().encode(s);
/** The names a zip's central directory lists, read back by walking its records. */
function names(zip: Uint8Array): string[] {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.byteLength - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    expect(view.getUint32(at, true)).toBe(0x02014b50);
    const nameLength = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true);
    const comment = view.getUint16(at + 32, true);
    out.push(new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength)));
    at += 46 + nameLength + extra + comment;
  }
  return out;
}

describe('crc32', () => {
  it('gives the standard check value for "123456789"', () => {
    expect(crc32(text('123456789'))).toBe(0xcbf43926);
  });
});

describe('zipFiles', () => {
  const files = [
    { name: 'prompt.md', bytes: text('# A reading of one birth moment\n') },
    { name: 'bazi.png', bytes: new Uint8Array([137, 80, 78, 71, 0, 255]) },
  ];

  it('lists every file in its central directory, in order', () => {
    expect(names(zipFiles(files, new Date('2026-12-22T10:00:00Z')))).toEqual(['prompt.md', 'bazi.png']);
  });

  it('stores each file as it is, after a local header carrying its checksum and size', () => {
    const zip = zipFiles(files, new Date('2026-12-22T10:00:00Z'));
    const view = new DataView(zip.buffer);
    // #then the first record is a stored file whose checksum, sizes and bytes are the prompt's own
    expect([
      view.getUint32(0, true),
      view.getUint16(8, true),
      view.getUint32(14, true),
      view.getUint32(18, true),
    ]).toEqual([0x04034b50, 0, crc32(files[0]?.bytes ?? new Uint8Array()), files[0]?.bytes.length]);
    const start = 30 + 'prompt.md'.length;
    expect(new TextDecoder().decode(zip.subarray(start, start + (files[0]?.bytes.length ?? 0)))).toBe(
      '# A reading of one birth moment\n',
    );
  });

  it("records the central directory's true size and place, as strict readers check", () => {
    const zip = zipFiles(files, new Date('2026-12-22T10:00:00Z'));
    const view = new DataView(zip.buffer);
    const end = zip.byteLength - 22;
    // #then the directory runs from its recorded offset right up to the end record
    expect(view.getUint32(end + 16, true) + view.getUint32(end + 12, true)).toBe(end);
  });

  it('dates its files in the local time it was made, in the format zip tools read', () => {
    const zip = zipFiles(files, new Date(2026, 11, 22, 10, 30, 14));
    const view = new DataView(zip.buffer);
    const time = view.getUint16(10, true);
    const date = view.getUint16(12, true);
    expect([date >> 9, (date >> 5) & 15, date & 31, time >> 11, (time >> 5) & 63, (time & 31) * 2]).toEqual([
      46, 12, 22, 10, 30, 14,
    ]);
  });

  it('names files in UTF-8, as a profile label with accents needs', () => {
    const zip = zipFiles([{ name: 'é.md', bytes: text('x') }], new Date('2026-12-22T10:00:00Z'));
    expect([new DataView(zip.buffer).getUint16(6, true) & 0x800, names(zip)]).toEqual([0x800, ['é.md']]);
  });
});
