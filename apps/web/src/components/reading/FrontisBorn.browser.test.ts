import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import FrontisBorn from './FrontisBorn.svelte';

const SKY = {
  sun: { lon: 187, lat: 0 },
  moon: { lon: 89, lat: 0 },
  mercury: { lon: 204, lat: 0 },
  mars: { lon: 291, lat: 0 },
  jupiter: { lon: 225, lat: 0 },
};

describe('the sky he was born under, for About this reading', () => {
  it('draws one ring with every body, the ones the reading leans on lit and named', async () => {
    // #given a birth sky and the bodies its reading cites
    const { container } = await render(FrontisBorn, {
      positions: SKY,
      lit: ['sun', 'mercury'],
      caption: 'the sky he was born under',
    });
    // #then one ring, five bodies, two of them lit and named
    expect(container.querySelectorAll('.ring')).toHaveLength(1);
    expect(container.querySelectorAll('.body')).toHaveLength(5);
    expect([...container.querySelectorAll('.body.lit')]).toHaveLength(2);
    expect([...container.querySelectorAll('.name')].map((n) => n.textContent)).toEqual(['Sun', 'Mercury']);
    await expect.element(page.getByText('the sky he was born under')).toBeInTheDocument();
  });

  it('draws nothing while there is no sky to draw', async () => {
    const { container } = await render(FrontisBorn, { positions: null, lit: [], caption: 'the sky he was born under' });
    expect(container.querySelector('svg')).toBeNull();
  });
});
