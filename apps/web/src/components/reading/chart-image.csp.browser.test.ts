import '@fontsource-variable/noto-serif-sc';
import '../../styles/global.css';
import { expect, it } from 'vitest';
import { contentSecurityPolicy } from '../../lib/security-headers';
import { frozenSvg, svgPng } from './chart-image';

const NS = 'http://www.w3.org/2000/svg';

/**
 * The site's rules for images, fonts, fetches and styles, as the live page sets them. The test's own style sheets are
 * in before it, as the site's are; a policy can't be lifted, so this file holds the one test.
 */
function underTheSitePolicy(): string[] {
  const rules = contentSecurityPolicy()
    .split('; ')
    .filter((rule) => /^(img|font|connect|style)-src /.test(rule));
  const meta = Object.assign(document.createElement('meta'), { httpEquiv: 'Content-Security-Policy' });
  meta.content = rules.join('; ');
  document.head.append(meta);
  const violations: string[] = [];
  document.addEventListener('securitypolicyviolation', (event) => violations.push(event.violatedDirective));
  return violations;
}

it("draws a figure as a PNG under the site's Content Security Policy, which it never trips", async () => {
  // #given a figure styled as the page styles its figures, by class and through the CSSOM, under the site's policy
  const sheet = document.head.appendChild(document.createElement('style'));
  sheet.textContent = '.han { font-family: var(--face-han); fill: #f1ead9; }';
  const svg = document.body.appendChild(document.createElementNS(NS, 'svg'));
  svg.setAttribute('viewBox', '0 0 120 60');
  const text = svg.appendChild(document.createElementNS(NS, 'text'));
  Object.assign(text, { textContent: '庚午' }).classList.add('han');
  text.setAttribute('y', '44');
  text.style.setProperty('font-size', '34px');
  const violations = underTheSitePolicy();
  // #when the figure is drawn
  const png = await svgPng(await frozenSvg(svg, '#03050b'), { width: 120, height: 60, scale: 2 });
  // #then it is a PNG twice its size, and the policy had nothing to block
  const bitmap = await createImageBitmap(png);
  expect([png.type, bitmap.width, bitmap.height, violations]).toEqual(['image/png', 240, 120, []]);
});
