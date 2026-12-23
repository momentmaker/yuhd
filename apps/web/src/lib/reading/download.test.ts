import { describe, expect, it } from 'vitest';
import { downloadName } from './download.ts';

describe('downloadName', () => {
  it("names the download for the profile and the day, as spec 3.3's yuhd-reading-<label>-<date>.zip", () => {
    expect(downloadName('Kyoto test', '2026-12-22')).toBe('yuhd-reading-kyoto-test-2026-12-22.zip');
  });

  it("keeps a label's own letters, accents and scripts included", () => {
    expect(downloadName('Zoë, 1990', '2026-12-22')).toBe('yuhd-reading-zoë-1990-2026-12-22.zip');
  });

  it('keeps no slashes or dots from a label, so the name stays one file', () => {
    expect(downloadName('../../etc/passwd', '2026-12-22')).toBe('yuhd-reading-etc-passwd-2026-12-22.zip');
  });

  it('falls back to "chart" when a label has no letters or digits', () => {
    expect(downloadName(' — ', '2026-12-22')).toBe('yuhd-reading-chart-2026-12-22.zip');
  });
});
