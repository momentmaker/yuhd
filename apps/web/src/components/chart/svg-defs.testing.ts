const REFERENCE = /url\(["']?[^"')]*#([^"')]+)["']?\)/;
const REFERRING = ['fill', 'stroke', 'filter', 'mask', 'clip-path'] as const;

/**
 * What would go wrong with two figures on one page: an id the page uses twice, or a url(#id) a drawing uses, by
 * attribute or by stylesheet, that does not point into its own svg.
 */
export function svgDefsProblems(): string[] {
  const problems = new Set<string>();
  const ids = [...document.querySelectorAll('svg [id]')].map((element) => element.id);
  for (const id of ids.filter((id, i) => ids.indexOf(id) !== i)) problems.add(`#${id} is on the page twice`);
  for (const svg of document.querySelectorAll('svg')) {
    for (const element of svg.querySelectorAll('*')) {
      const style = getComputedStyle(element);
      for (const property of REFERRING) {
        for (const value of [element.getAttribute(property), style.getPropertyValue(property)]) {
          const id = REFERENCE.exec(value ?? '')?.[1];
          if (id && !svg.querySelector(`#${CSS.escape(id)}`)) problems.add(`#${id} is not in the svg that uses it`);
        }
      }
    }
  }
  return [...problems];
}
