import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { nowStrip } from '../../lib/chart/now';
import { EXACT, TIMING } from '../../lib/chart/testing';
import NowStrip from './NowStrip.svelte';

const strip = nowStrip(TIMING, EXACT, { timeZone: 'UTC' });

describe('the now strip', () => {
  it('lists where the visitor is now, with dates, and the turning points ahead', async () => {
    const { container } = await render(NowStrip, { strip, working: false });
    await expect.element(page.getByRole('heading', { name: 'Right now' })).toBeVisible();
    await expect.element(page.getByText('Maha dasha', { exact: true })).toBeVisible();
    await expect.element(page.getByText(strip.now[0]?.dates ?? 'missing')).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Turning points ahead' })).toBeVisible();
    expect([...container.querySelectorAll('[lang="zh-Hans"]')].map((n) => n.textContent)).toContain('乙酉');
  });

  it('lists the turning points under their heading and ignores children when a strip exists', async () => {
    const children = createRawSnippet(() => ({ render: () => '<p class="failed-slot">The engine failed.</p>' }));
    const { container } = await render(NowStrip, { strip, working: false, children });
    const heading = [...container.querySelectorAll('h3')].find((h) => h.textContent === 'Turning points ahead');
    expect(strip.ahead.length).toBeGreaterThan(0);
    expect(heading?.nextElementSibling?.querySelectorAll('li').length).toBe(strip.ahead.length);
    expect(container.querySelector('.failed-slot')).toBeNull();
  });

  it('says it is working while the engine computes', async () => {
    await render(NowStrip, { strip: null, working: true });
    await expect.element(page.getByRole('status')).toHaveTextContent('Working out where you are now…');
  });

  it('shows what the page gives it when the engine failed', async () => {
    const children = createRawSnippet(() => ({ render: () => '<p class="failed-slot">The engine failed.</p>' }));
    const { container } = await render(NowStrip, { strip: null, working: false, children });
    expect(container.querySelector('.failed-slot')).not.toBeNull();
  });
});
