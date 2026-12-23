import type { ChartEnvelope } from '@yuhd/engine';
import type { ChartStyle } from '../../lib/chart/rasi-geometry';
import { zipFiles } from '../../lib/reading/zip';
import { chartImages } from './chart-images';

/** The copy path's Download (spec §3.3): the prompt as `prompt.md` and the three chart images, in one `.zip`. */
export async function readingZip(
  prompt: string,
  envelope: ChartEnvelope,
  style: ChartStyle,
  made: Date,
): Promise<Blob> {
  const files = [
    { name: 'prompt.md', bytes: new TextEncoder().encode(prompt) },
    ...(await chartImages(envelope, style)),
  ];
  return new Blob([zipFiles(files, made)], { type: 'application/zip' });
}
