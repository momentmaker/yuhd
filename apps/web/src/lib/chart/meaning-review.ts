import { familyNamed, ruleProblems } from './meaning-families.ts';

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A page listing families' meanings for the maintainer to read and comment on (3c spec §7). */
export function reviewPage(
  entries: { family: string; status: 'draft' | 'approved'; meanings: Record<string, string> }[],
): string {
  const sections = entries.map(({ family: name, status, meanings }) => {
    const family = familyNamed(name);
    if (!family) throw new Error(`no family named ${name}`);
    const missing = family.keys.filter((key) => !(key in meanings)).length;
    const items = family.keys
      .filter((key) => key in meanings)
      .map((key) => {
        const text = meanings[key] ?? '';
        const problems = ruleProblems(family.tradition, text);
        return `<li id="${escapeHtml(key)}"><h3>${escapeHtml(family.label(key))}</h3><p class="key">${escapeHtml(key)} · ${text.trim().split(/\s+/).length} words</p><p>${escapeHtml(text)}</p>${problems.length ? `<p class="problem">${problems.map(escapeHtml).join('; ')}</p>` : ''}</li>`;
      })
      .join('');
    return `<section><h2>${escapeHtml(name)} <span>${status}${missing ? `, ${missing} still to write` : ''}</span></h2><ol>${items}</ol></section>`;
  });
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>yuhd meanings: ${escapeHtml(entries.map((e) => e.family).join(', '))}</title><style>body{font:18px/1.55 Georgia,serif;max-width:42rem;margin:2rem auto;padding:0 1rem;background:#0b0b0d;color:#efe8d8}h2{font-weight:400;margin-top:3rem}h2 span{font-size:.7em;opacity:.6}ol{padding:0;list-style:none}li{border-top:1px solid #333;padding:1rem 0}h3{margin:0;font-weight:400;color:#f3c98b}.key{margin:.2rem 0;font:13px ui-monospace,monospace;opacity:.6}.problem{color:#ff9a8a}</style></head><body><h1>Meanings to read</h1>${sections.join('')}</body></html>`;
}
