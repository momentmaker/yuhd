export type Label = {
  key: string;
  text: string;
  /** The class it is drawn with. */
  kind: string;
  /** The point it names, and how far off it the words stand. */
  x: number;
  y: number;
  gap: number;
};
export type SizedLabel = Label & { width: number; height: number };
type Spot = { left: number; top: number };
type Mark = { x: number; y: number; r: number };
type Box = Spot & { right: number; bottom: number };

const EDGE = 2;
const APART = 4;

const overlap = (a: Box, b: Box): boolean =>
  a.left < b.right + APART && b.left < a.right + APART && a.top < b.bottom && b.top < a.bottom;

/**
 * Where each label goes: beside its point, or under or over it, never over another label or another's mark. Earlier
 * labels have the pick; one with no room is left out.
 */
export function placeLabels(
  labels: readonly SizedLabel[],
  size: { width: number; height: number },
  marks: readonly Mark[],
): Map<string, Spot> {
  const taken: Box[] = [];
  const placed = new Map<string, Spot>();
  for (const { key, x, y, gap, width, height } of labels) {
    const others = marks.filter((mark) => Math.abs(mark.x - x) >= 1 || Math.abs(mark.y - y) >= 1);
    const blocked: Box[] = [
      ...taken,
      ...others.map(({ x: mx, y: my, r }) => ({ left: mx - r, right: mx + r, top: my - r, bottom: my + r })),
    ];
    const spots: Spot[] = [
      { left: x + gap, top: y - height / 2 },
      { left: x - gap - width, top: y - height / 2 },
      { left: x - width / 2, top: y + gap },
      { left: x - width / 2, top: y - gap - height },
    ];
    const spot = spots.find(({ left, top }) => {
      const box = { left, top, right: left + width, bottom: top + height };
      const inside = left >= EDGE && box.right <= size.width - EDGE && top >= EDGE && box.bottom <= size.height;
      return inside && !blocked.some((other) => overlap(box, other));
    });
    if (!spot) continue;
    taken.push({ ...spot, right: spot.left + width, bottom: spot.top + height });
    placed.set(key, spot);
  }
  return placed;
}

type Drawn = { element: HTMLElement; face: string; width: number; height: number };

/** The names over the picture: one element for each, moved rather than made again as the globe turns. */
export class LabelLayer {
  private readonly root: HTMLElement;
  private readonly drawn = new Map<string, Drawn>();

  constructor(root: HTMLElement) {
    this.root = root;
  }

  show(
    labels: readonly Label[],
    size: { width: number; height: number },
    alpha: number,
    marks: readonly Mark[] = [],
  ): void {
    const sized = labels.map((label) => {
      const { width, height } = this.elementFor(label);
      return { ...label, width, height };
    });
    const placed = placeLabels(sized, size, marks);
    for (const [key, { element }] of this.drawn) {
      const spot = placed.get(key);
      element.style.opacity = spot ? String(alpha) : '0';
      if (spot) element.style.transform = `translate(${spot.left.toFixed(1)}px, ${spot.top.toFixed(1)}px)`;
    }
  }

  /** Forgets every name, so the next are measured again: the letters' size changes with the width of the page. */
  clear(): void {
    this.root.replaceChildren();
    this.drawn.clear();
  }

  private elementFor({ key, text, kind }: Label): Drawn {
    const face = `${kind}|${text}`;
    const was = this.drawn.get(key);
    if (was?.face === face) return was;
    const element = was?.element ?? document.createElement('span');
    element.className = kind;
    element.textContent = text;
    if (!was) {
      element.style.opacity = '0';
      this.root.append(element);
    }
    const now = { element, face, width: element.offsetWidth, height: element.offsetHeight };
    this.drawn.set(key, now);
    return now;
  }
}
