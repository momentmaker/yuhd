import '@fontsource-variable/ysabeau';
import '@fontsource-variable/ysabeau/wght-italic.css';
import '@fontsource-variable/ysabeau-sc';
import '../../styles/global.css';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { NORTH_HOUSES, SIGNS, southCell } from '../../lib/chart/rasi-geometry';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import RasiChart from './RasiChart.svelte';

const FACES = ['italic 14px "Ysabeau Variable"', '14px "Ysabeau Variable"', '14px "Ysabeau SC Variable"'];

beforeAll(async () => {
  await Promise.all(FACES.map((face) => document.fonts.load(face)));
  for (const face of FACES) expect(document.fonts.check(face), face).toBe(true);
});

const props = {
  envelope: EXACT,
  varga: 'd1' as const,
  style: 'south' as const,
  selected: 'moon' as const,
  phone: false,
  still: true,
  onselect: () => {},
};

describe('the Jyotish chart', () => {
  it('moves the grahas between cells as the divisional chart changes', async () => {
    const { container, rerender } = await render(RasiChart, props);
    const moonSign = (): string | null | undefined =>
      container.querySelector('[data-graha="moon"]')?.getAttribute('data-sign');
    expect(moonSign()).toBe('taurus');
    await rerender({ varga: 'd9' });
    expect(moonSign()).toBe('virgo');
    await rerender({ varga: 'd10' });
    expect(moonSign()).toBe('libra');
  });

  it("lights the selected graha's cell and star", async () => {
    const { container } = await render(RasiChart, props);
    expect(container.querySelectorAll('.lit-cell')).toHaveLength(1);
    expect(container.querySelector('[data-graha="moon"] [data-lit="jy"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-lit]')).toHaveLength(1);
  });

  it('numbers the North Indian houses from the ascendant', async () => {
    const { container } = await render(RasiChart, { ...props, style: 'north' });
    expect(container.querySelector('.house.first')?.textContent).toBe('6');
  });

  it('says the North Indian chart needs an exact time, and draws the South Indian one instead', async () => {
    const { container } = await render(RasiChart, { ...props, envelope: WINDOW, style: 'north' });
    expect([...container.querySelectorAll('.note')].map((n) => n.textContent).join(' ')).toBe(
      'The North Indian chart starts from the ascendant, which needs an exact birth time.',
    );
    expect(container.querySelectorAll('.sign')).toHaveLength(12);
  });

  it('selects the north node from Rahu', async () => {
    const onselect = vi.fn();
    const { container } = await render(RasiChart, { ...props, onselect });
    container.querySelector('[data-graha="rahu"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('north-node');
  });

  it('traces the Moon’s nakshatra when the selected body is one Jyotish does not read', async () => {
    const { container } = await render(RasiChart, { ...props, selected: 'uranus' });
    expect(container.querySelector('.trace')).not.toBeNull();
    expect(container.querySelectorAll('.lit-cell')).toHaveLength(0);
  });
});

type Box = { left: number; top: number; right: number; bottom: number };
const INSET = 2;

function boxOf(node: SVGGraphicsElement): Box {
  const svg = node.ownerSVGElement;
  const screen = node.getScreenCTM();
  const root = svg?.getScreenCTM();
  if (!svg || !screen || !root) throw new Error('the chart is not laid out');
  const toUser = root.inverse().multiply(screen);
  const b = node.getBBox();
  const corners = [
    new DOMPoint(b.x, b.y).matrixTransform(toUser),
    new DOMPoint(b.x + b.width, b.y + b.height).matrixTransform(toUser),
  ];
  const [a, c] = corners;
  if (!a || !c) throw new Error('no corners');
  return { left: Math.min(a.x, c.x), top: Math.min(a.y, c.y), right: Math.max(a.x, c.x), bottom: Math.max(a.y, c.y) };
}

const apart = (a: Box, b: Box): boolean =>
  a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

function insidePolygon(box: Box, polygon: readonly (readonly [number, number])[]): boolean {
  const corners = [
    [box.left, box.top],
    [box.right, box.top],
    [box.right, box.bottom],
    [box.left, box.bottom],
  ] as const;
  return polygon.every(([x1, y1], i) => {
    const [x2, y2] = polygon[(i + 1) % polygon.length] ?? [x1, y1];
    const length = Math.hypot(x2 - x1, y2 - y1);
    return corners.every(([x, y]) => ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) / length >= INSET);
  });
}

function crowd(sign: (typeof SIGNS)[number], count: number): typeof EXACT {
  const opposite = SIGNS[(SIGNS.indexOf(sign) + 6) % 12];
  const ketu = EXACT.jyotish.grahas.filter((g) => g.graha !== 'ketu').slice(0, count);
  const grahas = EXACT.jyotish.grahas.map((g) => {
    const crowded = ketu.some((k) => k.graha === g.graha);
    return { ...g, sign: crowded ? sign : opposite, retrograde: true };
  });
  return { ...EXACT, jyotish: { ...EXACT.jyotish, grahas } } as typeof EXACT;
}

function groupBoxes(container: Element): { name: string | null; sign: string | null; box: Box }[] {
  return [...container.querySelectorAll<SVGGraphicsElement>('g.graha')].map((g) => ({
    name: g.getAttribute('data-graha'),
    sign: g.getAttribute('data-sign'),
    box: boxOf(g),
  }));
}

/** A text box includes the font's line slack above the capitals and below the descenders; rows may share it. */
const LINE_SLACK = 1.5;
const inked = (box: Box): Box => ({ ...box, top: box.top + LINE_SLACK, bottom: box.bottom - LINE_SLACK });

function expectNoOverlap(boxes: { name: string | null; box: Box }[]): void {
  for (const [i, a] of boxes.entries()) {
    for (const b of boxes.slice(i + 1)) expect(apart(inked(a.box), inked(b.box)), `${a.name} and ${b.name}`).toBe(true);
  }
}

describe('the grahas stay inside their cell or house', () => {
  const sizes = [false, true];

  for (const phone of sizes) {
    const where = phone ? 'on a phone' : 'on desktop';

    it(`keeps eight grahas inside each North Indian house and clear of the numbers ${where}`, async () => {
      for (let house = 0; house < 12; house += 1) {
        const sign = SIGNS[(5 + house) % 12];
        if (!sign) throw new Error('no sign');
        const { container, unmount } = await render(RasiChart, {
          ...props,
          envelope: crowd(sign, 8),
          style: 'north',
          phone,
        });
        const boxes = groupBoxes(container);
        const polygon = NORTH_HOUSES[house];
        if (!polygon) throw new Error('no polygon');
        for (const g of boxes.filter((b) => b.sign === sign))
          expect(insidePolygon(g.box, polygon), `${g.name} in house ${house + 1}: ${JSON.stringify(g.box)}`).toBe(true);
        expectNoOverlap(boxes);
        for (const number of container.querySelectorAll<SVGGraphicsElement>('.house, .asc')) {
          for (const g of boxes)
            expect(apart(g.box, boxOf(number)), `${g.name} and ${number.textContent} in house ${house + 1}`).toBe(true);
        }
        unmount();
      }
    });

    for (const [name, sign, count] of [
      ['a corner cell', 'pisces', 8],
      ['the lagna cell', 'virgo', 8],
      ['a cell of retrograde grahas', 'pisces', 4],
      ['the lagna cell with four retrograde grahas', 'virgo', 4],
      ['the lagna cell with five retrograde grahas', 'virgo', 5],
    ] as const) {
      it(`keeps ${count} grahas inside ${name} of the South Indian chart ${where}`, async () => {
        const { container } = await render(RasiChart, { ...props, envelope: crowd(sign, count), phone });
        const cell = southCell(sign);
        const inner = [...container.querySelectorAll<SVGGraphicsElement>('g.graha')].filter(
          (g) => g.getAttribute('data-sign') === sign,
        );
        expect(inner).toHaveLength(count);
        for (const g of inner) {
          const b = boxOf(g);
          expect(b.left, g.getAttribute('data-graha') ?? '').toBeGreaterThanOrEqual(cell.x + INSET);
          expect(b.right).toBeLessThanOrEqual(cell.x + 120 - INSET);
          expect(b.top).toBeGreaterThanOrEqual(cell.y + INSET);
          expect(b.bottom).toBeLessThanOrEqual(cell.y + 120 - INSET);
        }
        const boxes = groupBoxes(container);
        expectNoOverlap(boxes);
        for (const mark of container.querySelectorAll<SVGGraphicsElement>('.sign, .asc, .asc-line')) {
          for (const g of boxes)
            expect(apart(inked(g.box), inked(boxOf(mark))), `${g.name} and ${mark.textContent || 'line'}`).toBe(true);
        }
      });
    }

    for (const [name, envelope] of [
      ['the exact chart', EXACT],
      ['the time-unknown chart', WINDOW],
    ] as const) {
      for (const style of ['south', 'north'] as const) {
        it(`keeps ${name} drawn ${style} inside its cells ${where}`, async () => {
          const { container } = await render(RasiChart, { ...props, envelope, style, phone });
          const boxes = groupBoxes(container);
          expectNoOverlap(boxes);
          for (const g of boxes) {
            const sign = g.sign as (typeof SIGNS)[number];
            if (container.querySelector('.house')) {
              const lagna = EXACT.jyotish.lagna?.sign;
              const house = (SIGNS.indexOf(sign) - SIGNS.indexOf(lagna ?? 'aries') + 12) % 12;
              const polygon = NORTH_HOUSES[house];
              if (!polygon) throw new Error('no polygon');
              expect(insidePolygon(g.box, polygon), `${g.name} in ${sign}: ${JSON.stringify(g.box)}`).toBe(true);
            } else {
              const cell = southCell(sign);
              expect(g.box.left).toBeGreaterThanOrEqual(cell.x + INSET);
              expect(g.box.right).toBeLessThanOrEqual(cell.x + 120 - INSET);
              expect(g.box.top).toBeGreaterThanOrEqual(cell.y + INSET);
              expect(g.box.bottom).toBeLessThanOrEqual(cell.y + 120 - INSET);
              for (const mark of container.querySelectorAll<SVGGraphicsElement>('.sign, .asc, .asc-line')) {
                expect(
                  apart(inked(g.box), inked(boxOf(mark))),
                  `${g.name} and ${mark.textContent || 'line'} in ${sign}: ${JSON.stringify(g.box)} ${JSON.stringify(boxOf(mark))}`,
                ).toBe(true);
              }
            }
          }
        });
      }
    }
  }
});
