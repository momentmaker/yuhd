// The /reading mockup (phase 3b, plan 1a Task 1). Behavior reference only: port its numbers, never its DOM building.
(() => {
  const D = window.READING;
  const q = new URLSearchParams(location.search);
  const STILL = q.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STATE = q.get('state') ?? 'reading';
  const ROUGH = q.get('time') === 'window';
  const SVG = 'http://www.w3.org/2000/svg';
  const GRAHAS = new Set(['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu']);
  const NAMES = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
  const LONS = { ...D.birthLons, ketu: (D.birthLons.rahu + 180) % 360 };
  const $ = (s, root = document) => root.querySelector(s);
  // A real reading by default; ?flag shows a real one with a mistake the check caught; paste-back shows the short sample.
  const WHICH = STATE === 'pasted' ? 'sample' : q.has('flag') && D.readings.sonnet ? 'sonnet' : D.readings.opus ? 'opus' : 'sample';
  const R = D.readings[WHICH];

  function h(tag, attrs = {}, kids = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') node.textContent = v;
      else if (k === 'on') for (const [e, f] of Object.entries(v)) node.addEventListener(e, f);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of [].concat(kids)) if (kid) node.append(kid);
    return node;
  }
  function s(tag, attrs = {}, kids = []) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) node.setAttribute(k, v);
    for (const kid of [].concat(kids)) if (kid) node.append(kid);
    return node;
  }
  const txt = (x, y, text, attrs = {}) => s('text', { x, y, ...attrs }, [document.createTextNode(text)]);

  // Each tradition's mark, taken from its own chart: a bodygraph center, the North Indian diamond, a BaZi pillar.
  // The sky's own facts keep a round point; a tag yuhd can't read has no tradition, so it is a plain ring.
  const MARKS = {
    hd: (a) => s('path', { d: 'M0 -4.5 L4.7 3.3 H-4.7Z', ...a }),
    jy: (a) => s('path', { d: 'M0 -4.5 L4.5 0 L0 4.5 L-4.5 0Z', ...a }),
    bz: (a) => s('rect', { x: -2, y: -4.6, width: 4, height: 9.2, rx: 1.4, ...a }),
    sky: (a) => s('circle', { r: 3, ...a }),
  };
  const RING = (a) => s('circle', { r: 3.6, ...a });
  /** Several tags can name one row of the chart's facts (the Moon's sign, house and dignity); a mark shows each row once. */
  const factKey = (id) => {
    const f = D.facts[id];
    return f ? `${f.system}:${f.label}:${f.value}` : id;
  };
  const tradOf = (id) => {
    const t = id.split(':')[0];
    return t in MARKS ? t : 'sky';
  };
  const mark = (trad, cls = 'mk') => s('svg', { class: cls, viewBox: '-7 -7 14 14', width: 14, height: 14, 'aria-hidden': 'true' }, [s('circle', { class: 'halo', r: 7 }), (MARKS[trad] ?? RING)({ class: 'shape' })]);

  // The reading, as the Markdown reader parsed it: a title, then one page per "##" section, then then-and-now.
  const title = R.blocks.find((b) => b.kind === 'heading' && b.level === 1);
  const titleText = title ? title.children.map((n) => n.text ?? '').join('') : 'Your reading';
  const KINDS = ['who', 'gifts', 'chapter', 'year', 'question'];
  const PAGES = [];
  for (const b of R.blocks) {
    if (b.kind === 'heading' && b.level === 2) PAGES.push({ title: b.children.map((n) => n.text ?? '').join(''), kind: KINDS[PAGES.length] ?? 'more', blocks: [] });
    else if (b.kind !== 'heading' && PAGES.length) PAGES.at(-1).blocks.push(b);
  }
  PAGES.push({ title: 'Then and now', kind: 'then', blocks: [] });

  const bodyOf = (id) => {
    const p = id.split(':');
    if (p[0] === 'jy' && p[1] === 'dasha') return p.at(-1);
    if (p[0] === 'jy' && p[1] === 'transit') return p[2];
    if (p[0] === 'jy' && GRAHAS.has(p[1])) return p[1];
    if (p[0] === 'hd' && (p[1] === 'personality' || p[1] === 'design')) return p[2] === 'north-node' ? 'rahu' : GRAHAS.has(p[2]) ? p[2] : null;
    return null;
  };
  const citesIn = (nodes, out = []) => {
    for (const n of nodes) {
      if (n.kind === 'citation') out.push(n);
      else if (n.children) citesIn(n.children, out);
    }
    return out;
  };
  const pageCites = (page) => page.blocks.flatMap((b) => citesIn(b.children ?? (b.items ?? []).flat()));
  const pageBodies = (page) => [...new Set(pageCites(page).filter((c) => c.status === 'found').map((c) => bodyOf(c.id)).filter(Boolean))];

  let current = Math.min(PAGES.length, Math.max(1, Number(q.get('page')) || 1)) - 1;
  const visited = new Set(Array.from({ length: current + 1 }, (_, i) => i));

  // The sky band: the Sun's path drawn one and a half times round, every body of the birth sky on it.
  const bandW = () => (720 * innerWidth) / 300;
  const bandX = (lon) => ((lon + 180) / 720) * bandW();
  const bandY = (lon) => 38 - 13 * Math.sin(((lon + 40) / 360) * Math.PI * 2);
  const band = $('.band-sky');
  function drawBand(lit) {
    band.setAttribute('width', bandW());
    band.setAttribute('viewBox', `0 0 ${bandW()} 64`);
    band.replaceChildren();
    const pts = [];
    for (let l = -180; l <= 540; l += 4) pts.push(`${bandX(l).toFixed(1)},${bandY(l).toFixed(1)}`);
    band.append(s('polyline', { points: pts.join(' '), fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': 0.32, 'stroke-width': 1 }));
    const mean = circularMean(lit.map((b) => LONS[b]));
    const placed = [];
    for (const [body, lon] of Object.entries(LONS).sort((a, b) => a[1] - b[1])) {
      for (const l of [lon - 360, lon, lon + 360]) {
        if (l < -180 || l > 540) continue;
        const near = mean === null || Math.abs(l - mean) <= 180;
        const on = lit.includes(body) && near;
        band.append(s('circle', { cx: bandX(l), cy: bandY(l), r: on ? 3.8 : 2.2, fill: on ? '#ffe2b4' : '#f1ead9', 'fill-opacity': on ? 1 : 0.55 }));
        if (on) {
          band.append(s('circle', { cx: bandX(l), cy: bandY(l), r: 9, fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': 0.5 }));
          const crowded = placed.some((x) => Math.abs(x - bandX(l)) < 70);
          placed.push(bandX(l));
          band.append(txt(bandX(l) + (crowded ? -14 : 14), bandY(l) + (crowded ? 20 : 5), NAMES[body], { 'text-anchor': crowded ? 'end' : 'start', fill: '#ffe2b4', 'font-family': 'Ysabeau', 'font-style': 'italic', 'font-size': 15 }));
        }
      }
    }
    const center = mean ?? 270;
    const shift = innerWidth / 2 - bandX(center);
    band.style.transform = `translateX(${shift.toFixed(1)}px)`;
    band.dataset.shift = shift;
    band.dataset.mean = center;
  }
  function circularMean(lons) {
    if (!lons.length) return null;
    const x = lons.reduce((a, l) => a + Math.cos((l * Math.PI) / 180), 0);
    const y = lons.reduce((a, l) => a + Math.sin((l * Math.PI) / 180), 0);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }
  /** Where a body sits on the band, in page coordinates, at the copy nearest the band's center. */
  function bandPoint(body) {
    const mean = Number(band.dataset.mean);
    const l = [LONS[body] - 360, LONS[body], LONS[body] + 360].reduce((a, b) => (Math.abs(b - mean) < Math.abs(a - mean) ? b : a));
    return { x: bandX(l) + Number(band.dataset.shift), y: bandY(l) + scrollY };
  }

  /**
   * A run of tags is one claim's evidence: found tags of one tradition side by side share one mark.
   * A tag that is not in the chart, or that yuhd can't read, keeps a mark of its own.
   */
  function gather(nodes) {
    const out = [];
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.kind !== 'citation') {
        out.push(n);
        continue;
      }
      const run = [n];
      while (nodes[i + 1]?.kind === 'citation' || (nodes[i + 1]?.kind === 'text' && !nodes[i + 1].text.trim() && nodes[i + 2]?.kind === 'citation')) {
        i += 1;
        if (nodes[i].kind === 'citation') run.push(nodes[i]);
      }
      let last = null;
      for (const c of run) {
        if (last && c.status === 'found' && last.status === 'found' && tradOf(c.id) === last.trad) {
          if (!last.ids.some((id) => factKey(id) === factKey(c.id))) last.ids.push(c.id);
          continue;
        }
        if (last) out.push({ kind: 'text', text: ' ' });
        last = { kind: 'mark', trad: c.status === 'malformed' ? null : tradOf(c.id), status: c.status, ids: [c.id], raw: c.raw };
        out.push(last);
      }
    }
    return out;
  }
  // A point of light: a button named for its facts; its note opens under its sentence.
  function point(m) {
    const facts = m.ids.map((id) => D.facts[id]);
    const name =
      m.status === 'found'
        ? `${facts[0].system}. ${facts.map((f) => `${f.label}: ${f.value}`).join('; ')}. What ${facts.length > 1 ? 'these rest' : 'this rests'} on.`
        : m.status === 'not-in-chart'
          ? `A tag that is not in your chart: ${m.raw}`
          : `A tag yuhd can't read: ${m.raw}`;
    return h('button', { type: 'button', class: `pt ${m.status}`, 'aria-label': name, 'aria-expanded': 'false', 'data-ids': m.ids.join(' '), 'data-trad': m.trad ?? '', 'data-raw': m.raw, 'data-status': m.status, on: { click: (e) => toggleNote(e.currentTarget) } }, [mark(m.trad)]);
  }
  function inline(nodes, into) {
    for (const n of gather(nodes)) {
      if (n.kind === 'text') into.append(document.createTextNode(n.text));
      else if (n.kind === 'strong' || n.kind === 'em') inline(n.children, into.appendChild(h(n.kind === 'strong' ? 'strong' : 'em')));
      else if (n.kind === 'mark') {
        into.append(point(n));
        if (n.status === 'not-in-chart') into.append(h('span', { class: 'flag', text: 'not in your chart' }));
        if (n.status === 'malformed') into.append(h('span', { class: 'flag', text: 'not a citation yuhd can read' }));
      }
    }
  }
  function prose(blocks) {
    const box = h('div', { class: 'prose' });
    for (const b of blocks) {
      if (b.kind === 'paragraph') inline(b.children, box.appendChild(h('p')));
      else if (b.kind === 'quote') inline(b.children, box.appendChild(h('blockquote')));
      else if (b.kind === 'list') {
        const list = box.appendChild(h(b.ordered ? 'ol' : 'ul'));
        for (const item of b.items) inline(item, list.appendChild(h('li')));
      }
    }
    return box;
  }
  let openPoint = null;
  function toggleNote(point) {
    const wasOpen = point === openPoint;
    if (openPoint) {
      openPoint.setAttribute('aria-expanded', 'false');
      openPoint.closest('p, li, blockquote')?.nextElementSibling?.classList.contains('fact-note') && openPoint.closest('p, li, blockquote').nextElementSibling.remove();
      openPoint = null;
    }
    drawThreads();
    if (wasOpen) return;
    const { raw, status, trad } = point.dataset;
    const ids = point.dataset.ids.split(' ');
    const facts = status === 'found' ? ids.map((id) => D.facts[id]) : [];
    const body = ids.map(bodyOf).find(Boolean);
    // Facts of one kind share their "what this is" line, said once after the last of them.
    const note =
      status === 'found'
        ? h('div', { class: 'fact-note', role: 'note' }, [
            h('span', { class: 'meta-caps sys' }, [mark(trad), facts[0].system]),
            ...facts.flatMap((f, i) => [h('b', { text: `${f.label}: ${f.value}` }), f.detail ? h('p', { class: 'detail', text: f.detail }) : null, f.what !== facts[i + 1]?.what ? h('p', { text: f.what }) : null]),
            h('a', { class: 'quiet', href: `../3a-chart/chart.html${body ? `?body=${body === 'rahu' ? 'north-node' : body}` : ''}`, text: 'See it on the chart' }),
          ])
        : h('div', { class: 'fact-note missing', role: 'note' }, [
            h('span', { class: 'meta-caps sys' }, [mark(trad || null), status === 'malformed' ? 'not a citation' : 'not in your chart']),
            h('b', { text: `⟦${raw}⟧` }),
            h('p', { text: status === 'malformed' ? "Not a citation yuhd can read. The claim before it can't be checked." : 'Not in your chart. The claim before it may be wrong.' }),
          ]);
    point.closest('p, li, blockquote').after(note);
    point.setAttribute('aria-expanded', 'true');
    openPoint = point;
    drawThreads();
  }

  // The threads: from an open point, out to the gap beside the page, up to each of its bodies on the band.
  const threads = $('.threads');
  function drawThreads() {
    threads.replaceChildren();
    threads.setAttribute('height', document.documentElement.scrollHeight);
    if (!openPoint || STATE !== 'reading' || openPoint.dataset.status !== 'found') return;
    const bodies = [...new Set(openPoint.dataset.ids.split(' ').map(bodyOf).filter(Boolean))];
    if (!bodies.length) return;
    const r = openPoint.getBoundingClientRect();
    const page = $('.page').getBoundingClientRect();
    const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 + scrollY };
    const gap = page.right + 14;
    const line = parseFloat(getComputedStyle(openPoint.closest('p, li, blockquote')).lineHeight) || 32;
    const below = from.y + line * 0.52;
    for (const body of bodies) {
      const to = bandPoint(body);
      const d = `M${from.x} ${from.y + 6} V ${below} H ${gap - 24} C ${gap} ${below}, ${gap} ${below - 10}, ${gap} ${below - 34} V ${to.y + 90} C ${gap} ${to.y + 30}, ${to.x} ${to.y + 40}, ${to.x} ${to.y + 9}`;
      threads.append(s('path', { d, fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': 0.62, 'stroke-width': 1 }));
    }
    threads.append(s('circle', { cx: from.x, cy: from.y, r: 9, fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': 0.25 }));
  }
  addEventListener('scroll', () => requestAnimationFrame(drawThreads), { passive: true });

  // The braid: three strands in the gutter, knotting at each paragraph that draws on more than one tradition.
  function drawBraid() {
    const gutter = $('.gutter');
    const leaf = $('.leaf');
    const phone = matchMedia('(max-width: 859px)').matches;
    if (STATE !== 'reading') {
      gutter.replaceChildren();
      return;
    }
    gutter.style.top = phone ? `${$('.page').offsetTop}px` : '';
    const H = leaf.offsetHeight;
    gutter.replaceChildren();
    gutter.setAttribute('viewBox', `0 0 ${phone ? 22 : 64} ${H}`);
    gutter.setAttribute('height', H);
    gutter.style.height = `${H}px`;
    const X = phone ? { hd: 4, jy: 11, bz: 18 } : { hd: 14, jy: 32, bz: 50 };
    const mid = phone ? 11 : 32;
    const top = leaf.getBoundingClientRect().top;
    const knots = [...leaf.querySelectorAll('.prose p, .prose li')]
      .map((p) => {
        const trads = new Set([...p.querySelectorAll('.pt.found')].map((b) => b.dataset.trad).filter((t) => X[t] !== undefined));
        const r = p.getBoundingClientRect();
        return { y: r.top - top + r.height / 2, trads: [...trads] };
      })
      .filter((k) => k.trads.length > 1);
    for (const [trad, x] of Object.entries(X)) {
      const pts = [[0, x]];
      for (const k of knots) if (k.trads.includes(trad)) pts.push([k.y - 46, x], [k.y, mid], [k.y + 46, x]);
      pts.push([H, x]);
      let d = `M${pts[0][1]} ${pts[0][0]}`;
      for (let i = 1; i < pts.length; i++) {
        const [y0, x0] = pts[i - 1];
        const [y1, x1] = pts[i];
        const c = (y1 - y0) / 2;
        d += ` C ${x0} ${y0 + c}, ${x1} ${y1 - c}, ${x1} ${y1}`;
      }
      gutter.append(s('path', { d, fill: 'none', stroke: '#f1ead9', 'stroke-opacity': 0.26, 'stroke-width': 1 }));
    }
    for (const k of knots) {
      gutter.append(s('circle', { cx: mid, cy: k.y, r: 2 + k.trads.length * 0.8, fill: '#ffe2b4' }));
      gutter.append(s('circle', { cx: mid, cy: k.y, r: 8 + k.trads.length, fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': 0.22 }));
    }
    if (!phone && H > 40) {
      for (const [trad, x] of Object.entries(X)) gutter.append(s('g', { transform: `translate(${x} -14)` }, [MARKS[trad]({ fill: '#ffe2b4', 'fill-opacity': 0.6 })]));
    }
  }

  // The constellation: the bodies the reading leans on, where they stood at birth, joined in the order it first cites them.
  function drawConstellation(svg, upTo, ink = false) {
    svg.replaceChildren();
    const firsts = [];
    const counts = {};
    PAGES.slice(0, upTo + 1).forEach((page) => {
      for (const c of pageCites(page)) {
        const b = c.status === 'found' && bodyOf(c.id);
        if (!b) continue;
        counts[b] = (counts[b] ?? 0) + 1;
        if (!firsts.includes(b)) firsts.push(b);
      }
    });
    const all = upTo < 0 ? [] : [...new Set(PAGES.flatMap(pageBodies))];
    const here = new Set(ink || upTo < 0 ? [] : pageBodies(PAGES[upTo]));
    const at = (b) => {
      const t = ((LONS[b] - 90) * Math.PI) / 180;
      return [110 + 92 * Math.cos(t), 90 - 72 * Math.sin(t)];
    };
    const line = ink ? '#8a6a3a' : '#ffe2b4';
    svg.append(s('ellipse', { cx: 110, cy: 90, rx: 92, ry: 72, fill: 'none', stroke: ink ? '#d8d4cb' : '#f1ead9', 'stroke-opacity': ink ? 1 : 0.08 }));
    for (let i = 1; i < firsts.length; i++) {
      const [x0, y0] = at(firsts[i - 1]);
      const [x1, y1] = at(firsts[i]);
      svg.append(s('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: line, 'stroke-opacity': ink ? 0.9 : 0.42, 'stroke-width': ink ? 0.8 : 1 }));
    }
    const taken = [];
    for (const b of all) {
      const [x, y] = at(b);
      const seen = firsts.includes(b);
      if (!seen && ink) continue;
      const r = seen ? 1.8 + Math.min(4, counts[b] * 0.6) : 1.2;
      svg.append(s('circle', { cx: x, cy: y, r, fill: ink ? '#1b1b1f' : seen ? '#ffe2b4' : '#f1ead9', 'fill-opacity': seen ? 1 : 0.18 }));
      if (here.has(b)) svg.append(s('circle', { cx: x, cy: y, r: r + 6, fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': 0.35 }));
      if (seen) {
        let ly = y + 14;
        while (taken.some(([tx, ty]) => Math.abs(tx - x) < 40 && Math.abs(ty - ly) < 13)) ly += 13;
        taken.push([x, ly]);
        svg.append(txt(x + (x > 110 ? 8 : -8), ly, NAMES[b], { 'text-anchor': x > 110 ? 'start' : 'end', fill: ink ? '#4a4740' : 'rgb(241 234 217 / 0.6)', 'font-family': 'Ysabeau', 'font-style': 'italic', 'font-size': 12 }));
      }
    }
    svg.setAttribute('aria-label', `This reading's constellation: ${firsts.map((b) => NAMES[b]).join(', ')}`);
    return { seen: firsts.length, all: all.length };
  }

  // Frontispieces: one figure from the chart opens each page.
  const ARC = '#ffe2b4';
  const LINE = { fill: 'none', stroke: '#f1ead9', 'stroke-opacity': 0.3 };
  const LIT = { fill: ARC, 'fill-opacity': 0.12, stroke: ARC, 'stroke-opacity': 0.75 };
  const label = (x, y, t, anchor = 'middle') => txt(x, y, t, { 'text-anchor': anchor, fill: 'rgb(241 234 217 / 0.55)', 'font-family': 'Ysabeau SC', 'font-size': 11, 'letter-spacing': 1.3 });
  const name = (x, y, t, lit = false, anchor = 'middle', size = 13) => txt(x, y, t, { 'text-anchor': anchor, fill: lit ? ARC : 'rgb(241 234 217 / 0.78)', 'font-family': 'Ysabeau', 'font-style': 'italic', 'font-size': size });
  const han = (x, y, t, lit = false) => txt(x, y, t, { 'text-anchor': 'middle', fill: lit ? ARC : '#f1ead9', 'font-family': 'Noto Serif SC', 'font-size': 20 });
  const CENTERS = { head: [60, 8, 'tri'], ajna: [60, 32, 'inv'], throat: [60, 58, 'sq'], g: [60, 86, 'dia'], heart: [84, 92, 'tri-s'], spleen: [30, 112, 'tri-r'], sacral: [60, 116, 'sq'], 'solar-plexus': [90, 112, 'tri-l'], root: [60, 140, 'sq'] };
  function center(kind, cx, cy, sc, attrs) {
    const k = sc;
    if (kind === 'tri') return s('path', { d: `M${cx} ${cy - 7 * k} L${cx + 9 * k} ${cy + 7 * k} H${cx - 9 * k}Z`, ...attrs });
    if (kind === 'inv') return s('path', { d: `M${cx - 9 * k} ${cy - 7 * k} H${cx + 9 * k} L${cx} ${cy + 7 * k}Z`, ...attrs });
    if (kind === 'dia') return s('path', { d: `M${cx} ${cy - 10 * k} L${cx + 10 * k} ${cy} L${cx} ${cy + 10 * k} L${cx - 10 * k} ${cy}Z`, ...attrs });
    if (kind === 'tri-s') return s('path', { d: `M${cx} ${cy - 5 * k} L${cx + 6 * k} ${cy + 5 * k} H${cx - 6 * k}Z`, ...attrs });
    if (kind === 'tri-r') return s('path', { d: `M${cx - 8 * k} ${cy - 8 * k} L${cx + 8 * k} ${cy} L${cx - 8 * k} ${cy + 8 * k}Z`, ...attrs });
    if (kind === 'tri-l') return s('path', { d: `M${cx + 8 * k} ${cy - 8 * k} L${cx - 8 * k} ${cy} L${cx + 8 * k} ${cy + 8 * k}Z`, ...attrs });
    return s('rect', { x: cx - 8 * k, y: cy - 8 * k, width: 16 * k, height: 16 * k, ...attrs });
  }
  function bodygraph(ox, oy, sc, channels = []) {
    const g = s('g', { transform: `translate(${ox} ${oy}) scale(${sc})` });
    const pos = (c) => [CENTERS[c][0], CENTERS[c][1]];
    for (const [a, b] of channels) {
      const [x0, y0] = pos(a);
      const [x1, y1] = pos(b);
      g.append(s('line', { x1: x0, y1: y0, x2: x1, y2: y1, stroke: ARC, 'stroke-opacity': 0.85, 'stroke-width': 1.6 / sc }));
    }
    for (const [c, [x, y, kind]] of Object.entries(CENTERS)) {
      const defined = Boolean(D.facts[`hd:center:${c}:defined`]);
      g.append(center(kind, x, y, 1, { ...(defined ? LIT : LINE), 'fill-opacity': defined ? 0.14 : 0, 'stroke-width': 1 / sc }));
    }
    return g;
  }
  function rasi(ox, oy, size) {
    const c = size / 4;
    const g = s('g', { transform: `translate(${ox} ${oy})` });
    g.append(s('rect', { x: 0, y: 0, width: size, height: size, ...LINE }));
    g.append(s('path', { d: `M${c} 0V${size}M${3 * c} 0V${size}M0 ${c}H${size}M0 ${3 * c}H${size}M${2 * c} 0V${c}M${2 * c} ${3 * c}V${size}M0 ${2 * c}H${c}M${3 * c} ${2 * c}H${size}`, ...LINE }));
    g.append(s('rect', { x: 2 * c, y: 0, width: c, height: c, ...LIT }));
    g.append(name(2.5 * c, c * 0.55, 'Mo Ma', true, 'middle', 11));
    return g;
  }
  function pillars(ox, oy) {
    const g = s('g', { transform: `translate(${ox} ${oy})` });
    [['丙', '子'], ['庚', '午'], ['戊', '子'], ['庚', '午']].forEach(([a, b], i) => {
      const lit = i === 1;
      g.append(s('rect', { x: i * 40, y: 0, width: 34, height: 64, rx: 4, ...(lit ? LIT : LINE), 'fill-opacity': lit ? 0.1 : 0 }));
      g.append(han(i * 40 + 17, 26, a, lit));
      g.append(han(i * 40 + 17, 54, b));
    });
    return g;
  }
  const STEM_HAN = { jia: '甲', yi: '乙', bing: '丙', ding: '丁', wu: '戊', ji: '己', geng: '庚', xin: '辛', ren: '壬', gui: '癸' };
  const BRANCH_HAN = { zi: '子', chou: '丑', yin: '寅', mao: '卯', chen: '辰', si: '巳', wu: '午', wei: '未', shen: '申', you: '酉', xu: '戌', hai: '亥' };
  const YEAR = (iso) => { const d = new Date(iso); return d.getUTCFullYear() + d.getUTCMonth() / 12 + d.getUTCDate() / 365; };
  /** Drawn at the page's own width, so a phone keeps its labels at their size and only the figures shrink. */
  function frontis(page) {
    const W = Math.max(300, Math.min(660, Math.round(leaf.clientWidth) || 660));
    const k = W / 660;
    const narrow = W < 500;
    const svg = s('svg', { class: 'frontis', width: W, height: 168, viewBox: `0 0 ${W} 168`, 'aria-hidden': 'true' });
    if (page.kind === 'who') {
      const g = (node, x) => s('g', { transform: `translate(${x} ${narrow ? 18 : 0}) scale(${narrow ? 0.72 : 1})` }, [node]);
      const [hx, jx, bx] = narrow ? [W * 0.01, W * 0.3, W * 0.62] : [W * 0.06, W * 0.42, W * 0.72];
      const keyed = (x, t, trad) => {
        const n = label(x, 166, t);
        n.setAttribute('data-trad', trad);
        return n;
      };
      svg.append(g(bodygraph(0, 8, 1), hx), keyed(hx + (narrow ? 43 : 60), 'human design', 'hd'));
      svg.append(g(rasi(0, 16, 120), jx), keyed(jx + (narrow ? 43 : 60), narrow ? 'jyotish' : 'jyotish · moon exalted', 'jy'));
      svg.append(g(pillars(0, 40), bx), keyed(bx + (narrow ? 56 : 76), narrow ? 'bazi' : 'bazi · day master', 'bz'));
    } else if (page.kind === 'gifts') {
      svg.append(bodygraph(narrow ? 20 : 240 * k, 6, 1.08, [['g', 'throat'], ['ajna', 'throat'], ['heart', 'throat']]));
      ['1–8', '11–56', '21–45'].forEach((c, i) => svg.append(name(narrow ? 170 : 410 * k, 52 + i * 26, `channel ${c}`, true, 'start', 14)));
      svg.append(label(narrow ? 0 : W / 2, 166, narrow ? 'three channels' : 'three channels, three ways of going first', narrow ? 'start' : 'middle'));
    } else if (page.kind === 'chapter') {
      const x = (y) => 24 + ((y - 1988) / 60) * (W - 48);
      svg.append(s('line', { x1: x(1988), y1: 58, x2: x(2048), y2: 58, ...LINE }));
      svg.append(s('line', { x1: x(1998), y1: 116, x2: x(2048), y2: 116, ...LINE }));
      for (const m of D.mahas.slice(0, 5)) {
        const a = Math.max(1988, YEAR(m.from));
        const b = Math.min(2048, YEAR(m.to));
        if (b <= 1988 || a >= 2048) continue;
        const now = a <= 2026.96 && b > 2026.96;
        svg.append(s('line', { x1: x(a), y1: 54, x2: x(a), y2: 62, stroke: '#f1ead9', 'stroke-opacity': 0.5 }));
        if (now) svg.append(s('line', { x1: x(a), y1: 58, x2: x(b), y2: 58, stroke: ARC, 'stroke-opacity': 0.85, 'stroke-width': 1.6 }));
        svg.append(name((x(a) + x(b)) / 2, 46, NAMES[m.lord], now));
      }
      for (const p of D.luck.slice(0, 5)) {
        const a = YEAR(p.from);
        if (a > 2048) continue;
        const now = a <= 2026.96 && a + 10 > 2026.96;
        svg.append(s('line', { x1: x(a), y1: 112, x2: x(a), y2: 120, stroke: '#f1ead9', 'stroke-opacity': 0.5 }));
        if (now) svg.append(s('line', { x1: x(a), y1: 116, x2: x(a + 10), y2: 116, stroke: ARC, 'stroke-opacity': 0.85, 'stroke-width': 1.6 }));
        const [stem, branch] = p.name.split('-');
        svg.append(txt(x(a) + 6, 142, `${STEM_HAN[stem]}${BRANCH_HAN[branch]}`, { fill: now ? ARC : 'rgb(241 234 217 / 0.62)', 'font-family': 'Noto Serif SC', 'font-size': 15 }));
      }
      const n = x(2026.96);
      svg.append(s('line', { x1: n, y1: 20, x2: n, y2: 126, stroke: ARC, 'stroke-opacity': 0.5, 'stroke-dasharray': '2 4' }));
      svg.append(s('circle', { cx: n, cy: 58, r: 3.4, fill: ARC }), s('circle', { cx: n, cy: 116, r: 3.4, fill: ARC }));
      svg.append(name(n, 14, 'you are here', true), label(24, 166, 'maha dashas, then luck pillars', 'start'));
    } else if (page.kind === 'year') {
      const t0 = Date.UTC(2026, 11, 18);
      const t1 = Date.UTC(2027, 11, 18);
      const px = (iso) => 24 + ((Date.parse(iso) - t0) / (t1 - t0)) * (W - 48);
      const py = (xv) => 120 - 70 * Math.sin(((xv - 24) / (W - 48)) * Math.PI);
      const pts = [];
      for (let xv = 24; xv <= W - 24; xv += 6) pts.push(`${xv},${py(xv).toFixed(1)}`);
      svg.append(s('polyline', { points: pts.join(' '), fill: 'none', stroke: ARC, 'stroke-opacity': 0.42 }));
      const events = [
        ['2027-01-24', 'Jupiter into Cancer', true],
        ['2027-02-04', '丁未', false],
        ['2027-03-14', 'Rahu begins', true],
        ['2027-06-02', 'Saturn into Aries', true],
        ['2027-06-25', 'Jupiter into Leo', false],
        ['2027-10-20', 'Saturn into Pisces', false],
        ['2027-11-26', 'Jupiter into Virgo', false],
      ];
      events.forEach(([iso, t, cited], i) => {
        const xv = px(iso);
        const yv = py(xv);
        svg.append(s('circle', { cx: xv, cy: yv, r: cited ? 3.4 : 2.2, fill: cited ? ARC : '#f1ead9', 'fill-opacity': cited ? 1 : 0.55 }));
        if (narrow && !cited) return;
        const up = narrow ? i % 2 === 1 : i % 2 === 0;
        svg.append(name(xv, up ? yv - 14 : yv + 24, t, cited, 'middle', 12));
      });
      (narrow ? ['dec', 'apr', 'aug', 'dec'] : ['dec', 'feb', 'apr', 'jun', 'aug', 'oct', 'dec']).forEach((m, i, all) => svg.append(label(24 + (i * (W - 48)) / (all.length - 1), 160, m)));
    } else if (page.kind === 'question') {
      const fo = s('foreignObject', { x: 0, y: 10, width: W, height: 150 });
      fo.append(h('p', { class: 'asked', text: 'Why do I keep starting over?' }));
      svg.append(fo);
      svg.append(label(0, 166, 'you asked, in your own words', 'start'));
    } else if (page.kind === 'then') {
      const ring = (cx, lons, when, lit) => {
        const g = s('g');
        g.append(s('circle', { cx, cy: 76, r: 62, ...LINE }));
        for (const [b, l] of Object.entries(lons)) {
          if (!NAMES[b]) continue;
          const t = ((l - 90) * Math.PI) / 180;
          const on = lit.includes(b);
          const x = cx + 62 * Math.cos(t);
          const y = 76 - 62 * Math.sin(t);
          g.append(s('circle', { cx: x, cy: y, r: on ? 3.6 : 2, fill: on ? ARC : '#f1ead9', 'fill-opacity': on ? 1 : 0.5 }));
          if (on) g.append(name(x + (x > cx ? 9 : -9), y + 4, NAMES[b], true, x > cx ? 'start' : 'end', 12));
        }
        g.append(label(cx, 166, when));
        return g;
      };
      svg.append(ring(W * 0.27, D.birthLons, narrow ? 'at your birth' : 'the sky at your birth', ['jupiter', 'saturn']));
      svg.append(ring(W * 0.73, D.readingLons, narrow ? 'the day it was written' : 'the sky the day it was written', ['jupiter', 'saturn']));
    }
    return svg;
  }

  // Pages.
  const leaf = $('.leaf');
  const EARLIER = [
    ['December 18, 2026', 'gentle · this reading'],
    ['November 2, 2026', 'straight talk · the masks, how you decide'],
    ['August 14, 2026', 'poetic · purpose'],
  ];
  function contents(newCurrent) {
    const list = $('.sections');
    list.replaceChildren(
      ...PAGES.map((p, i) =>
        h('li', {}, [h('button', { type: 'button', class: visited.has(i) ? 'read' : null, 'aria-current': !newCurrent && i === current ? 'page' : null, text: p.title, on: { click: () => turnTo(i) } })]),
      ),
    );
    $('.earlier').replaceChildren(...EARLIER.map(([d, w]) => h('li', {}, [d, h('span', { text: w })])));
    $('.new').setAttribute('aria-current', newCurrent ? 'page' : 'false');
  }
  /** Page one's figure labels each carry their tradition's mark: the reading's key. Placed once the labels' font has loaded. */
  function keyFrontis() {
    document.fonts.ready.then(() => {
      for (const t of leaf.querySelectorAll('.frontis text[data-trad]:not([data-keyed])')) {
        const b = t.getBBox();
        t.setAttribute('data-keyed', '');
        t.before(s('g', { transform: `translate(${(b.x - 9).toFixed(1)} ${(b.y + b.height / 2 - 0.5).toFixed(1)})` }, [MARKS[t.dataset.trad]({ fill: ARC, 'fill-opacity': 0.75 })]));
      }
    });
  }
  function renderPage() {
    const page = PAGES[current];
    leaf.replaceChildren();
    leaf.append(frontis(page));
    keyFrontis();
    if (current === 0) {
      leaf.append(h('h1', { text: titleText }));
      leaf.append(h('p', { class: 'sub', text: `A gentle reading of ${D.profile.label}'s birth moment, kept ${D.profile.readingDate}.` }));
      leaf.append(h('h2', { text: page.title }));
    } else leaf.append(h('h2', { text: page.title }));
    if (page.kind === 'then') {
      const box = h('div', { class: 'prose' });
      box.append(h('p', { text: 'Its chapter still holds: Jupiter, and within it Mars, until March 14, 2027. On February 4 the year pillar turns from 丙午 to 丁未.' }));
      box.append(h('p', { class: 'colophon', text: `Written by ${WHICH === 'sonnet' ? 'Claude Sonnet 5.5' : WHICH === 'opus' ? 'Claude Opus 5.5' : 'a chat'} from yuhd's prompt, version 1, and checked on this device: ${R.count.found} of ${R.count.total} tags are in your chart. Charts by the yuhd engine 0.1.1. Print it to keep it.` }));
      box.append(h('p', {}, [h('button', { type: 'button', class: 'quiet', text: 'Print the keepsake', on: { click: () => print() } })]));
      leaf.append(box);
    } else leaf.append(prose(page.blocks));
    $('.number').textContent = `${current + 1} of ${PAGES.length}`;
    const prev = $('.turn.prev');
    const next = $('.turn.next');
    prev.hidden = current === 0;
    next.hidden = current === PAGES.length - 1;
    $('span', prev).textContent = PAGES[current - 1]?.title ?? '';
    $('span', next).textContent = PAGES[current + 1]?.title ?? '';
    prev.setAttribute('aria-label', `Back to ${PAGES[current - 1]?.title ?? ''}`);
    next.setAttribute('aria-label', `On to ${PAGES[current + 1]?.title ?? ''}`);
    $('.running').textContent = `${D.profile.label} · ${titleText}`;
    const { seen, all } = drawConstellation($('.constellation'), current);
    $('.caption').textContent = current === PAGES.length - 1 ? 'Its constellation, complete' : `Its constellation: ${seen} of ${all} stars so far`;
    openPoint = null;
    contents(false);
    drawBand(page.kind === 'then' ? ['jupiter', 'saturn'] : pageBodies(page));
    requestAnimationFrame(() => {
      drawBraid();
      drawThreads();
    });
    history.replaceState(null, '', `?page=${current + 1}${STILL && q.has('still') ? '&still' : ''}`);
  }

  // The page turn: the old page dissolves to stardust as the band glides; the new one gathers.
  const canvas = $('.dust');
  const ctx = canvas.getContext('2d');
  let turning = false;
  function turnTo(i) {
    if (i === current || i < 0 || i >= PAGES.length || turning) return;
    if (STILL) {
      current = i;
      visited.add(i);
      renderPage();
      $('#page').focus({ preventScroll: true });
      return;
    }
    turning = true;
    const grains = [];
    for (const p of leaf.querySelectorAll('.prose p, h1, h2, .sub')) {
      for (const r of p.getClientRects()) {
        for (let k = 0; k < Math.min(40, r.width / 14); k++) grains.push({ x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height, vx: (Math.random() - 0.5) * 0.4, vy: -0.3 - Math.random() * 0.6, a: 0.75 });
      }
    }
    leaf.classList.add('leaving');
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t0 = performance.now();
    let swapped = false;
    let targets = [];
    const frame = (now) => {
      const t = now - t0;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.globalCompositeOperation = 'lighter';
      if (t > 520 && !swapped) {
        swapped = true;
        current = i;
        visited.add(i);
        renderPage();
        leaf.classList.remove('leaving');
        leaf.classList.add('arriving');
        const f = $('.frontis', leaf).getBoundingClientRect();
        targets = grains.map(() => ({ x: f.left + Math.random() * f.width, y: f.top + 20 + Math.random() * (f.height - 40) }));
        setTimeout(() => leaf.classList.remove('arriving'), 260);
      }
      grains.forEach((g, k) => {
        if (!swapped) {
          g.x += g.vx;
          g.y += g.vy;
          g.a = 0.75 * (1 - t / 620);
        } else {
          const u = Math.min(1, (t - 520) / 900);
          const e = 1 - (1 - u) ** 3;
          g.x += (targets[k].x - g.x) * 0.08 * (1 + e);
          g.y += (targets[k].y - g.y) * 0.08 * (1 + e);
          g.a = 0.7 * (1 - e);
        }
        ctx.fillStyle = `rgba(255,232,196,${Math.max(0, g.a)})`;
        ctx.fillRect(g.x - 0.7, g.y - 0.7, 1.4, 1.4);
      });
      if (t < 1460) requestAnimationFrame(frame);
      else {
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        turning = false;
        $('#page').focus({ preventScroll: true });
      }
    };
    requestAnimationFrame(frame);
    if (scrollY > 200) scrollTo({ top: 0, behavior: 'smooth' });
  }
  $('.turn.prev').addEventListener('click', () => turnTo(current - 1));
  $('.turn.next').addEventListener('click', () => turnTo(current + 1));
  addEventListener('keydown', (e) => {
    if (STATE !== 'reading' || e.target.closest?.('input, textarea')) return;
    if (e.key === 'ArrowRight') turnTo(current + 1);
    if (e.key === 'ArrowLeft') turnTo(current - 1);
  });
  let down = null;
  leaf.addEventListener('pointerdown', (e) => (down = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY } : null));
  leaf.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 60 && Math.abs(e.clientY - down.y) < 40) turnTo(current + (dx < 0 ? 1 : -1));
    down = null;
  });

  // The menu: a new reading, on one page of the same book.
  function renderMenu() {
    $('.folio').hidden = true;
    if (STATE === 'first' || STATE === 'child') for (const n of document.querySelectorAll('.sections, .earlier-title, .earlier')) n.hidden = true;
    const child = STATE === 'child';
    const pasted = STATE === 'pasted';
    const ticks = child ? D.ticks.child : D.ticks.adult;
    const chosen = new Set(pasted ? ['gifts', 'chapter', 'year'] : child ? ['learn', 'need'] : ['gifts', 'chapter']);
    let voice = 'gentle';
    leaf.replaceChildren();
    $('.running').textContent = child ? 'Lisbon test · a new reading' : `${D.profile.label} · a new reading`;
    $('.number').textContent = '';
    $('.turn.prev').hidden = true;
    $('.turn.next').hidden = true;
    if (STATE !== 'first' && STATE !== 'child') contents(true);
    const reads = h('ul', { class: 'reads', 'aria-label': 'What it will read' });
    const limit = h('p', { class: 'limit', 'aria-live': 'polite' });
    const list = h('ul', { class: 'ticks' });
    const update = () => {
      for (const b of list.querySelectorAll('.tick')) {
        const on = chosen.has(b.dataset.id);
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-disabled', String(!on && chosen.size >= 3));
      }
      limit.textContent = chosen.size >= 3 ? 'Choose at most 3. Unchoose one to pick another.' : `${3 - chosen.size} more, if you like. The core is always in.`;
      const lines = child ? [] : [...chosen].flatMap((id) => D.reads[id]?.lines ?? []);
      reads.replaceChildren(...lines.slice(0, 8).map((l) => h('li', {}, [mark(l.trad), l.text])));
      reads.hidden = lines.length === 0;
      drawBand(child ? ['moon', 'mercury'] : [...new Set([...chosen].flatMap((id) => D.reads[id]?.bodies ?? []))]);
    };
    for (const t of ticks) {
      list.append(
        h('li', {}, [
          h('button', { type: 'button', class: 'tick', 'data-id': t.id, on: { click: (e) => { const id = e.currentTarget.dataset.id; if (chosen.has(id)) chosen.delete(id); else if (chosen.size < 3) chosen.add(id); update(); } } }, [h('b', { text: t.label }), h('span', { text: t.question })]),
        ]),
      );
    }
    leaf.append(
      h('h1', { text: 'A new reading' }),
      h('p', { class: 'sub', text: child ? 'Written for a parent: understanding your child, who is 9. Every reading begins with who they are, and where the three traditions agree and pull apart.' : 'Every reading begins with who you are, and where the three traditions agree and pull apart.' }),
      ...(ROUGH ? [h('p', { class: 'note', text: 'Your birth time is known only roughly, so the reading leaves out what depends on it.' })] : []),
      h('p', { class: 'label-caps choose', text: 'Choose up to three' }),
      list,
      limit,
      ...(child ? [] : [h('p', { class: 'meta-caps', text: 'the sky above lights what it will read' }), reads]),
      h('label', { class: 'field' }, [h('span', { class: 'label-caps', text: 'One question of your own' }), h('input', { class: 'line-input', type: 'text', maxlength: 500, placeholder: 'Optional. For example: why do I keep starting over?', value: pasted ? 'Why do I keep starting over?' : null })]),
      h('div', { class: 'field', role: 'radiogroup', 'aria-label': 'Voice' }, [
        h('span', { class: 'label-caps', text: 'In what voice' }),
        h('div', { class: 'voices' }, Object.entries(D.voices).map(([id, l]) => h('button', { type: 'button', role: 'radio', class: 'voice', 'aria-checked': String(id === voice), text: l, on: { click: (e) => { voice = id; for (const v of e.currentTarget.parentElement.children) v.setAttribute('aria-checked', String(v === e.currentTarget)); } } }))),
      ]),
    );
    const copied = h('p', { class: 'copied', 'aria-live': 'polite' });
    const copy = h('button', { type: 'button', class: pasted ? 'quiet' : 'go', on: { click: async () => { try { await navigator.clipboard.writeText(D.prompt); copied.textContent = 'Copied. Paste it into a chat, then bring the reading back here.'; } catch { copied.textContent = "This browser didn't let the page copy. Use Download instead."; } } } }, [
      'Copy prompt',
      pasted ? null : s('svg', { width: 20, height: 14, viewBox: '0 0 20 14', 'aria-hidden': 'true' }, [s('path', { d: 'M1 7h16M12 2l5 5-5 5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 })]),
    ]);
    const ext = () => s('svg', { width: 11, height: 11, viewBox: '0 0 11 11', 'aria-hidden': 'true' }, [s('path', { d: 'M3 1h7v7M10 1 1 10', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.2 })]);
    leaf.append(
      h('section', { class: 'take', 'aria-labelledby': 'take-title' }, [
        h('p', { class: 'label-caps', id: 'take-title', text: 'Take it to a chat' }),
        h('p', { class: 'data-note', text: 'Nothing leaves this device until you paste it.' }),
        h('div', { class: 'actions' }, [
          copy,
          h('span', { class: 'chats' }, [
            h('a', { class: 'quiet', href: '#', target: '_blank' }, ['ChatGPT', ext()]),
            h('a', { class: 'quiet', href: '#', target: '_blank' }, ['Claude', ext()]),
            h('a', { class: 'quiet', href: '#', target: '_blank' }, ['Gemini', ext()]),
            h('a', { class: 'quiet', href: '#', text: 'Download' }),
          ]),
        ]),
        copied,
      ]),
    );
    const paste = h('textarea', { class: 'paste', 'aria-label': 'The reading, pasted', placeholder: 'Paste the reading here to check it and keep it.' });
    if (pasted) paste.value = R.text;
    const checked = h('div', { class: 'checked', 'aria-live': 'polite' });
    const check = () => {
      checked.replaceChildren();
      if (!paste.value.trim()) return;
      const c = R.count;
      checked.append(h('p', { class: 'summary' }, [`${c.total} citations · `, h('b', { text: `${c.found} in your chart` }), ' · ', h('em', { text: `${c.notInChart} not found` }), ' · ', h('em', { text: `${c.malformed} not readable` })]));
      checked.append(prose(PAGES[0].blocks));
      checked.append(h('div', { class: 'actions' }, [h('button', { type: 'button', class: 'go', text: 'Keep it' }), h('button', { type: 'button', class: 'quiet', text: 'Paste again', on: { click: () => { paste.value = ''; checked.replaceChildren(); } } })]));
      requestAnimationFrame(() => flyHome(checked));
    };
    leaf.append(
      h('section', { class: 'take', 'aria-labelledby': 'back-title' }, [
        h('p', { class: 'label-caps', id: 'back-title', text: 'Bring the reading back' }),
        h('p', { class: 'data-note', text: 'It is checked here, against your chart. Nothing is sent anywhere.' }),
        paste,
        h('p', {}, [h('button', { type: 'button', class: 'quiet', text: 'Check it', on: { click: check } })]),
        checked,
      ]),
    );
    $('.caption').textContent = 'A reading grows its constellation as you read it';
    drawConstellation($('.constellation'), -1);
    $('.gutter').replaceChildren();
    update();
    if (pasted) check();
  }
  // Checking as stardust: each tag flies to its body on the band; found ones settle as light, the rest drift and dim.
  function flyHome(root) {
    if (STILL) return;
    const points = [...root.querySelectorAll('.pt')];
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const motes = points.flatMap((p) => {
      const r = p.getBoundingClientRect();
      const found = p.dataset.status === 'found';
      const bodies = found ? [...new Set(p.dataset.ids.split(' ').map(bodyOf).filter(Boolean))] : [];
      const homes = bodies.length ? bodies.map(bandPoint) : [{ x: r.left + (Math.random() - 0.5) * 120, y: r.top + scrollY + 60 }];
      return Array.from({ length: 14 }, (_, i) => {
        const to = homes[i % homes.length];
        return { x: r.left + r.width / 2, y: r.top + r.height / 2, tx: to.x + (Math.random() - 0.5) * 6, ty: to.y - scrollY + (Math.random() - 0.5) * 6, found };
      });
    });
    const t0 = performance.now();
    const frame = (now) => {
      const u = Math.min(1, (now - t0) / 1500);
      const e = 1 - (1 - u) ** 3;
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        const x = m.x + (m.tx - m.x) * e;
        const y = m.y + (m.ty - m.y) * e - Math.sin(e * Math.PI) * 60;
        ctx.fillStyle = m.found ? `rgba(255,232,196,${0.8 * (1 - u * 0.6)})` : `rgba(255,201,160,${0.6 * (1 - u)})`;
        ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
      }
      if (u < 1) requestAnimationFrame(frame);
      else setTimeout(() => ctx.clearRect(0, 0, innerWidth, innerHeight), 400);
    };
    requestAnimationFrame(frame);
  }

  // The keepsake: a cover with the constellation, the pages in ink, a numbered note for every mark, led by the mark.
  function buildKeepsake() {
    const k = $('.keepsake');
    k.replaceChildren();
    const coverSky = s('svg', { viewBox: '0 0 220 180' });
    drawConstellation(coverSky, PAGES.length - 1, true);
    k.append(h('div', { class: 'k-cover' }, [coverSky, h('h1', { text: titleText }), h('p', { text: `A reading of ${D.profile.label}'s birth moment, ${D.profile.birth}` }), h('p', { text: `Kept ${D.profile.readingDate}` })]));
    const numbers = new Map();
    const notes = [];
    const ink = (nodes, into) => {
      for (const n of gather(nodes)) {
        if (n.kind === 'text') into.append(document.createTextNode(n.text));
        else if (n.kind === 'strong' || n.kind === 'em') ink(n.children, into.appendChild(h(n.kind === 'strong' ? 'strong' : 'em')));
        else if (n.kind === 'mark') {
          const key = n.status === 'found' ? n.ids.map(factKey).join('|') : `${n.status}:${n.raw}`;
          if (!numbers.has(key)) {
            numbers.set(key, numbers.size + 1);
            const facts = n.ids.map((id) => D.facts[id]);
            notes.push(
              n.status === 'found'
                ? h('li', {}, [mark(n.trad), `${facts[0].system} · ${facts.map((f) => `${f.label}: ${f.value}${f.detail ? ` (${f.detail})` : ''}`).join('; ')}`])
                : h('li', { class: 'miss' }, [mark(n.trad), `⟦${n.raw}⟧ ${n.status === 'malformed' ? 'is not a citation yuhd can read' : 'is not in the chart'}`]),
            );
          }
          into.append(h('sup', { class: n.status === 'found' ? null : 'miss' }, [mark(n.trad), String(numbers.get(key))]));
        }
      }
    };
    for (const page of PAGES.slice(0, -1)) {
      const sec = h('section', { class: 'k-section' }, [h('h2', { text: page.title })]);
      for (const b of page.blocks) if (b.kind === 'paragraph') ink(b.children, sec.appendChild(h('p')));
      k.append(sec);
    }
    k.append(h('section', { class: 'k-notes' }, [h('h2', { text: 'What it rests on' }), h('ol', {}, notes), h('p', { class: 'k-colophon', text: `Written from yuhd's prompt, version 1, and checked on the device it was kept on: ${R.count.found} of ${R.count.total} citations are in the chart. Charts by the yuhd engine 0.1.1, computed from the real sky. yuhd.com` })]));
  }
  addEventListener('beforeprint', buildKeepsake);

  addEventListener('resize', () => requestAnimationFrame(() => { if (STATE !== 'reading') return; drawBraid(); drawThreads(); drawBand(PAGES[current].kind === 'then' ? ['jupiter', 'saturn'] : pageBodies(PAGES[current])); }));
  if (STATE === 'reading') renderPage();
  else renderMenu();
  if (q.has('print')) {
    buildKeepsake();
    document.body.classList.add('printing');
  }
  if (q.has('open') && STATE === 'reading') requestAnimationFrame(() => ($('.pt.found[data-ids~="jy:saturn:vargottama"]') ?? $('.pt.found'))?.click());
  if (q.has('flag') && STATE === 'reading') {
    requestAnimationFrame(() => {
      const at = PAGES.findIndex((p) => pageCites(p).some((c) => c.status !== 'found'));
      if (at >= 0 && at !== current) {
        current = at;
        visited.add(at);
        renderPage();
      }
      requestAnimationFrame(() => $('.pt.not-in-chart, .pt.malformed')?.click());
    });
  }
})();
