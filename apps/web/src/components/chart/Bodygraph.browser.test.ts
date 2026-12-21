import '@fontsource-variable/ysabeau';
import '../../styles/global.css';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { COLUMN_ORDER, gateAnchor } from '../../lib/chart/bodygraph-geometry';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import Bodygraph from './Bodygraph.svelte';
import { svgDefsProblems } from './svg-defs.testing';

const FACES = ['17px "Ysabeau Variable"', '10.5px "Ysabeau Variable"'];

beforeAll(async () => {
  await Promise.all(FACES.map((face) => document.fonts.load(face)));
  for (const face of FACES) expect(document.fonts.check(face), face).toBe(true);
});

const props = { envelope: EXACT, selected: 'sun' as const, phone: false, still: true, onselect: () => {} };
const centers = (root: HTMLElement, selector: string): (string | null)[] =>
  [...root.querySelectorAll(selector)].map((c) => c.getAttribute('data-center'));

describe('the bodygraph', () => {
  it('draws two bodygraphs on one page, each from its own glow and blur', async () => {
    // #given two bodygraphs on one page
    await render(Bodygraph, props);
    await render(Bodygraph, props);
    // #then neither borrows the other's defs
    expect(svgDefsProblems()).toEqual([]);
  });

  it('draws nine centers and lights the four this chart defines', async () => {
    const { container } = await render(Bodygraph, props);
    expect(container.querySelectorAll('.center')).toHaveLength(9);
    expect(centers(container, '.center.defined')).toEqual(['ajna', 'throat', 'g', 'heart']);
  });

  it("lights the selected body's two gates at their conventional places, in two lights", async () => {
    const { container } = await render(Bodygraph, props);
    const personality = container.querySelector('[data-lit="personality"]');
    const design = container.querySelector('[data-lit="design"]');
    expect(personality?.getAttribute('cx')).toBe(String(gateAnchor(58).x));
    expect(personality?.getAttribute('cy')).toBe(String(gateAnchor(58).y));
    expect(design?.getAttribute('cx')).toBe(String(gateAnchor(48).x));
    expect(personality?.getAttribute('fill')).toBe('#ffe2b4');
    expect(design?.getAttribute('fill')).toBe('#cdd8ff');
  });

  it('selects a body from its row of activations', async () => {
    const onselect = vi.fn();
    const { container } = await render(Bodygraph, { ...props, onselect });
    container.querySelector('[data-body="moon"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('on a phone leaves out the rows and names the lit gates beside them', async () => {
    const { container } = await render(Bodygraph, { ...props, phone: true });
    expect(container.querySelectorAll('[data-body]')).toHaveLength(0);
    expect([...container.querySelectorAll('.lit-label')].map((t) => t.textContent)).toEqual(['58.6', '48.2']);
  });

  it('draws a center whose state depends on the birth time in dashes', async () => {
    const { container } = await render(Bodygraph, { ...props, envelope: WINDOW });
    expect(centers(container, '.center.depends')).toEqual(['heart', 'spleen', 'solar-plexus']);
  });
});

type Box = { left: number; top: number; right: number; bottom: number };

/** A text's box in the drawing's own units, with the font's line slack above and below its figures. */
function boxOf(text: SVGTextElement): Box {
  const b = text.getBBox();
  return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height };
}

const grown = (box: Box, by: number): Box => ({
  left: box.left - by,
  top: box.top - by,
  right: box.right + by,
  bottom: box.bottom + by,
});
const apart = (a: Box, b: Box): boolean =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

/** Whether any point of the box, sampled every unit, lies in a center's fill or on its outline. */
function meetsCenter(box: Box, center: SVGPathElement): boolean {
  for (let x = box.left; x <= box.right; x += 1) {
    for (let y = box.top; y <= box.bottom; y += 1) {
      const point = new DOMPoint(x, y);
      if (center.isPointInFill(point) || center.isPointInStroke(point)) return true;
    }
  }
  return false;
}

/** The gates the approved comp numbers: every activated gate, either side, on one of the chart's defined channels. */
function compNumbered(envelope: typeof EXACT): number[] {
  const channelGates = new Set((envelope.humanDesign.channels ?? []).flat());
  const activated = envelope.humanDesign.activations.flatMap((a) => (a.gate === null ? [] : [a.gate]));
  return [...new Set(activated)].filter((gate) => channelGates.has(gate)).sort((a, b) => a - b);
}

const numerals = (root: HTMLElement): SVGTextElement[] => [
  ...root.querySelectorAll<SVGTextElement>('.gate-labels text'),
];

describe('the gate numerals', () => {
  it('number the gates the approved comp numbers for the exact chart', async () => {
    // #given the exact chart
    // #when the bodygraph is drawn
    const { container } = await render(Bodygraph, props);
    // #then its numerals are the comp's: 1, 8, 11, 21, 45 and 56
    expect(
      numerals(container)
        .map((t) => Number(t.textContent))
        .sort((a, b) => a - b),
    ).toEqual(compNumbered(EXACT));
  });

  it('carry the Darkness Halo in the ground color, so no channel runs through them', async () => {
    const { container } = await render(Bodygraph, props);
    const style = getComputedStyle(numerals(container)[0] ?? container);
    expect({
      paintOrder: style.paintOrder,
      stroke: style.stroke,
      strokeWidth: style.strokeWidth,
      strokeLinejoin: style.strokeLinejoin,
    }).toEqual({ paintOrder: 'stroke', stroke: 'rgb(3, 5, 11)', strokeWidth: '4px', strokeLinejoin: 'round' });
  });

  it('keep clear of each other, halos and all', async () => {
    const { container } = await render(Bodygraph, props);
    const boxes = numerals(container).map((t) => ({ gate: t.textContent, box: grown(boxOf(t), 2) }));
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) expect(apart(a.box, b.box), `${a.gate} and ${b.gate}`).toBe(true);
    }
  });
});

describe('the lit gates’ numbers on a phone', () => {
  it('carry the Darkness Halo too, as a channel may pass beside them', async () => {
    const { container } = await render(Bodygraph, { ...props, selected: 'jupiter', phone: true });
    const style = getComputedStyle(container.querySelector('.lit-label') ?? container);
    expect({ paintOrder: style.paintOrder, stroke: style.stroke, strokeWidth: style.strokeWidth }).toEqual({
      paintOrder: 'stroke',
      stroke: 'rgb(3, 5, 11)',
      strokeWidth: '4px',
    });
  });

  it.each(COLUMN_ORDER)('touch no other number, numeral or center with %s selected', async (selected) => {
    // #given a phone's bodygraph with the body's gates lit, their numbers written beside them
    const { container } = await render(Bodygraph, { ...props, selected, phone: true });
    const labels = [...container.querySelectorAll<SVGTextElement>('.lit-label')].map((t) => ({
      text: t.textContent,
      box: boxOf(t),
    }));
    const centers = [...container.querySelectorAll<SVGPathElement>('.center')];
    // #when every pair of boxes is compared
    const clashes = labels.flatMap((label, i) => [
      ...labels
        .slice(i + 1)
        .flatMap((other) => (apart(label.box, other.box) ? [] : [`${label.text} on ${other.text}`])),
      ...numerals(container).flatMap((n) => (apart(label.box, boxOf(n)) ? [] : [`${label.text} on ${n.textContent}`])),
      ...centers.flatMap((c) => (meetsCenter(label.box, c) ? [`${label.text} on ${c.dataset['center']}`] : [])),
    ]);
    // #then nothing overlaps
    expect(labels.length).toBeGreaterThan(0);
    expect(clashes).toEqual([]);
  });
});
