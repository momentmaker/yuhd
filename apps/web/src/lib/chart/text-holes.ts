export type Hole = { x: number; y: number; width: number; height: number };
export type Area = { left: number; top: number; right: number; bottom: number };

const PAD_X = 10;
const PAD_Y = 4;
/**
 * How far from a word's own box the lines that part around it come back, as the meridian does: its hole's padding and
 * the feather around it (DESIGN.md's Sky Parts, a 12px blur). Measured on the meridian across the birth line at
 * 1100x820, the line fades from 13px above the words and is whole again 13px below them. The lit spans keep this far
 * above and below a line of words they run level with.
 */
export const PART_CLEARANCE = 12;

/** The boxes the sky's lines and the threads part around (Sky Parts): each line of text in each node, padded, from `origin`. */
export function textHoles(
  nodes: Iterable<Element>,
  origin: { left: number; top: number } = { left: 0, top: 0 },
): Hole[] {
  return [...nodes].flatMap((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return [...range.getClientRects()]
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({
        x: r.left - origin.left - PAD_X,
        y: r.top - origin.top - PAD_Y,
        width: r.width + PAD_X * 2,
        height: r.height + PAD_Y * 2,
      }));
  });
}

/** The word's own box inside its padded hole: where a line must not show at all, however soft the feather around it. */
export function wordBox(hole: Hole): Hole {
  return { x: hole.x + PAD_X, y: hole.y + PAD_Y, width: hole.width - PAD_X * 2, height: hole.height - PAD_Y * 2 };
}

/** The word's own box, as an area. */
export function wordArea(hole: Hole): Area {
  const word = wordBox(hole);
  return { left: word.x, top: word.y, right: word.x + word.width, bottom: word.y + word.height };
}

/** A hole's padded box, as an area. */
export function holeArea(hole: Hole): Area {
  return { left: hole.x, top: hole.y, right: hole.x + hole.width, bottom: hole.y + hole.height };
}

/** Whether two lists hold the same areas in the same order, so a measure that found nothing new changes nothing. */
export function sameAreas(a: readonly Area[], b: readonly Area[]): boolean {
  return (
    a.length === b.length &&
    a.every((area, i) => {
      const other = b[i];
      return (
        other !== undefined &&
        area.left === other.left &&
        area.top === other.top &&
        area.right === other.right &&
        area.bottom === other.bottom
      );
    })
  );
}

/**
 * Whether a node is drawn, where the browser has no checkVisibility (Safari and iOS before 17.4): it has a box, and no
 * closed fold holds it outside its summary.
 */
function drawn(node: Element): boolean {
  if (node.getClientRects().length === 0) return false;
  for (let fold = node.parentElement?.closest('details'); fold; fold = fold.parentElement?.closest('details')) {
    if (!fold.open && !fold.querySelector(':scope > summary')?.contains(node)) return false;
  }
  return true;
}

/**
 * The nodes drawn across `area`, so words no line comes near are never measured. A node not drawn meets nothing: a
 * closed fold's words still have boxes the browser can lay out, so visibility is checked before anything is measured.
 */
export function nodesMeeting(nodes: Iterable<Element>, area: Area): Element[] {
  return [...nodes].filter((node) => {
    if (!(node.checkVisibility?.() ?? drawn(node))) return false;
    const box = node.getBoundingClientRect();
    return (
      box.width > 0 &&
      box.height > 0 &&
      box.right > area.left &&
      box.left < area.right &&
      box.bottom > area.top &&
      box.top < area.bottom
    );
  });
}
