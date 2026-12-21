import '../../styles/global.css';
import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { FOLDS } from '../../lib/chart/fact-folds';
import { chartFacts, type FactGroup } from '../../lib/chart/facts';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import FactsList from './FactsList.svelte';

const groupOf = (envelope: ChartEnvelope, system: FactGroup['system']): FactGroup => {
  const group = chartFacts(envelope).find((g) => g.system === system);
  if (!group) throw new Error(`no ${system} facts`);
  return group;
};
const none: ReadonlySet<string> = new Set();

describe('a facts list', () => {
  it('leads with the headline facts and folds the rest under "show"', async () => {
    const { container } = await render(FactsList, {
      group: groupOf(EXACT, 'human-design'),
      folds: FOLDS['human-design'],
      lit: none,
    });
    expect([...container.querySelectorAll('.facts > dl > .fact > dt')].map((dt) => dt.textContent)).toEqual([
      'Type',
      'Authority',
      'Profile',
      'Definition',
      'Incarnation cross',
    ]);
    const folds = [...container.querySelectorAll('details')];
    expect(folds.map((d) => d.querySelector('summary .fold-title')?.textContent)).toEqual([
      'centers and channels',
      'all 26 activations',
    ]);
    expect(folds.every((d) => !d.open)).toBe(true);
  });

  it('lights the facts of the selected body, design ones in their own light', async () => {
    const { container } = await render(FactsList, {
      group: groupOf(EXACT, 'human-design'),
      folds: FOLDS['human-design'],
      lit: new Set(['hd.personality.sun', 'hd.design.sun']),
    });
    expect(container.querySelector('[data-fact="hd.personality.sun"]')?.classList.contains('on')).toBe(true);
    expect(container.querySelector('[data-fact="hd.design.sun"]')?.classList.contains('design')).toBe(true);
    expect(container.querySelector('[data-fact="hd.type"]')?.classList.contains('on')).toBe(false);
  });

  it('says what a kind of fact is when asked', async () => {
    await render(FactsList, { group: groupOf(EXACT, 'human-design'), folds: FOLDS['human-design'], lit: none });
    const ask = page.getByRole('button', { name: 'What is this?' }).first();
    await ask.click();
    await expect.element(ask).toHaveAttribute('aria-expanded', 'true');
    await expect
      .element(page.getByText('Your type is the broad way you meet the world in Human Design.', { exact: false }))
      .toBeVisible();
  });

  it('shows the possibilities for a fact that depends on the birth time, and no value for it', async () => {
    const { container } = await render(FactsList, {
      group: groupOf(WINDOW, 'human-design'),
      folds: FOLDS['human-design'],
      lit: none,
    });
    const type = container.querySelector('[data-fact="hd.type"]');
    expect(type?.querySelector('.dep')?.textContent).toBe(
      'Depends on your birth time: Manifestor (74%) or Projector (26%).',
    );
    expect(type?.querySelector('.v')).toBeNull();
  });

  it('sets Han characters in their own face, marked as Chinese, and cites each fact', async () => {
    const { container } = await render(FactsList, { group: groupOf(EXACT, 'bazi'), folds: FOLDS.bazi, lit: none });
    expect(container.querySelector('[lang="zh-Hans"]')?.textContent).toBe('庚午');
    expect(container.querySelector('[data-fact="bz.month"] .c')?.textContent).toBe('⟦bz:pillar:month:wu-zi⟧');
  });

  it('leaves every meaning slot empty until phase 3c writes one', async () => {
    const { container } = await render(FactsList, {
      group: groupOf(EXACT, 'jyotish'),
      folds: FOLDS.jyotish,
      lit: none,
    });
    expect(container.querySelectorAll('.fact').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.meaning')).toHaveLength(0);
  });

  it('marks the Han names in a window fact as Chinese', async () => {
    const day = WINDOW.windowVariation?.['bz.day'];
    if (!day) throw new Error('no bz.day variation in the window fixture');
    const split: ChartEnvelope = {
      ...WINDOW,
      bazi: { ...WINDOW.bazi, pillars: { ...WINDOW.bazi.pillars, day: null } },
      windowVariation: { ...WINDOW.windowVariation, 'bz.day': { ...day, kept: null } },
    };
    const { container } = await render(FactsList, { group: groupOf(split, 'bazi'), folds: FOLDS.bazi, lit: none });
    expect(container.querySelector('[data-fact="bz.day"] .dep [lang="zh-Hans"]')).not.toBeNull();
  });

  it('keeps the citation visible but out of the reading order', async () => {
    const { container } = await render(FactsList, { group: groupOf(EXACT, 'bazi'), folds: FOLDS.bazi, lit: none });
    expect(container.querySelector('[data-fact="bz.month"] .c')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('describes each what-is-this button by its label and its value', async () => {
    const { container } = await render(FactsList, { group: groupOf(EXACT, 'bazi'), folds: FOLDS.bazi, lit: none });
    const row = container.querySelector('[data-fact="bz.month"]');
    const ids = row?.querySelector('button.what')?.getAttribute('aria-describedby')?.split(' ') ?? [];
    const described = ids.map((id) => container.querySelector(`[id="${id}"]`)?.textContent ?? '').join(' ');
    expect(described).toContain(row?.querySelector('dt')?.textContent ?? 'missing');
    expect(described).toContain(row?.querySelector('.v')?.textContent ?? 'missing');
  });

  it.each([
    ['exact', EXACT],
    ['window', WINDOW],
  ])('gives every %s fact valid, resolvable description ids', async (_name, envelope) => {
    for (const group of chartFacts(envelope)) {
      const { container } = await render(FactsList, { group, folds: [], lit: none });
      const ids = [...container.querySelectorAll('[id]')].map((el) => el.id);
      expect(ids.filter((id, at) => ids.indexOf(id) !== at)).toEqual([]);
      for (const button of container.querySelectorAll('button.what')) {
        const refs = button.getAttribute('aria-describedby')?.split(' ') ?? [];
        expect(refs.length).toBeGreaterThan(0);
        for (const ref of refs) expect(container.querySelectorAll(`[id="${ref}"]`)).toHaveLength(1);
      }
    }
  });
});
