import '../../styles/global.css';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SkyBody } from '../../lib/chart/links';
import { dragSky, selectBody } from './actions';

function attach(): { node: HTMLButtonElement; onselect: ReturnType<typeof vi.fn<(body: SkyBody) => void>> } {
  const node = document.createElement('button');
  node.textContent = 'Moon';
  document.body.append(node);
  const onselect = vi.fn<(body: SkyBody) => void>();
  selectBody(node, { body: 'moon', onselect });
  return { node, onselect };
}

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('selecting a body', () => {
  it('selects on a tap or a click', () => {
    const { node, onselect } = attach();
    node.click();
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('selects on keyboard focus', () => {
    const { node, onselect } = attach();
    node.focus();
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('selects when a mouse rests on it, not when one passes over', () => {
    vi.useFakeTimers();
    const { node, onselect } = attach();
    node.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    vi.advanceTimersByTime(100);
    node.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
    vi.advanceTimersByTime(200);
    expect(onselect).not.toHaveBeenCalled();
    node.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    vi.advanceTimersByTime(160);
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('leaves a finger to its tap', () => {
    vi.useFakeTimers();
    const { node, onselect } = attach();
    node.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'touch' }));
    vi.advanceTimersByTime(300);
    expect(onselect).not.toHaveBeenCalled();
  });
});

describe('dragging the sky', () => {
  function attachDrag(enabled: boolean): {
    press: (type: string, clientX: number, buttons: number) => void;
    onpan: ReturnType<typeof vi.fn<(dx: number) => void>>;
  } {
    const node = document.createElement('div');
    document.body.append(node);
    const onpan = vi.fn<(dx: number) => void>();
    dragSky(node, { enabled, onpan });
    const press = (type: string, clientX: number, buttons: number): void => {
      node.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX, buttons, bubbles: true }));
    };
    return { press, onpan };
  }

  it('reports each sideways move in pixels while the pointer is held down', () => {
    const { press, onpan } = attachDrag(true);
    press('pointerdown', 200, 1);
    press('pointermove', 150, 1);
    press('pointermove', 170, 1);
    expect(onpan.mock.calls).toEqual([[-50], [20]]);
  });

  it('stops when the button was let go outside the sky, so plain hovering does not pan', () => {
    const { press, onpan } = attachDrag(true);
    press('pointerdown', 200, 1);
    press('pointermove', 150, 1);
    press('pointermove', 120, 0);
    press('pointermove', 100, 0);
    expect(onpan.mock.calls).toEqual([[-50]]);
  });

  it('reports nothing where dragging is off', () => {
    const { press, onpan } = attachDrag(false);
    press('pointerdown', 200, 1);
    press('pointermove', 150, 1);
    expect(onpan).not.toHaveBeenCalled();
  });

  it.each(['pointerup', 'pointercancel'])('reports nothing after %s', (end) => {
    const { press, onpan } = attachDrag(true);
    press('pointerdown', 200, 1);
    press(end, 200, 0);
    press('pointermove', 150, 1);
    expect(onpan).not.toHaveBeenCalled();
  });
});
