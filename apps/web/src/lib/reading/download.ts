/**
 * The copy path's download's file name (spec §3.3): `yuhd-reading-<label>-<date>.zip`. The label keeps its own letters
 * and digits, accents and other scripts included, joined by hyphens, so nothing in it can make the name a path.
 */
export function downloadName(label: string, date: string): string {
  const words = label
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return `yuhd-reading-${words || 'chart'}-${date}.zip`;
}
