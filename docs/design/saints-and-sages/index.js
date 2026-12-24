// The Saints & Sages index mockup (plan 1 Task 5). Behavior reference only: port its numbers, never its DOM building.
// ?lit=<slug> holds one entry's constellation drawn; ?still settles everything at once.
(() => {
  const MASTERS = Object.values(window.MASTERS);
  const q = new URLSearchParams(location.search);
  const STILL = q.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOVER = matchMedia('(hover: hover)').matches;
  const SVG = 'http://www.w3.org/2000/svg';
  const NAMES = { sun: 'Sun', moon: 'Moon', mercury: 'Mercury', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
  const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
  const $ = (sel, root = document) => root.querySelector(sel);

  function h(tag, attrs = {}, kids = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') node.textContent = v;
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
  const phone = () => matchMedia('(max-width: 859px)').matches;

  // One zodiac for every sky: 0° Aries at the left edge, the Sun's path rising and falling gently across the width.
  // The sky's height, as saints.css sets it (72 px, 64 on a phone): the drawing's units are the screen's pixels.
  const H = () => (phone() ? 64 : 72);
  const X = (lon, w) => (((lon % 360) + 360) % 360) / 360 * w;
  const Y = (lon) => H() / 2 + 4 - (phone() ? 9 : 12) * Math.sin(((lon + 40) / 360) * Math.PI * 2);
  const pathPoints = (from, to, w) => {
    const pts = [];
    for (let l = from; l <= to; l += 2) pts.push(`${X(l, w).toFixed(1)},${Y(l).toFixed(1)}`);
    return pts.join(' ');
  };

  function lonsOf(m) {
    const lons = { ...m.birthLons, ketu: (m.birthLons.rahu + 180) % 360 };
    if (m.moonArc) lons.moon = arcMid(m.moonArc);
    return lons;
  }
  const arcMid = ([a, b]) => (a + (((b - a + 360) % 360) / 2)) % 360;

  function drawSky(svg, m) {
    const w = Math.round(svg.getBoundingClientRect().width) || 1200;
    svg.setAttribute('viewBox', `0 0 ${w} ${H()}`);
    svg.replaceChildren();
    // Each sign's start, a short tick across the path: the same ticks under every sky.
    for (let l = 0; l < 360; l += 30) svg.append(s('line', { class: 'zt', x1: X(l, w), x2: X(l, w), y1: Y(l) - 5, y2: Y(l) + 5 }));
    const path = s('polyline', { class: 'path', points: pathPoints(0, 360, w) });
    svg.append(path);
    const lons = lonsOf(m);
    const counts = Object.fromEntries(m.cited.map((c) => [c.body, c.n]));

    // The reading's constellation: arcs above the path joining the bodies in the order it first cites them.
    const order = m.cited.map((c) => c.body).filter((b) => lons[b] !== undefined);
    for (let i = 1; i < order.length; i++) {
      const x0 = X(lons[order[i - 1]], w);
      const x1 = X(lons[order[i]], w);
      const y0 = Y(lons[order[i - 1]]);
      const y1 = Y(lons[order[i]]);
      // Woven like the book's braid: one arc over the path, the next under it, low enough to keep the sky calm.
      const lift = Math.min(H() * 0.42, 7 + Math.abs(x1 - x0) * 0.07) * (i % 2 ? -1 : 1);
      const d = `M${x0.toFixed(1)} ${y0.toFixed(1)} Q ${((x0 + x1) / 2).toFixed(1)} ${((y0 + y1) / 2 - lift * 2).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
      const line = s('path', { class: 'cn-line', d });
      svg.append(line);
      requestAnimationFrame(() => line.style.setProperty('--len', `${Math.ceil(line.getTotalLength())}`));
    }

    // The Moon: a point for a known time, or the arc of everywhere it could have been in the birth window.
    if (m.moonArc) {
      const [a, b] = m.moonArc;
      const span = (b - a + 360) % 360;
      const end = a + Math.max(span, 0.6);
      const pts = [];
      for (let l = a; l <= end + 0.01; l += 0.5) pts.push(`${X(l, w).toFixed(1)},${Y(l).toFixed(1)}`);
      svg.append(s('polyline', { class: 'moon', points: pts.join(' ') }));
      if (span > 4) {
        const mid = arcMid(m.moonArc);
        const word = phone() ? 'the Moon, that day' : 'the Moon, somewhere that day';
        const mx = X(mid, w);
        const [lx, anchor] = mx > w - 110 ? [w, 'end'] : mx < 110 ? [0, 'start'] : [mx, 'middle'];
        svg.append(txt(lx, Y(mid) + 22, word, { class: 'moon-word', 'text-anchor': anchor }));
      }
    }

    // Every other body of the birth sky, a point; those the reading leans on grow with how often it cites them.
    const named = [];
    for (const [body, lon] of Object.entries(lons)) {
      if (body === 'sun' || (body === 'moon' && m.moonArc)) continue;
      const n = counts[body] ?? 0;
      svg.append(s('circle', { class: `body${n ? ' cited' : ''}`, cx: X(lon, w), cy: Y(lon), r: n ? 1.8 + Math.min(3.2, n * 0.45) : 2.2 }));
    }
    for (const body of order) {
      if (body === 'sun') continue;
      const x = X(lons[body], w);
      let y = Y(lons[body]) + 20;
      while (named.some(([nx, ny]) => Math.abs(nx - x) < 54 && Math.abs(ny - y) < 13)) y += 13;
      named.push([x, y]);
      svg.append(txt(x, y, NAMES[body], { class: 'cn-name', 'text-anchor': 'middle' }));
    }

    // The Sun, always lit: the one body every reading of a birth begins from.
    const sx = X(lons.sun, w);
    const sy = Y(lons.sun);
    svg.append(s('circle', { class: 'sun-ring', cx: sx, cy: sy, r: 9 }), s('circle', { class: 'sun', cx: sx, cy: sy, r: 4 }));
    const right = sx < w - 90;
    svg.append(txt(sx + (right ? 15 : -15), sy - 11, 'the Sun', { class: 'name', 'text-anchor': right ? 'start' : 'end' }));
    path.style.setProperty('--plen', `${Math.ceil(path.getTotalLength())}`);
  }

  function drawSigns() {
    const row = $('.signs');
    const w = row.getBoundingClientRect().width;
    row.replaceChildren(...SIGNS.map((sign, i) => {
      const span = h('span', { text: phone() ? sign.slice(0, 3) : sign });
      span.style.left = `${X(i * 30 + 15, w)}px`;
      return span;
    }));
  }

  // Their lives on a ruler of years: three hairline spans that overlap.
  function drawLives(lit) {
    const svg = $('.lives-svg');
    const w = Math.round(svg.getBoundingClientRect().width) || 700;
    const from = 1820;
    const to = 1960;
    const x = (y) => 8 + ((y - from) / (to - from)) * (w - 16);
    const gap = phone() ? 24 : 18;
    const rowY = (i) => (phone() ? 20 : 16) + i * gap;
    svg.setAttribute('viewBox', `0 0 ${w} ${phone() ? 104 : 92}`);
    svg.replaceChildren();
    const base = rowY(MASTERS.length - 1) + 22;
    svg.append(s('line', { x1: x(from), x2: x(to), y1: base, y2: base, stroke: '#f1ead9', 'stroke-opacity': 0.22 }));
    for (let y = from; y <= to; y += 20) {
      svg.append(s('line', { x1: x(y), x2: x(y), y1: base - 3, y2: base + 3, stroke: '#f1ead9', 'stroke-opacity': 0.3 }));
      svg.append(txt(x(y), base + 18, String(y), { 'text-anchor': 'middle', fill: 'rgb(241 234 217 / 0.5)', 'font-family': 'Ysabeau', 'font-size': 12, 'font-feature-settings': "'lnum','tnum'" }));
    }
    MASTERS.forEach((m, i) => {
      const on = lit === m.slug;
      const a = x(Number(m.bornYear));
      const b = x(Number(m.diedYear));
      const y = rowY(i);
      const ink = on ? 1 : 0.55;
      svg.append(s('line', { x1: a, x2: b, y1: y, y2: y, stroke: '#f1ead9', 'stroke-opacity': ink * 0.85, 'stroke-width': on ? 1.6 : 1 }));
      svg.append(s('circle', { cx: a, cy: y, r: 2.2, fill: '#f1ead9', 'fill-opacity': ink }), s('circle', { cx: b, cy: y, r: 2.2, fill: 'none', stroke: '#f1ead9', 'stroke-opacity': ink }));
      // On a phone the names sit over their spans; on a wide screen, before them.
      const [lx, ly, anchor] = phone() ? [a, y - 6, 'start'] : [a - 8, y + 4, 'end'];
      svg.append(txt(lx, ly, m.name, { 'text-anchor': anchor, fill: on ? '#f1ead9' : 'rgb(241 234 217 / 0.62)', 'font-family': 'Ysabeau', 'font-size': 13 }));
    });
    svg.setAttribute('aria-label', MASTERS.map((m) => `${m.name}, ${m.bornYear} to ${m.diedYear}`).join('; '));
  }

  // The entries, oldest first.
  const list = $('.entries');
  const entries = MASTERS.map((m) => {
    const sky = s('svg', { class: 'sky', role: 'img', 'aria-label': `The sky at ${m.name}'s birth, the Sun lit; his reading leans most on ${m.cited.slice().sort((a, b) => b.n - a.n).slice(0, 3).map((c) => NAMES[c.body]).join(', ')}.` });
    const c = m.reading.count;
    const li = h('li', { class: 'entry', 'data-slug': m.slug }, [
      h('a', { href: `master.html?m=${m.slug}` }, [
        sky,
        h('div', { class: 'entry-text' }, [
          h('div', { class: 'who' }, [
            h('b', { text: m.name }),
            h('span', { class: 'meta-caps', text: `${m.bornYear} – ${m.diedYear} · ${c.total} marks, ${c.found === c.total ? 'all' : c.found} in his chart` }),
          ]),
          h('div', { class: 'what' }, [
            h('span', { class: 'title', text: m.reading.blocks.find((b) => b.kind === 'heading' && b.level === 1)?.children.map((n) => n.text ?? '').join('') ?? '' }),
            h('p', { class: 'opening', text: m.opening }),
          ]),
        ]),
      ]),
    ]);
    list.append(li);
    return { m, li, sky };
  });

  // The masters the series has no dated birth for: a sky that can't be drawn.
  $('.undated-list').replaceChildren(...window.UNDATED.map((u) => h('li', {}, [
    s('svg', { class: 'no-sky', 'aria-hidden': 'true', viewBox: '0 0 1000 22', preserveAspectRatio: 'none' }, [s('path', { d: 'M0 14 C 250 4, 500 4, 750 12 S 1000 16, 1000 14' })]),
    h('b', { text: u.name }),
    h('p', {}, [`${u.era}. No dated birth, so there is no sky to read. `, h('a', { class: 'quiet', href: u.episode, text: 'His episode' })]),
  ])));

  // Lighting: hover or focus draws an entry's constellation; on a touch screen, the entry nearest the middle lights.
  let lit = q.get('lit');
  function light(slug) {
    lit = slug;
    for (const e of entries) e.li.classList.toggle('lit', e.m.slug === slug);
    drawLives(slug);
  }
  for (const e of entries) {
    e.li.addEventListener('mouseenter', () => light(e.m.slug));
    e.li.addEventListener('mouseleave', () => light(q.get('lit')));
    e.li.addEventListener('focusin', () => light(e.m.slug));
    e.li.addEventListener('focusout', () => light(q.get('lit')));
  }
  if (!HOVER && !q.get('lit')) {
    const seen = new IntersectionObserver((items) => {
      for (const it of items) if (it.isIntersecting) light(it.target.dataset.slug);
    }, { rootMargin: '-45% 0px -45% 0px' });
    for (const e of entries) seen.observe(e.li);
  }

  // Each figure is drawn at its own measured width, and again whenever that width changes.
  const sized = new ResizeObserver((items) => {
    for (const it of items) {
      const e = entries.find((x) => x.sky === it.target);
      if (e) drawSky(e.sky, e.m);
      else if (it.target.classList.contains('signs')) drawSigns();
      else drawLives(lit);
    }
    for (const e of entries) e.li.classList.toggle('lit', e.m.slug === lit);
  });
  for (const e of entries) sized.observe(e.sky);
  sized.observe($('.signs'));
  sized.observe($('.lives-svg'));
  light(lit);

  // The skies arrive oldest first: each path draws across, then its bodies gather to their places.
  if (!STILL) {
    document.body.classList.add('arriving');
    for (const e of entries) {
      for (const n of e.sky.querySelectorAll('.body, .sun, .sun-ring, .name, .moon, .moon-word')) {
        n.style.transformBox = 'fill-box';
        n.style.transform = `translate(${(Math.random() - 0.5) * 60}px, ${(Math.random() - 0.5) * 40}px)`;
      }
    }
    entries.forEach((e, i) => setTimeout(() => {
      e.li.classList.add('arrived');
      for (const n of e.sky.querySelectorAll('[style*="translate"]')) n.style.transform = '';
    }, 250 + i * 650));
    setTimeout(() => document.body.classList.remove('arriving'), 250 + entries.length * 650 + 1800);
  }
})();
