import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import FrontisChannels from './FrontisChannels.svelte';

describe('the gifts page’s figure', () => {
  it('lights every defined channel in the bodygraph, and names each beside it', async () => {
    // #given a chart with channels 1–8, 11–56 and 21–45 defined
    const { container } = await render(FrontisChannels, { envelope: EXACT });
    // #then the three are lit and named, and the caption counts them
    expect(container.querySelectorAll('.channel.lit').length).toBe(3);
    for (const name of ['channel 1–8', 'channel 11–56', 'channel 21–45']) {
      await expect.element(page.getByText(name)).toBeInTheDocument();
    }
    await expect.element(page.getByText('three channels')).toBeInTheDocument();
  });

  it('says one channel in the singular', async () => {
    await render(FrontisChannels, {
      envelope: { ...EXACT, humanDesign: { ...EXACT.humanDesign, channels: [[1, 8]] } },
    });
    await expect.element(page.getByText('one channel', { exact: true })).toBeInTheDocument();
  });

  it('says the channels it counts for an unknown birth time hold whatever the time was', async () => {
    await render(FrontisChannels, { envelope: WINDOW });
    await expect.element(page.getByText('two channels, whatever the birth time', { exact: true })).toBeInTheDocument();
  });
});
