import { afterEach, beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { holeArea, nodesMeeting, sameAreas, textHoles, wordArea, wordBox } from './text-holes.ts';

afterEach(() => {
  document.body.replaceChildren();
});

describe('textHoles', () => {
  it("pads the word's own measured box, measured from an origin", () => {
    const word = document.createElement('span');
    word.textContent = 'Tokyo';
    word.style.cssText = 'position:absolute;top:90px;left:40px;display:block;width:60px;height:20px';
    document.body.append(word);
    const range = document.createRange();
    range.selectNodeContents(word);
    const [text] = [...range.getClientRects()];
    expect(text).toBeDefined();
    expect(textHoles([word], { left: 10, top: 20 })).toEqual([
      {
        x: (text?.left ?? 0) - 10 - 10,
        y: (text?.top ?? 0) - 20 - 4,
        width: (text?.width ?? 0) + 20,
        height: (text?.height ?? 0) + 8,
      },
    ]);
  });

  it('gives a wrapped paragraph in a narrow block one hole per line, each narrower than the block', () => {
    const block = document.createElement('p');
    block.textContent = 'one two three four five six';
    block.style.cssText = 'position:absolute;top:0;left:0;margin:0;width:70px;font-size:16px;line-height:20px';
    document.body.append(block);
    const holes = textHoles([block]);
    expect(holes.length).toBeGreaterThan(1);
    for (const hole of holes) expect(hole.width - 20).toBeLessThanOrEqual(70);
  });

  it('gives an empty marked element no hole', () => {
    const empty = document.createElement('p');
    empty.dataset['skyText'] = '';
    empty.style.cssText = 'position:absolute;top:0;left:0;width:300px;margin:0';
    document.body.append(empty);
    expect(textHoles([empty])).toEqual([]);
  });

  it("gives a figure's word, drawn in SVG, a hole around its text", () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 200 100');
    svg.style.cssText = 'position:absolute;top:50px;left:30px;width:400px;height:200px';
    const word = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    word.setAttribute('x', '20');
    word.setAttribute('y', '40');
    word.setAttribute('font-size', '10');
    word.textContent = 'Saturn';
    svg.append(word);
    document.body.append(svg);
    const box = word.getBoundingClientRect();
    const [hole] = textHoles([word]);
    expect(hole).toBeDefined();
    expect(Math.abs((hole?.x ?? 0) + 10 - box.left)).toBeLessThan(2);
    expect(Math.abs((hole?.width ?? 0) - 20 - box.width)).toBeLessThan(2);
  });

  it('gives each line of a wrapped run of words its own hole', () => {
    const column = document.createElement('div');
    column.style.cssText = 'position:absolute;top:0;left:0;width:60px;font-size:16px;line-height:20px';
    const words = document.createElement('span');
    words.textContent = 'one two three four';
    column.append(words);
    document.body.append(column);
    expect(textHoles([words]).length).toBeGreaterThan(1);
  });
});

describe('nodesMeeting', () => {
  function placed(css: string): HTMLElement {
    const word = document.createElement('span');
    word.textContent = 'Tokyo';
    word.style.cssText = `position:absolute;display:block;width:60px;height:20px;${css}`;
    document.body.append(word);
    return word;
  }

  it('keeps the nodes whose boxes reach into the area, and only those', () => {
    const inside = placed('top:100px;left:100px');
    const across = placed('top:190px;left:290px');
    placed('top:400px;left:100px');
    placed('top:100px;left:500px');
    expect(nodesMeeting(document.querySelectorAll('span'), { left: 0, top: 0, right: 300, bottom: 200 })).toEqual([
      inside,
      across,
    ]);
  });

  it('keeps no node folded away in a closed details, though the browser can still lay it out', () => {
    const fold = document.createElement('details');
    fold.style.cssText = 'position:absolute;top:100px;left:100px';
    const summary = document.createElement('summary');
    summary.textContent = 'all 26 activations';
    const folded = document.createElement('span');
    folded.textContent = 'Design Venus';
    fold.append(summary, folded);
    document.body.append(fold);
    expect(nodesMeeting([summary, folded], { left: 0, top: 0, right: 1440, bottom: 900 })).toEqual([summary]);
  });

  it('keeps no node that is not drawn', () => {
    const hidden = placed('top:0;left:0');
    hidden.style.display = 'none';
    expect(nodesMeeting([hidden], { left: -10, top: -10, right: 300, bottom: 200 })).toEqual([]);
  });

  describe('in a browser without checkVisibility, as Safari before 17.4 is', () => {
    beforeEach(() => {
      const original = Element.prototype.checkVisibility;
      Reflect.deleteProperty(Element.prototype, 'checkVisibility');
      onTestFinished(() => {
        Element.prototype.checkVisibility = original;
      });
    });

    it('keeps a drawn node and leaves out one that is not drawn', () => {
      const shown = placed('top:100px;left:100px');
      const hidden = placed('top:100px;left:200px');
      hidden.style.display = 'none';
      expect(nodesMeeting([shown, hidden], { left: 0, top: 0, right: 300, bottom: 200 })).toEqual([shown]);
    });

    it('keeps a closed fold’s summary and leaves out the words folded away under it', () => {
      const fold = document.createElement('details');
      fold.style.cssText = 'position:absolute;top:100px;left:100px';
      const summary = document.createElement('summary');
      const label = document.createElement('span');
      label.textContent = 'all 26 activations';
      summary.append(label);
      const folded = document.createElement('span');
      folded.textContent = 'Design Venus';
      fold.append(summary, folded);
      document.body.append(fold);
      expect(nodesMeeting([label, folded], { left: 0, top: 0, right: 1440, bottom: 900 })).toEqual([label]);
    });

    it('keeps the words of a fold that is open', () => {
      const fold = document.createElement('details');
      fold.open = true;
      fold.style.cssText = 'position:absolute;top:100px;left:100px';
      const summary = document.createElement('summary');
      summary.textContent = 'all 26 activations';
      const shown = document.createElement('span');
      shown.textContent = 'Design Venus';
      fold.append(summary, shown);
      document.body.append(fold);
      expect(nodesMeeting([shown], { left: 0, top: 0, right: 1440, bottom: 900 })).toEqual([shown]);
    });
  });
});

describe('wordBox', () => {
  it("gives back the word's own measured box from its padded hole", () => {
    const word = document.createElement('span');
    word.textContent = 'Saturn';
    word.style.cssText = 'position:absolute;top:120px;left:60px;font-size:15px';
    document.body.append(word);
    const range = document.createRange();
    range.selectNodeContents(word);
    const text = range.getBoundingClientRect();
    const [hole] = textHoles([word]);
    if (!hole) throw new Error('the word has a hole');
    expect(wordBox(hole)).toEqual({ x: text.left, y: text.top, width: text.width, height: text.height });
  });
});

describe('wordArea and holeArea', () => {
  const hole = { x: 30, y: 86, width: 120, height: 32 };

  it("gives the word's own box as an area", () => {
    expect(wordArea(hole)).toEqual({ left: 40, top: 90, right: 140, bottom: 114 });
  });

  it('gives the padded hole as an area', () => {
    expect(holeArea(hole)).toEqual({ left: 30, top: 86, right: 150, bottom: 118 });
  });
});

describe('sameAreas', () => {
  const line = { left: 40, top: 90, right: 140, bottom: 114 };

  it('finds two measures of the same words the same', () => {
    expect(sameAreas([line], [{ ...line }])).toBe(true);
  });

  it('finds words that moved, or a line more, different', () => {
    expect([sameAreas([line], [{ ...line, top: 91 }]), sameAreas([line], [line, line])]).toEqual([false, false]);
  });
});
