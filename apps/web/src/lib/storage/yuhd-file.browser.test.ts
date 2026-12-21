import { describe, expect, it, vi } from 'vitest';
import { saveFile } from './yuhd-file.ts';

describe('saveFile', () => {
  it('offers the text as a download under its name', () => {
    const clicked: HTMLAnchorElement[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
    try {
      saveFile('yuhd-2026-12-18.yuhd', '{}');
    } finally {
      click.mockRestore();
    }
    expect(clicked.map((link) => [link.download, link.href.startsWith('blob:')])).toEqual([
      ['yuhd-2026-12-18.yuhd', true],
    ]);
  });
});
