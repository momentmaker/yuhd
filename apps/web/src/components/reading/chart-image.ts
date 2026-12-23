import { embeddedFonts, type TextRun } from './export-fonts';
import { wordsSettled } from './settle';

const NS = 'http://www.w3.org/2000/svg';
/** What draws an SVG's shapes and words, and where: the page's style sheet sets these, so the drawing must carry them. */
const DRAWN = [
  'display',
  'visibility',
  'opacity',
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-opacity',
  'stroke-width',
  'stroke-dasharray',
  'stroke-linecap',
  'stroke-linejoin',
  'paint-order',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'font-variant-numeric',
  'font-feature-settings',
  'font-kerning',
  'letter-spacing',
  'text-anchor',
  'dominant-baseline',
  'transform',
  'transform-box',
  'transform-origin',
] as const;

const firstFamily = (family: string): string => (family.split(',')[0] ?? '').trim().replace(/^["']|["']$/g, '');

/**
 * A chart figure's SVG as a drawing of its own (spec §3.3: "drawn from the same SVG components the chart page shows,
 * with their fonts embedded"): each element's page style written into it, the night ground laid under it and
 * `margin` units around it, so nothing at the figure's edge is cut at the image's, and the fonts its words are drawn
 * in carried as `@font-face` rules, only the subsets they need.
 */
export async function frozenSvg(svg: SVGSVGElement, background: string, margin = 0): Promise<string> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = [svg, ...svg.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  const runs: TextRun[] = [];
  from.forEach((element, i) => {
    const target = to[i];
    if (!target) return;
    const computed = getComputedStyle(element);
    // Through the CSSOM, which the site's policy allows: a style attribute set as text is inline style it blocks.
    if (target instanceof SVGElement) {
      for (const name of DRAWN) target.style.setProperty(name, computed.getPropertyValue(name));
    }
    if (element instanceof SVGTextElement && element.textContent?.trim()) {
      runs.push({ family: firstFamily(computed.getPropertyValue('font-family')), text: element.textContent });
    }
  });
  const [left = 0, top = 0, wide = svg.clientWidth, tall = svg.clientHeight] = (copy.getAttribute('viewBox') ?? '')
    .split(/[\s,]+/)
    .filter((part) => part !== '')
    .map(Number);
  const [x, y, width, height] = [left - margin, top - margin, wide + margin * 2, tall + margin * 2];
  copy.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
  copy.setAttribute('width', String(width));
  copy.setAttribute('height', String(height));
  const ground = document.createElementNS(NS, 'rect');
  for (const [name, value] of Object.entries({ x, y, width, height, fill: background })) {
    ground.setAttribute(name, String(value));
  }
  const fonts = document.createElementNS(NS, 'style');
  fonts.textContent = await embeddedFonts(runs);
  copy.prepend(fonts, ground);
  copy.setAttribute('xmlns', NS);
  return new XMLSerializer().serializeToString(copy);
}

/** A drawing's size in CSS pixels, and how many image pixels each becomes. */
export type ImageSize = { width: number; height: number; scale: number };

async function decoded(markup: string, size: ImageSize): Promise<HTMLImageElement> {
  const image = new Image(size.width, size.height);
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();
  return image;
}

function canvasOf(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('this browser gave no canvas to draw the chart on');
  return { canvas, context };
}

/** A drawing's words: its text elements, which never nest, empty ones written as one tag included. */
const WORDS = /<text\b[^>]*\/>|<text\b[\s\S]*?<\/text>/g;

/**
 * The same drawing with its words taken out: what WebKit draws while their font is still on its way. Taken out as
 * text, since WebKit counts each style attribute a DOMParser reads as a breach of the site's policy.
 */
const withoutWords = (markup: string): string => markup.replace(WORDS, '');

/** A drawing's pixels at its CSS size, as one string, to tell two drawings apart. */
function fingerprint(image: HTMLImageElement, size: ImageSize, context: CanvasRenderingContext2D): string {
  context.clearRect(0, 0, size.width, size.height);
  context.drawImage(image, 0, 0, size.width, size.height);
  const data = context.getImageData(0, 0, size.width, size.height).data;
  let hash = 2166136261;
  for (const value of data) hash = Math.imul(hash ^ value, 16777619);
  return (hash >>> 0).toString(36);
}

/**
 * A frozen SVG drawn onto a canvas and saved as a PNG. It loads from a `data:` address, the one kind of image address
 * the site's Content Security Policy takes besides its own. A drawing with no `foreignObject` leaves the canvas clean,
 * so WebKit lets it be read as Chromium does. Its words' fonts may land after it decodes, so it is drawn once they
 * have (see SETTLE).
 */
export async function svgPng(markup: string, size: ImageSize): Promise<Blob> {
  const image = await decoded(markup, size);
  if (withoutWords(markup) !== markup) {
    const { context: look } = canvasOf(size.width, size.height);
    const blank = fingerprint(await decoded(withoutWords(markup), size), size, look);
    await wordsSettled(() => fingerprint(image, size, look), blank);
  }
  const { canvas, context } = canvasOf(Math.round(size.width * size.scale), Math.round(size.height * size.scale));
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('the chart could not be saved as a PNG'))),
      'image/png',
    ),
  );
}
