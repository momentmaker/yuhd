// Mockup of the /chart page (yuhd phase 3a, Task 25). Plain script over data.js; Part 2 rebuilds it in Svelte.
(() => {
  const C = window.CHART;
  const q = new URLSearchParams(location.search);
  const state = {
    body: q.get('body') || 'sun',
    time: q.get('time') === 'window' ? 'window' : 'exact',
    style: q.get('style') === 'north' ? 'north' : 'south',
    varga: ['d9', 'd10'].includes(q.get('varga')) ? q.get('varga') : 'd1',
    still: q.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches,
    failed: q.has('failed'),
  };
  const chart = C[state.time];
  const sky = C.sky[state.time];
  const day = sky.bodies.sun.alt > -6;
  const NS = 'http://www.w3.org/2000/svg';
  const $ = (s, el = document) => el.querySelector(s);
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  };
  const h = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const facts = new Map(chart.facts.flatMap((g) => g.facts.map((f) => [f.key, f])));
  const links = new Map(chart.links.map((l) => [l.body, l]));
  const hanWrap = (s) => String(s).replace(/([一-鿿]+)/g, '<span class="han-i">$1</span>');
  const BODIES = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'north-node', 'south-node', 'earth'];
  const GRAHA_OF = { sun: 'sun', moon: 'moon', mercury: 'mercury', venus: 'venus', mars: 'mars', jupiter: 'jupiter', saturn: 'saturn', 'north-node': 'rahu', 'south-node': 'ketu' };
  const COLORS = { sun: '#fff1cf', moon: '#fbf6e8', mercury: '#e8e2d6', venus: '#fffaf0', mars: '#ffb08a', jupiter: '#fff4dc', saturn: '#f3e2b0', uranus: '#cfe9f0', neptune: '#b8c8ff', pluto: '#d9cbbd' };
  const SIZE = { sun: 6, mercury: 2.2, venus: 3.6, mars: 3, jupiter: 3.6, saturn: 2.8, uranus: 1.7, neptune: 1.5, pluto: 1.2 };

  document.body.classList.toggle('still', state.still);
  document.body.classList.toggle('is-failed', state.failed);
  $('.failed').hidden = !state.failed;
  $('.confirm').textContent = C.confirm[state.time];
  const convShort = () => (document.documentElement.clientWidth < 860 ? `default conventions · engine ${C.engine}` : chart.conventions);
  $('.conv-text').textContent = convShort();
  if (state.time === 'window') {
    const w = $('.warn');
    w.hidden = false;
    w.textContent = 'Your birth time is unknown, so the sky is drawn at noon. Facts that change during the day show each possibility; the ascendant, the houses and the hour pillar need an exact time.';
  }
  if (q.get('conventions') === 'open') $('#conventions').open = true;

  // ---------- the birth sky ----------
  const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
  let layout;
  function frame() {
    const W = document.documentElement.clientWidth, vh = innerHeight, phone = W < 860;
    const H = (state.failed ? 0.72 : 1) * (phone ? Math.max(560, Math.min(660, vh * 0.76)) : Math.max(600, Math.min(720, vh * 0.78)));
    const hy = H - (phone ? 66 : 82);
    const s = phone ? 4.1 : W / 268;
    const target = sky.bodies[state.body];
    let az0 = phone ? 215 : 190;
    if (phone && target && target.alt > 4 && !state.failed) az0 = Math.max(150, Math.min(250, target.az));
    if (state.time === 'window') az0 = 180;
    layout = { W, H, hy, s, az0, phone };
    document.documentElement.style.setProperty('--sky-h', `${H}px`);
  }
  const project = (az, alt) => ({ x: layout.W / 2 + wrap(az - layout.az0) * layout.s, y: layout.hy - alt * layout.s });
  const inView = (p, m = 8) => p.x > -m && p.x < layout.W + m;
  const starColor = (ci) => (ci < 0 ? '#cfdcff' : ci < 0.4 ? '#f4f1ff' : ci < 0.9 ? '#fff4dc' : ci < 1.4 ? '#ffe2b4' : '#ffc89c');
  function ridge(seed, base, amp, W) {
    let d = `M0 ${base}`;
    for (let x = 0; x <= W + 20; x += 20) {
      const y = base - amp * (0.55 * Math.sin(x / 210 + seed) + 0.3 * Math.sin(x / 83 + seed * 2.3) + 0.15 * Math.sin(x / 37 + seed * 5.1));
      d += ` L${x} ${y.toFixed(1)}`;
    }
    return `${d} V${layout.H} H0Z`;
  }
  let marker = null;
  function drawSky() {
    const svg = $('.sky'), tags = $('.tags');
    svg.replaceChildren(); tags.replaceChildren();
    const { W, H, hy } = layout;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('aria-label', day ? 'The daytime sky over Tokyo at noon on December 30, 1990.' : 'The night sky over Tokyo at 10:49 PM on December 30, 1990, facing south.');
    const defs = el('defs', {}, svg);
    const g = el('linearGradient', { id: 'skyg', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    const stops = day ? ['rgb(22 58 110)', 'rgb(34 80 138)', 'rgb(60 108 164)', 'rgb(108 140 180)'] : ['#03050b', '#070b17', 'rgb(18 22 40)', 'rgb(44 40 56)'];
    stops.forEach((c, i) => el('stop', { offset: [0, 0.45, 0.8, 1][i], 'stop-color': c }, g));
    const glow = el('radialGradient', { id: 'glow' }, defs);
    el('stop', { offset: 0, 'stop-color': '#ffe2b4', 'stop-opacity': 0.5 }, glow); el('stop', { offset: 1, 'stop-color': '#ffe2b4', 'stop-opacity': 0 }, glow);
    const sunGlow = el('radialGradient', { id: 'sunglow' }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff6e0', 'stop-opacity': 0.9 }, sunGlow); el('stop', { offset: 0.25, 'stop-color': '#fff1cf', 'stop-opacity': 0.35 }, sunGlow); el('stop', { offset: 1, 'stop-color': '#fff1cf', 'stop-opacity': 0 }, sunGlow);
    el('rect', { width: W, height: hy + 10, fill: 'url(#skyg)' }, svg);
    if (!day) {
      const sg = el('g', { mask: 'url(#parts)' }, svg);
      for (const st of sky.stars) {
        if (st.alt < 0.5) continue;
        const p = project(st.az, st.alt);
        if (!inView(p)) continue;
        const c = el('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: Math.max(0.55, 2.5 - 0.42 * st.mag).toFixed(2), fill: starColor(st.ci), opacity: Math.min(1, 1.15 - st.mag * 0.16).toFixed(2) }, sg);
        if (st.mag < 2.2) { c.classList.add('tw'); c.style.setProperty('--t', `${4 + ((st.az * 7) % 5)}s`); c.style.setProperty('--d', `${-(st.alt % 4)}s`); }
      }
      const named = sky.stars.filter((st) => st.mag < 0.6 && st.alt > 6).map((st) => ({ st, p: project(st.az, st.alt) })).filter(({ p }) => p.x > 40 && p.x < W - 140 && !(p.x < 640 && p.y < 260));
      for (const { st, p } of named.slice(0, layout.phone ? 2 : 5)) addTag(tags, p.x + 8, p.y + 6, st.name, null, 'star');
    }
    const ecl = sky.ecliptic.map((pt) => ({ ...project(pt.az, pt.alt), alt: pt.alt }));
    let d = '', pen = false;
    for (let i = 0; i < ecl.length; i++) {
      const p = ecl[i], prev = ecl[i - 1];
      const ok = p.alt > -4 && (!prev || Math.abs(p.x - prev.x) < W / 2);
      d += ok ? `${pen ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}` : '';
      pen = ok;
    }
    const lines = el('g', { mask: 'url(#parts)' }, svg);
    el('path', { d, fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': day ? 0.7 : 0.55, 'stroke-width': 1.2 }, lines);
    const mer = project(180, 0).x;
    if (mer > 0 && mer < W) el('line', { x1: mer, y1: 70, x2: mer, y2: hy, stroke: '#ffe2b4', 'stroke-opacity': 0.2 }, lines);
    marker = null;
    if (!state.failed) {
      for (const b of day ? ['sun', 'moon'] : ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'moon']) {
        const pos = sky.bodies[b];
        if (!pos || pos.alt < 0.5) continue;
        const p = project(pos.az, pos.alt);
        if (!inView(p, 20)) continue;
        if (b === 'moon') drawMoon(svg, p, pos);
        else if (b === 'sun') { el('circle', { cx: p.x, cy: p.y, r: 60, fill: 'url(#sunglow)' }, svg); el('circle', { cx: p.x, cy: p.y, r: 7, fill: '#fff8e8' }, svg); }
        else el('circle', { cx: p.x, cy: p.y, r: SIZE[b], fill: COLORS[b] }, svg);
        const sub = skySub(b), name = skyName(b, pos);
        const gap = b === 'moon' ? (layout.phone ? 20 : 24) : 14;
        const width = Math.max(name.length * 9.5, sub.length * 7.6) + 10;
        const side = p.x + gap + width > W - 8;
        const t = addTag(tags, side ? W - p.x + gap : p.x + gap, p.y - 14, name, sub, side ? 'right' : '', b);
        if (b === state.body) t.classList.add('on');
      }
    }
    drawHills(svg);
    if (!state.failed) drawMarker(svg, tags);
    partsMask(svg);
  }
  function partsMask(svg) {
    const defs = svg.querySelector('defs'), hero = $('.hero').getBoundingClientRect();
    const m = el('mask', { id: 'parts', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: layout.W, height: layout.H }, defs);
    el('rect', { width: layout.W, height: layout.H, fill: '#fff' }, m);
    const f = el('filter', { id: 'feather', x: '-20%', y: '-50%', width: '140%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: 7 }, f);
    const holes = el('g', { filter: 'url(#feather)', fill: '#000' }, m);
    const blocks = [...document.querySelectorAll('.who > *:not([hidden]), .tags .tag')];
    for (const n of blocks) {
      for (const r of n.getClientRects()) el('rect', { x: r.left - hero.left - 10, y: r.top - hero.top - 4, width: r.width + 20, height: r.height + 8, rx: 6 }, holes);
    }
  }
  function drawMoon(svg, p, pos) {
    const r = layout.phone ? 11 : 14;
    const m = el('g', {}, svg);
    el('circle', { cx: p.x, cy: p.y, r: r * 2.6, fill: 'url(#glow)', opacity: 0.35 }, m);
    el('circle', { cx: p.x, cy: p.y, r, fill: '#f4eedd' }, m);
    el('circle', { cx: p.x - r * 0.3, cy: p.y - r * 0.15, r: r * 0.32, fill: '#c9c1ae', opacity: 0.55 }, m);
    el('circle', { cx: p.x + r * 0.28, cy: p.y + r * 0.3, r: r * 0.22, fill: '#c9c1ae', opacity: 0.45 }, m);
    const k = 1 - 2 * (pos.illuminated ?? 1);
    el('path', { d: `M${p.x} ${p.y - r} A${r} ${r} 0 0 0 ${p.x} ${p.y + r} A${Math.abs(k) * r} ${r} 0 0 ${k > 0 ? 0 : 1} ${p.x} ${p.y - r}Z`, fill: 'rgb(10 14 28 / 0.86)' }, m);
  }
  function skyName(b, pos) {
    const name = links.get(b).label;
    if (pos.alt < 25 && pos.az < 180) return `${name}, rising`;
    if (pos.alt < 25 && pos.az > 180) return `${name}, setting`;
    return name;
  }
  function skySub(b) {
    const gr = chart.jy.grahas.find((x) => x.graha === GRAHA_OF[b]);
    const act = chart.hd.activations.find((a) => a.side === 'personality' && a.body === b);
    const parts = [];
    if (gr && gr.nakshatra) parts.push(gr.nakshatra.replace(/-/g, ' '));
    if (act && act.gate != null) parts.push(`gate ${act.gate}${act.line != null ? `.${act.line}` : ''}`);
    return parts.join(' · ');
  }
  function addTag(parent, x, y, name, sub, cls, body) {
    const t = h('div', `tag ${cls || ''}`, `<b>${name}</b>${sub ? `<s>${sub}</s>` : ''}`);
    if (cls && cls.includes('right')) t.style.right = `${x}px`; else t.style.left = `${x}px`;
    t.style.top = `${y}px`;
    if (body) t.addEventListener('click', () => select(body));
    parent.appendChild(t);
    return t;
  }
  function drawMarker(svg, tags) {
    const b = state.body;
    const pos = sky.bodies[b] ?? (b === 'earth' ? null : bandOnly(b));
    const { W, hy } = layout;
    let p, below = false;
    if (pos && pos.alt > 0.5 && inView(project(pos.az, pos.alt), 0)) p = project(pos.az, pos.alt);
    else {
      below = true;
      const az = pos ? pos.az : 0;
      p = { x: Math.max(36, Math.min(W - 36, project(az, 0).x)), y: hy - 6 };
    }
    const ring = b === 'moon' && !below ? (layout.phone ? 18 : 22) : 9;
    el('circle', { cx: p.x, cy: p.y, r: 34, fill: 'url(#glow)', class: 'breathe' }, svg);
    el('circle', { cx: p.x, cy: p.y, r: ring, fill: 'none', stroke: '#ffe2b4', 'stroke-width': 1.4 }, svg);
    if (below) el('circle', { cx: p.x, cy: p.y, r: 2.4, fill: '#ffe2b4' }, svg);
    marker = { x: p.x, y: p.y + (below ? 0 : ring) };
    if (below) {
      const where = b === 'earth' ? 'under your feet' : 'below the hills';
      const right = p.x > W - 260;
      const t = addTag(tags, right ? W - p.x + 16 : p.x + 16, p.y - 52, `the ${links.get(b).label.replace(/^(North|South) Node$/, (m) => m)}, ${where}`.replace('the Earth', 'Earth'), skySub(b), `under on ${right ? 'right' : ''}`);
      t.style.pointerEvents = 'none';
    }
  }
  function bandOnly(b) { return b === 'north-node' || b === 'south-node' ? null : null; }
  function drawHills(svg) {
    const { W, hy, H } = layout;
    const fills = day ? [['rgb(70 92 128)', 'rgb(52 70 102)'], ['rgb(44 56 82)', 'rgb(32 40 60)'], ['rgb(22 26 38)', 'rgb(14 16 24)'], ['rgb(7 7 10)', 'rgb(5 5 7)']] : [['rgb(50 58 86)', 'rgb(34 39 60)'], ['rgb(30 34 51)', 'rgb(21 23 35)'], ['rgb(16 17 26)', 'rgb(11 12 18)'], ['rgb(7 7 10)', 'rgb(5 5 7)']];
    const defs = svg.querySelector('defs');
    fills.forEach(([a, b], i) => {
      const lg = el('linearGradient', { id: `r${i}`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      el('stop', { offset: 0, 'stop-color': a }, lg); el('stop', { offset: 1, 'stop-color': b }, lg);
      el('path', { d: ridge(i * 1.7 + 0.4, hy - 34 + i * 20, 26 - i * 4, W), fill: `url(#r${i})` }, svg);
    });
    const town = el('g', { fill: 'rgb(255 207 143 / 0.9)' }, svg);
    for (let i = 0; i < 9; i++) el('rect', { x: W * 0.71 + i * 7 + (i % 3) * 3, y: hy + 6 + (i % 2) * 3, width: 1.8, height: 1.8 }, town);
    el('rect', { y: H - 2, width: W, height: 2, fill: '#050507' }, svg);
  }

  // ---------- the lit body: three readings ----------
  function gateLine(v) { const m = /^(\d+)\.(\d+)$/.exec(v || ''); return m ? `gate ${m[1]}, line ${m[2]}` : v; }
  function readings() {
    const b = state.body, link = links.get(b), wrapEl = $('.three');
    wrapEl.replaceChildren();
    $('#lit-title').textContent = `The ${link.label}, read three ways`;
    const name = link.label;
    const hdP = facts.get(`hd.personality.${b}`), hdD = facts.get(`hd.design.${b}`);
    const part = (f, when) => (f.value ? `<strong>${cap(gateLine(f.value))}</strong> ${when}` : `<span class="none">${f.variation}</span>`);
    const hd = `<p>${part(hdP, 'at your birth')}; ${part(hdD, 'about three months before').replace(/^<strong>G/, '<strong>g')}.</p>`;
    const hdCite = [hdP, hdD].map((f) => f.ids[0]).filter(Boolean).map((id) => `⟦${id}⟧`).join(' ');
    col('human design', hd, hdCite, 'r-hd');
    const graha = GRAHA_OF[b];
    if (graha) {
      const f = facts.get(`jy.${graha}`), d9 = facts.get(`jy.d9.${graha}`), d10 = facts.get(`jy.d10.${graha}`);
      const gname = graha === 'rahu' ? 'Rahu' : graha === 'ketu' ? 'Ketu' : '';
      const lead = f.value ? `<strong>${f.value}</strong>${f.detail ? `, ${f.detail.split(' · ')[0]}` : ''}` : `<span class="none">${f.variation}</span>`;
      const vargas = d9.value && d10.value ? ` ${d9.value} in the D9, ${d10.value} in the D10.` : '';
      col('jyotish', `<p>${gname ? `${gname}: ` : ''}${lead}.${vargas}</p>`, f.ids[0] ? `⟦${f.ids[0]}⟧` : '', 'r-jy');
    } else {
      col('jyotish', `<p class="none">${b === 'earth' ? 'Jyotish reads the sky from the Earth, so it has no Earth placement.' : `Jyotish reads the Sun, the Moon, five planets and the two nodes. ${name} is not among them.`}</p>`, '', 'r-jy');
    }
    if (link.factKeys.bazi.includes('bz.month')) {
      const f = facts.get('bz.month');
      const [han, ...py] = (f.value || '').split(' ');
      col('bazi', f.value ? `<p><span class="han">${han}</span><strong>${py.join(' ')}</strong>, the month pillar. Its month began when the Sun reached the solar term Major Snow.</p>` : `<p class="none">${f.variation}</p>`, f.ids[0] ? `⟦${f.ids[0]}⟧` : '', 'r-bz');
    } else {
      col('bazi', '<p class="none">BaZi reads no planets. Its pillars come from the calendar, and only the Sun’s solar terms set one of them.</p>', '', 'r-bz');
    }
    function col(title, body, cite, cls) {
      const c = h('div', `r ${cls}`, `<h3>${title}</h3>${body}${cite ? `<span class="cite">${cite}</span>` : ''}`);
      wrapEl.appendChild(c);
    }
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function bodyRow() {
    const list = $('.body-list');
    list.replaceChildren();
    for (const b of BODIES) {
      const btn = h('button', 'body-btn', links.get(b).label);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(b === state.body));
      btn.addEventListener('click', () => select(b));
      list.appendChild(btn);
    }
  }

  // ---------- now ----------
  function nowStrip() {
    const put = (ol, items) => {
      ol.replaceChildren();
      for (const it of items) ol.appendChild(h('li', '', `<div class="d">${it.dates}</div><div class="v">${hanWrap(it.value)}</div><div class="k">${it.label}</div>`));
    };
    put($('.now-list'), C.now.now);
    put($('.ahead-list'), C.now.ahead.slice(0, 4));
  }

  // ---------- Human Design ----------
  const CENTERS = {
    head: { x: 260, y: 48, shape: 'up', r: 30 }, ajna: { x: 260, y: 124, shape: 'down', r: 30 }, throat: { x: 260, y: 210, shape: 'sq', r: 28 },
    g: { x: 260, y: 302, shape: 'dia', r: 36 }, heart: { x: 334, y: 334, shape: 'heart', r: 18 }, spleen: { x: 140, y: 404, shape: 'right', r: 32 },
    sacral: { x: 260, y: 414, shape: 'sq', r: 28 }, 'solar-plexus': { x: 380, y: 404, shape: 'left', r: 32 }, root: { x: 260, y: 508, shape: 'sq', r: 28 },
  };
  function centerPath(c) {
    const { x, y, r } = c;
    switch (c.shape) {
      case 'up': return `M${x} ${y - r} L${x + r} ${y + r * 0.75} L${x - r} ${y + r * 0.75}Z`;
      case 'down': return `M${x - r} ${y - r * 0.75} L${x + r} ${y - r * 0.75} L${x} ${y + r}Z`;
      case 'sq': return `M${x - r} ${y - r} H${x + r} V${y + r} H${x - r}Z`;
      case 'dia': return `M${x} ${y - r} L${x + r} ${y} L${x} ${y + r} L${x - r} ${y}Z`;
      case 'heart': return `M${x - r} ${y + r * 0.7} L${x + r} ${y + r * 0.7} L${x + r * 0.2} ${y - r}Z`;
      case 'right': return `M${x - r * 0.75} ${y - r} L${x + r} ${y} L${x - r * 0.75} ${y + r}Z`;
      case 'left': return `M${x + r * 0.75} ${y - r} L${x - r} ${y} L${x + r * 0.75} ${y + r}Z`;
    }
  }
  const centerOf = (gate) => Object.keys(C.centerGates).find((c) => C.centerGates[c].includes(gate));
  function gateAnchors() {
    const pairs = new Map();
    for (const [a, b] of C.allChannels) { const key = [centerOf(a), centerOf(b)].sort().join('|'); pairs.set(key, [...(pairs.get(key) || []), [a, b]]); }
    const anchor = new Map();
    for (const [, chans] of pairs) {
      chans.forEach(([a, b], i) => {
        const A = CENTERS[centerOf(a)], B = CENTERS[centerOf(b)];
        const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
        const off = (i - (chans.length - 1) / 2) * 10;
        const pa = { x: A.x + ux * A.r * 0.78 - uy * off, y: A.y + uy * A.r * 0.78 + ux * off };
        const pb = { x: B.x - ux * B.r * 0.78 - uy * off, y: B.y - uy * B.r * 0.78 + ux * off };
        if (!anchor.has(a)) anchor.set(a, pa);
        if (!anchor.has(b)) anchor.set(b, pb);
      });
    }
    return anchor;
  }
  const ANCHOR = gateAnchors();
  function drawBodygraph() {
    const svg = $('.bodygraph');
    svg.replaceChildren();
    svg.setAttribute('viewBox', layout.phone ? '96 8 328 548' : '0 0 520 560');
    const defs = el('defs', {}, svg);
    const fg = el('radialGradient', { id: 'cglow' }, defs);
    el('stop', { offset: 0, 'stop-color': '#ffe2b4', 'stop-opacity': 0.26 }, fg); el('stop', { offset: 1, 'stop-color': '#ffe2b4', 'stop-opacity': 0.04 }, fg);
    const blur = el('filter', { id: 'soft', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: 2.2 }, blur);
    const P = new Map(), D = new Map();
    for (const a of chart.hd.activations) if (a.gate != null) (a.side === 'personality' ? P : D).set(a.gate, [...((a.side === 'personality' ? P : D).get(a.gate) || []), a.body]);
    const defined = new Set(chart.hd.channels.map(([a, b]) => `${a}-${b}`));
    const lineColor = (g) => (P.has(g) ? '#ffe2b4' : '#cdd8ff');
    const base = el('g', { stroke: 'rgb(241 234 217 / 0.16)', 'stroke-width': 1 }, svg);
    for (const [a, b] of C.allChannels) { const pa = ANCHOR.get(a), pb = ANCHOR.get(b); el('line', { x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y }, base); }
    const lit = el('g', { 'stroke-width': 1.6, 'stroke-linecap': 'round' }, svg);
    for (const [a, b] of C.allChannels) {
      const pa = ANCHOR.get(a), pb = ANCHOR.get(b), mid = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
      const full = defined.has(`${a}-${b}`);
      for (const [g, p] of [[a, pa], [b, pb]]) {
        if (!P.has(g) && !D.has(g)) continue;
        const attrs = { x1: p.x, y1: p.y, x2: mid.x, y2: mid.y, stroke: lineColor(g), 'stroke-opacity': full ? 0.95 : 0.55 };
        if (full) el('line', { ...attrs, 'stroke-width': 4, 'stroke-opacity': 0.35, filter: 'url(#soft)' }, lit);
        el('line', attrs, lit);
      }
    }
    const definedCenters = new Set(chart.hd.centers.filter((c) => c.state === 'defined').map((c) => c.center));
    for (const [name, c] of Object.entries(CENTERS)) {
      const on = definedCenters.has(name);
      el('path', { d: centerPath(c), fill: on ? 'url(#cglow)' : '#050507', stroke: on ? '#ffe2b4' : 'rgb(241 234 217 / 0.38)', 'stroke-opacity': on ? 0.85 : 1, 'stroke-width': 1 }, svg);
    }
    const labels = el('g', { 'font-family': 'Ysabeau', 'font-size': 10.5, fill: 'rgb(241 234 217 / 0.58)', 'text-anchor': 'middle' }, svg);
    const named = new Set(chart.hd.channels.flat());
    for (const g of new Set([...P.keys(), ...D.keys()].filter((x) => named.has(x)))) { const p = ANCHOR.get(g), c = CENTERS[centerOf(g)]; const dx = p.x - c.x, dy = p.y - c.y, k = 1.32; const t = el('text', { x: c.x + dx * k, y: c.y + dy * k + 3.5 }, labels); t.textContent = g; }
    const cols = el('g', { 'font-family': 'Ysabeau', 'font-size': 12.5, display: layout.phone ? 'none' : null }, svg);
    if (!layout.phone) cols.removeAttribute('display');
    const order = ['sun', 'earth', 'north-node', 'south-node', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];
    const short = { 'north-node': 'N. Node', 'south-node': 'S. Node' };
    order.forEach((b, i) => {
      for (const side of ['design', 'personality']) {
        const a = chart.hd.activations.find((x) => x.side === side && x.body === b);
        const y = 92 + i * 30, left = side === 'design';
        const on = b === state.body;
        const color = left ? (on ? '#cdd8ff' : 'rgb(205 216 255 / 0.62)') : (on ? '#ffe2b4' : 'rgb(255 226 180 / 0.66)');
        const g = el('g', { class: `act ${side}${on ? ' on' : ''}`, 'data-body': b, style: 'cursor:pointer' }, cols);
        const v = el('text', { x: left ? 6 : 514, y, 'text-anchor': left ? 'start' : 'end', fill: color, 'font-size': on ? 16 : 14.5 }, g);
        v.textContent = a && a.gate != null ? `${a.gate}${a.line != null ? `.${a.line}` : ''}` : '–';
        const n = el('text', { x: left ? 6 : 514, y: y + 12, 'text-anchor': left ? 'start' : 'end', fill: on ? color : 'rgb(241 234 217 / 0.4)', 'font-size': 10.5, 'font-style': 'italic' }, g);
        n.textContent = short[b] || links.get(b).label;
        g.addEventListener('click', () => select(b));
        if (on && a && a.gate != null) {
          const p = ANCHOR.get(a.gate);
          const col = left ? '#cdd8ff' : '#ffe2b4';
          el('circle', { cx: p.x, cy: p.y, r: 11, fill: col, 'fill-opacity': 0.12, class: 'breathe' }, svg);
          el('circle', { cx: p.x, cy: p.y, r: 4.2, fill: col, 'data-lit': side }, svg);
          if (layout.phone) { const c0 = CENTERS[centerOf(a.gate)]; const lt = el('text', { x: p.x + (p.x < c0.x ? -10 : 10), y: p.y + 5, 'text-anchor': p.x < c0.x ? 'end' : 'start', 'font-family': 'Ysabeau', 'font-size': 17, fill: col }, svg); lt.textContent = `${a.gate}${a.line != null ? `.${a.line}` : ''}`; }
        }
      }
    });
    if (layout.phone) return;
    const tops = el('g', { 'font-family': 'Ysabeau SC', 'font-size': 11, 'letter-spacing': 1.6 }, svg);
    const t1 = el('text', { x: 6, y: 66, fill: 'rgb(205 216 255 / 0.7)' }, tops); t1.textContent = 'design';
    const t2 = el('text', { x: 514, y: 66, fill: 'rgb(255 226 180 / 0.72)', 'text-anchor': 'end' }, tops); t2.textContent = 'personality';
  }

  // ---------- Jyotish ----------
  const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
  const SOUTH = { pisces: [0, 0], aries: [1, 0], taurus: [2, 0], gemini: [3, 0], cancer: [3, 1], leo: [3, 2], virgo: [3, 3], libra: [2, 3], scorpio: [1, 3], sagittarius: [0, 3], capricorn: [0, 2], aquarius: [0, 1] };
  const NORTH = [[240, 120], [120, 40], [40, 120], [120, 240], [40, 360], [120, 440], [240, 360], [360, 440], [440, 360], [360, 240], [440, 120], [360, 40]];
  const NORTH_NUM = [[240, 196], [120, 92], [92, 120], [196, 240], [92, 360], [120, 388], [240, 284], [360, 388], [388, 360], [284, 240], [388, 120], [360, 92]];
  const GLABEL = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
  const GBRIGHT = { sun: 4.2, moon: 4, venus: 3.4, jupiter: 3.2, mars: 2.8, mercury: 2.2, saturn: 2.4, rahu: 2, ketu: 2 };
  const GCOLOR = { sun: '#fff1cf', moon: '#fbf6e8', mars: '#ffb08a', mercury: '#e8e2d6', jupiter: '#fff4dc', venus: '#fffaf0', saturn: '#f3e2b0', rahu: '#b9b2c8', ketu: '#b9b2c8' };
  function signOf(gr) { return state.varga === 'd1' ? gr.sign : gr[state.varga]; }
  function drawRasi() {
    const svg = $('.rasi');
    svg.replaceChildren();
    const lagna = chart.jy.lagna;
    const lagnaSign = lagna ? (state.varga === 'd1' ? lagna.sign : lagna[state.varga]) : null;
    const selGraha = GRAHA_OF[state.body];
    const style = state.style === 'north' && lagnaSign ? 'north' : 'south';
    const bySign = new Map();
    for (const gr of chart.jy.grahas) { const s = signOf(gr); if (s) bySign.set(s, [...(bySign.get(s) || []), gr]); }
    const ink = 'rgb(241 234 217 / 0.34)';
    if (style === 'south') {
      const grid = el('g', { stroke: ink, fill: 'none' }, svg);
      el('rect', { x: 0.5, y: 0.5, width: 479, height: 479 }, grid);
      for (const v of [120, 240, 360]) { el('line', { x1: v, y1: 0, x2: v, y2: v === 240 ? 120 : 480 }, grid); el('line', { x1: v, y1: v === 240 ? 360 : 0, x2: v, y2: 480 }, grid); el('line', { x1: 0, y1: v, x2: v === 240 ? 120 : 480, y2: v }, grid); el('line', { x1: v === 240 ? 360 : 0, y1: v, x2: 480, y2: v }, grid); }
      el('rect', { x: 121, y: 121, width: 238, height: 238, fill: '#050507' }, svg);
      nakshatraRing(svg);
      const mid = el('g', { 'font-family': 'Ysabeau SC', 'font-size': 12, 'letter-spacing': 1.8, fill: 'rgb(241 234 217 / 0.5)', 'text-anchor': 'middle' }, svg);
      const c1 = el('text', { x: 240, y: 234 }, mid); c1.textContent = `${state.varga === 'd1' ? 'rasi' : state.varga === 'd9' ? 'navamsa' : 'dasamsa'} · ${state.varga}`;
      const c2 = el('text', { x: 240, y: 256, 'font-family': 'Ysabeau', 'font-style': 'italic', 'font-size': 15, 'letter-spacing': 0 }, mid); c2.textContent = 'south indian';
      for (const sign of SIGNS) {
        const [cx, cy] = SOUTH[sign]; const x = cx * 120, y = cy * 120;
        const has = (bySign.get(sign) || []).some((g) => g.graha === selGraha);
        if (has) el('rect', { x: x + 1, y: y + 1, width: 118, height: 118, fill: 'rgb(255 226 180 / 0.12)' }, svg);
        const sl = el('text', { x: x + 8, y: y + 17, 'font-family': 'Ysabeau SC', 'font-size': layout.phone ? 13 : 10.5, 'letter-spacing': 1.2, fill: 'rgb(241 234 217 / 0.45)' }, svg); sl.textContent = sign;
        if (sign === lagnaSign) { el('line', { x1: x + 112, y1: y + 6, x2: x + 112, y2: y + 114, stroke: '#ffe2b4', 'stroke-opacity': 0.8 }, svg); const al = el('text', { x: x + 106, y: y + 112, 'text-anchor': 'end', 'font-family': 'Ysabeau SC', 'font-size': 10.5, 'letter-spacing': 1.2, fill: 'rgb(255 226 180 / 0.8)' }, svg); al.textContent = 'asc'; }
        grahasIn(svg, bySign.get(sign) || [], x + 14, y + 38, selGraha);
      }
    } else {
      const g = el('g', { stroke: ink, fill: 'none' }, svg);
      el('rect', { x: 0.5, y: 0.5, width: 479, height: 479 }, g);
      el('path', { d: 'M0 0 L480 480 M480 0 L0 480 M240 0 L480 240 L240 480 L0 240Z' }, g);
      const li = SIGNS.indexOf(lagnaSign);
      for (let hse = 0; hse < 12; hse++) {
        const sign = SIGNS[(li + hse) % 12];
        const [nx, ny] = NORTH_NUM[hse];
        const n = el('text', { x: nx, y: ny + 4, 'text-anchor': 'middle', 'font-family': 'Ysabeau', 'font-size': 12, fill: hse === 0 ? 'rgb(255 226 180 / 0.85)' : 'rgb(241 234 217 / 0.45)' }, svg); n.textContent = (li + hse) % 12 + 1;
        const list = bySign.get(sign) || [];
        const [cx, cy] = NORTH[hse];
        grahasIn(svg, list, cx - 30, cy - (list.length - 1) * 9 + 4, selGraha);
      }
      const al = el('text', { x: 240, y: 70, 'text-anchor': 'middle', 'font-family': 'Ysabeau SC', 'font-size': 10.5, 'letter-spacing': 1.2, fill: 'rgb(255 226 180 / 0.8)' }, svg); al.textContent = 'asc';
    }
    if (state.style === 'north' && !lagnaSign) {
      const note = el('text', { x: 240, y: 300, 'text-anchor': 'middle', 'font-family': 'Ysabeau', 'font-style': 'italic', 'font-size': 14, fill: 'rgb(241 234 217 / 0.7)' }, svg);
      note.textContent = 'The North Indian chart starts from the ascendant,';
      const n2 = el('text', { x: 240, y: 320, 'text-anchor': 'middle', 'font-family': 'Ysabeau', 'font-style': 'italic', 'font-size': 14, fill: 'rgb(241 234 217 / 0.7)' }, svg); n2.textContent = 'which needs an exact birth time.';
    }
  }
  function grahasIn(svg, list, x, y, sel) {
    list.forEach((gr, i) => {
      const on = gr.graha === sel;
      const yy = y + i * (layout.phone ? 22 : 18);
      if (on) el('circle', { cx: x, cy: yy - 4, r: 8, fill: 'none', stroke: '#ffe2b4', 'stroke-width': 1.2, class: 'breathe' }, svg);
      el('circle', { cx: x, cy: yy - 4, r: GBRIGHT[gr.graha] * (on ? 1.15 : 0.85), fill: GCOLOR[gr.graha], 'data-lit': on ? 'jy' : null }, svg);
      const t = el('text', { x: x + 12, y: yy, 'font-family': 'Ysabeau', 'font-style': 'italic', 'font-size': layout.phone ? 18 : 14.5, fill: on ? '#ffe2b4' : 'rgb(241 234 217 / 0.82)', style: 'cursor:pointer' }, svg);
      t.textContent = GLABEL[gr.graha] + (gr.retrograde ? ' (r)' : '');
      t.addEventListener('click', () => select(Object.keys(GRAHA_OF).find((k) => GRAHA_OF[k] === gr.graha)));
    });
    for (const n of svg.querySelectorAll('[data-lit="null"]')) n.removeAttribute('data-lit');
  }
  function nakshatraRing(svg) {
    if (state.varga !== 'd1') return;
    const edges = { pisces: [[0, 0, 120, 0], [0, 120, 0, 0]], aries: [[120, 0, 240, 0]], taurus: [[240, 0, 360, 0]], gemini: [[360, 0, 480, 0], [480, 0, 480, 120]], cancer: [[480, 120, 480, 240]], leo: [[480, 240, 480, 360]], virgo: [[480, 360, 480, 480], [480, 480, 360, 480]], libra: [[360, 480, 240, 480]], scorpio: [[240, 480, 120, 480]], sagittarius: [[120, 480, 0, 480], [0, 480, 0, 360]], capricorn: [[0, 360, 0, 240]], aquarius: [[0, 240, 0, 120]] };
    const at = (lon) => {
      const sign = SIGNS[Math.floor(lon / 30) % 12], f = (lon % 30) / 30, segs = edges[sign];
      const tot = segs.length; const k = Math.min(tot - 1, Math.floor(f * tot)); const local = f * tot - k; const [x1, y1, x2, y2] = segs[k];
      return { x: x1 + (x2 - x1) * local, y: y1 + (y2 - y1) * local, nx: y1 === y2 ? 0 : x1 === 0 ? -1 : 1, ny: y1 === y2 ? (y1 === 0 ? -1 : 1) : 0 };
    };
    const ticks = el('g', { stroke: 'rgb(241 234 217 / 0.4)' }, svg);
    for (let i = 0; i < 27; i++) { const p = at(i * (360 / 27)); el('line', { x1: p.x, y1: p.y, x2: p.x - p.nx * 6, y2: p.y - p.ny * 6 }, ticks); }
    const gr = chart.jy.grahas.find((x) => x.graha === (GRAHA_OF[state.body] || 'moon')) || chart.jy.grahas.find((x) => x.graha === 'moon');
    if (!gr || gr.lon == null) return;
    const n = Math.floor(gr.lon / (360 / 27));
    let d = '';
    for (let s = 0; s <= 24; s++) { const p = at(Math.min(359.99, n * (360 / 27) + (s / 24) * (360 / 27))); d += `${s ? 'L' : 'M'}${(p.x - p.nx * 3).toFixed(1)} ${(p.y - p.ny * 3).toFixed(1)}`; }
    el('path', { d, fill: 'none', stroke: '#ffe2b4', 'stroke-width': 2 }, svg);
  }

  // ---------- BaZi ----------
  const ANIMAL = (b) => b.animal ? b.animal.toLowerCase() : '';
  function drawBazi() {
    const wrapEl = $('.pillars');
    wrapEl.replaceChildren();
    const sunLit = links.get(state.body).factKeys.bazi.includes('bz.month');
    for (const name of ['hour', 'day', 'month', 'year']) {
      const p = chart.bz.pillars[name];
      const card = h('div', `pillar${name === 'day' ? ' master' : ''}${name === 'month' && sunLit ? ' on' : ''}${p ? '' : ' missing'}`);
      if (name === 'month' && sunLit) card.setAttribute('data-lit', 'bz');
      if (!p) { card.innerHTML = `<div class="col">${name}</div><div class="hz">needs an exact birth time</div>`; wrapEl.appendChild(card); continue; }
      card.innerHTML = `<div class="col">${name}</div><div class="god">${name === 'day' ? 'day master' : p.tenGod ? p.tenGod.english.toLowerCase() : ''}</div><div class="hz">${p.stem.han}<br>${p.branch.han}</div><div class="gl">${p.stem.pinyin} ${p.branch.pinyin}<br>${p.element} · ${ANIMAL(p.branch)}</div><div class="hidden">${p.hidden.map((x) => `<span>${x.stem.han}</span>`).join('')}</div>`;
      wrapEl.appendChild(card);
    }
    const bal = $('.balance');
    bal.replaceChildren();
    const els = ['wood', 'fire', 'earth', 'metal', 'water'];
    const w = chart.bz.balance.weights, max = Math.max(...Object.values(w));
    const df = el('defs', {}, bal);
    const rg = el('radialGradient', { id: 'el' }, df);
    el('stop', { offset: 0, 'stop-color': '#ffe2b4', 'stop-opacity': 0.9 }, rg); el('stop', { offset: 0.35, 'stop-color': '#ffe2b4', 'stop-opacity': 0.35 }, rg); el('stop', { offset: 1, 'stop-color': '#ffe2b4', 'stop-opacity': 0 }, rg);
    const cap0 = el('text', { x: 0, y: 12, 'font-family': 'Ysabeau SC', 'font-size': 12, 'letter-spacing': 1.8, fill: 'rgb(241 234 217 / 0.58)' }, bal); cap0.textContent = 'element balance';
    els.forEach((e, i) => {
      const x = 44 + i * 88, y = 58, v = w[e], k = v / max;
      if (v === 0) el('circle', { cx: x, cy: y, r: 6, fill: 'none', stroke: 'rgb(241 234 217 / 0.4)', 'stroke-dasharray': '2 2.5' }, bal);
      else { el('circle', { cx: x, cy: y, r: 10 + k * 22, fill: 'url(#el)', opacity: 0.4 + k * 0.6 }, bal); el('circle', { cx: x, cy: y, r: 2 + k * 2.5, fill: '#fff4dc' }, bal); }
      const t = el('text', { x, y: 102, 'text-anchor': 'middle', 'font-family': 'Ysabeau', 'font-size': 15, fill: 'rgb(241 234 217 / 0.82)' }, bal); t.textContent = `${e} ${v}`;
      if (e === chart.bz.balance.favorable) { const f = el('text', { x, y: 118, 'text-anchor': 'middle', 'font-family': 'Ysabeau SC', 'font-size': 11, 'letter-spacing': 1.4, fill: 'rgb(255 226 180 / 0.8)' }, bal); f.textContent = 'favorable'; }
    });
    const luck = $('.luck');
    luck.replaceChildren();
    if (!chart.bz.luck) return;
    const L = chart.bz.luck.pillars, y0 = 1990, y1 = 2096, X = (yr) => 14 + ((yr - y0) / (y1 - y0)) * 400;
    const cap1 = el('text', { x: 0, y: 12, 'font-family': 'Ysabeau SC', 'font-size': 12, 'letter-spacing': 1.8, fill: 'rgb(241 234 217 / 0.58)' }, luck); cap1.textContent = 'luck pillars';
    el('line', { x1: X(1990), y1: 64, x2: X(2096), y2: 64, stroke: 'rgb(241 234 217 / 0.3)' }, luck);
    const nowYr = 2026.96;
    L.forEach((p) => {
      const a = new Date(p.startUtc).getUTCFullYear() + new Date(p.startUtc).getUTCMonth() / 12, b = a + 10;
      const on = nowYr >= a && nowYr < b;
      el('line', { x1: X(a), y1: 58, x2: X(a), y2: 70, stroke: 'rgb(241 234 217 / 0.45)' }, luck);
      if (on) el('line', { x1: X(a), y1: 64, x2: X(b), y2: 64, stroke: '#ffe2b4', 'stroke-width': 2 }, luck);
      const t = el('text', { x: (X(a) + X(b)) / 2, y: 48, 'text-anchor': 'middle', 'font-family': 'Noto Serif SC', 'font-size': 15, fill: on ? '#ffe2b4' : 'rgb(241 234 217 / 0.7)' }, luck); t.textContent = p.stem.han + p.branch.han;
      const yl = el('text', { x: X(a), y: 88, 'text-anchor': 'middle', 'font-family': 'Ysabeau', 'font-size': 11.5, fill: 'rgb(241 234 217 / 0.5)' }, luck); yl.textContent = Math.floor(a);
    });
    el('circle', { cx: X(nowYr), cy: 64, r: 4, fill: '#ffe2b4' }, luck);
    const nl = el('text', { x: X(nowYr), y: 106, 'text-anchor': 'middle', 'font-family': 'Ysabeau SC', 'font-size': 11, 'letter-spacing': 1.4, fill: 'rgb(255 226 180 / 0.8)' }, luck); nl.textContent = 'now';
  }

  // ---------- facts ----------
  const FOLD = {
    'human-design': [['centers and channels', (f) => /^hd\.(center|channel)/.test(f.key)], ['all 26 activations', (f) => /^hd\.(personality|design)\./.test(f.key)]],
    bazi: [['clashes', (f) => f.key.startsWith('bz.clash')], ['luck pillars, one by one', (f) => /^bz\.luck\./.test(f.key)]],
  };
  function factRow(f) {
    const d = h('div', 'f');
    d.dataset.key = f.key;
    if (f.key.startsWith('hd.design.')) d.classList.add('design');
    const value = f.value ? `<div class="v">${hanWrap(f.value)}</div>${f.detail ? `<div class="det">${f.detail}</div>` : ''}${f.holds ? `<div class="holds">${f.holds}</div>` : ''}` : `<div class="dep">${f.variation}</div>`;
    const what = C.whatThisIs[f.kind];
    d.innerHTML = `<dt>${f.label}</dt><dd>${value}<div class="row">${f.ids.length ? `<span class="c">⟦${f.ids[0]}⟧</span>` : ''}${what ? '<button class="what quiet" type="button">What is this?</button>' : ''}</div></dd>`;
    const btn = d.querySelector('.what');
    if (btn) btn.addEventListener('click', () => { const row = d.querySelector('.row'); const ex = row.querySelector('.wline'); if (ex) ex.remove(); else row.appendChild(h('span', 'wline', what)); });
    return d;
  }
  function drawFacts() {
    for (const box of document.querySelectorAll('.facts')) {
      const system = box.dataset.system;
      const group = system === 'jyotish' ? chart.facts.find((g) => g.system === (state.varga === 'd1' ? 'jyotish' : `jyotish-${state.varga}`)) : chart.facts.find((g) => g.system === system);
      box.replaceChildren();
      const folds = FOLD[system] || [];
      const main = h('dl', 'fgroup');
      const rest = folds.map(([title]) => { const det = h('details', 'fgroup'); det.appendChild(h('summary', '', title)); det.appendChild(h('dl', '')); return det; });
      for (const f of group.facts) {
        const i = folds.findIndex(([, test]) => test(f));
        (i < 0 ? main : rest[i].querySelector('dl')).appendChild(factRow(f));
      }
      box.appendChild(main);
      rest.forEach((r) => box.appendChild(r));
    }
    const hdTop = [facts.get('hd.type'), facts.get('hd.authority'), facts.get('hd.profile')];
    $('.hd-meta').textContent = hdTop.every((f) => !f.value) ? 'type, authority and profile depend on your birth time' : hdTop.map((f) => f.value ?? 'depends on your birth time').join(' · ');
    const asc = facts.get('jy.ascendant');
    $('.jy-meta').textContent = asc.value ? `${asc.value.split(' · ')[0]} rising · lahiri` : 'ascendant needs an exact time · lahiri';
    const dm = facts.get('bz.day-master');
    $('.bz-meta').textContent = dm.value ? `day master ${dm.value} · ${facts.get('bz.strength').value}` : '';
    lightFacts();
  }
  function lightFacts() {
    const keys = new Set(Object.values(links.get(state.body).factKeys).flat());
    for (const row of document.querySelectorAll('.f')) row.classList.toggle('on', keys.has(row.dataset.key));
  }

  // ---------- conventions ----------
  function drawConventions() {
    const grid = $('.conv-grid');
    grid.replaceChildren();
    const sys = { jyotish: 'Jyotish', humanDesign: 'Human Design', bazi: 'BaZi' };
    for (const ch of chart.choices) {
      const row = h('div', 'conv-row');
      row.appendChild(h('div', 'conv-label', `${ch.label.replace(/ \(.*\)$/, '')}<small>${sys[ch.system]}</small>`));
      const opts = h('div', 'opts');
      opts.setAttribute('role', 'radiogroup');
      for (const o of ch.options) {
        const b = h('button', 'opt', `${o.label}${o.value === ch.current && ch.isDefault ? '<span class="dflt">default</span>' : ''}`);
        b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(o.value === ch.current));
        b.addEventListener('click', () => { for (const x of opts.children) x.setAttribute('aria-checked', String(x === b)); $('.conv-text').textContent = `${chart.conventions} · changed from default`; });
        opts.appendChild(b);
      }
      row.appendChild(opts);
      grid.appendChild(row);
    }
  }

  // ---------- band and threads ----------
  function drawBand() {
    const svg = $('.band-svg'), W = layout.W, g0 = parseFloat(getComputedStyle(document.querySelector('.who')).left) || 20;
    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${W} 56`);
    const x0 = layout.phone ? 120 : 260, x1 = W - g0;
    el('line', { x1: x0, y1: 28, x2: x1, y2: 28, stroke: '#ffe2b4', 'stroke-opacity': 0.4 }, svg);
    for (const b of BODIES) {
      const lon = b === 'earth' ? (C.lons.sun + 180) % 360 : C.lons[b];
      const x = x0 + (lon / 360) * (x1 - x0), on = b === state.body;
      const dot = el('circle', { cx: x, cy: 28, r: on ? 4 : 2.4, fill: on ? '#ffe2b4' : 'rgb(241 234 217 / 0.7)', style: 'cursor:pointer' }, svg);
      dot.addEventListener('click', () => select(b));
      if (on) { el('circle', { cx: x, cy: 28, r: 9, fill: 'none', stroke: '#ffe2b4', 'stroke-width': 1.2 }, svg); layout.bandX = x; }
    }
    $('.band-name').textContent = `the ${links.get(state.body).label}`.replace('the Earth', 'Earth');
  }
  let raf = 0;
  function threads() {
    raf = 0;
    const svg = $('.threads');
    svg.replaceChildren();
    if (state.failed) return;
    const vw = innerWidth, vh = innerHeight;
    svg.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
    const hero = $('.hero').getBoundingClientRect();
    const band = $('.band');
    band.classList.toggle('show', hero.bottom < 40);
    let target;
    if (hero.bottom > 60 && marker) target = { x: hero.left + marker.x, y: hero.top + marker.y };
    else if (band.classList.contains('show') && layout.bandX != null) target = { x: layout.bandX, y: 37 };
    if (!target) return;
    const sources = [];
    const firstR = document.querySelector('.r'); const firstTop = firstR ? firstR.getBoundingClientRect().top : null;
    for (const r of document.querySelectorAll('.r')) { const b = r.getBoundingClientRect(); if (r.querySelector('.none')) continue; sources.push({ x: b.left, y: b.top, strong: true }); }
    for (const n of document.querySelectorAll('[data-lit]')) { const b = n.getBoundingClientRect(); if (b.bottom < 60 || b.top > vh) continue; sources.push({ x: b.left + b.width / 2, y: b.top + (n.classList.contains('pillar') ? 0 : b.height / 2), strong: false }); }
    for (const s of sources) {
      if (s.y < target.y + 8 || s.y > vh + 40) continue;
      const k = Math.max(40, (s.y - target.y) * 0.5);
      let d = `M${s.x.toFixed(1)} ${s.y.toFixed(1)} C${s.x.toFixed(1)} ${(s.y - k).toFixed(1)}, ${target.x.toFixed(1)} ${(target.y + k).toFixed(1)}, ${target.x.toFixed(1)} ${target.y.toFixed(1)}`;
      if (layout.phone && s.strong && firstTop != null && s.y > firstTop + 4) {
        const lx = s.x - 11, top = firstTop, kk = Math.max(30, (top - target.y) * 0.5);
        d = `M${s.x} ${s.y} Q${lx} ${s.y} ${lx} ${s.y - 12} L${lx} ${top + 14} Q${lx} ${top} ${s.x} ${top} C${s.x} ${top - kk}, ${target.x} ${target.y + kk}, ${target.x} ${target.y}`;
      }
      const path = el('path', { d, fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': s.strong ? 0.8 : 0.42, 'stroke-width': 1 }, svg);
      el('circle', { cx: s.x, cy: s.y, r: 3.2, fill: '#ffe2b4' }, svg);
      el('circle', { cx: s.x, cy: s.y, r: 9, fill: 'none', stroke: '#ffe2b4', 'stroke-opacity': 0.25 }, svg);
      if (!state.still && s.strong) { const dot = el('circle', { r: 2, fill: '#ffe2b4' }, svg); const am = el('animateMotion', { dur: '3.6s', repeatCount: 'indefinite', path: d }, dot); void am; void path; }
    }
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(threads); };

  // ---------- wiring ----------
  function select(b) {
    if (!b || !links.has(b)) return;
    state.body = b;
    const u = new URL(location.href); u.searchParams.set('body', b); history.replaceState(null, '', u);
    renderLit();
  }
  function renderLit() {
    frame(); $('.conv-text').textContent = convShort(); drawSky(); readings(); bodyRow(); drawBodygraph(); drawRasi(); drawBazi(); lightFacts(); drawBand(); schedule();
  }
  for (const b of document.querySelectorAll('[data-varga]')) {
    b.setAttribute('aria-pressed', String(b.dataset.varga === state.varga));
    b.addEventListener('click', () => { state.varga = b.dataset.varga; for (const x of document.querySelectorAll('[data-varga]')) x.setAttribute('aria-pressed', String(x === b)); drawRasi(); drawFacts(); schedule(); });
  }
  for (const b of document.querySelectorAll('[data-style]')) {
    b.setAttribute('aria-pressed', String(b.dataset.style === state.style));
    b.addEventListener('click', () => { state.style = b.dataset.style; for (const x of document.querySelectorAll('[data-style]')) x.setAttribute('aria-pressed', String(x === b)); drawRasi(); schedule(); });
  }
  $('.failed .ember').addEventListener('click', () => { const u = new URL(location.href); u.searchParams.delete('failed'); location.href = u; });
  nowStrip(); drawFacts(); drawConventions(); renderLit();
  if (!state.still) {
    for (const f of document.querySelectorAll('.fig')) f.classList.add('gather');
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { threshold: 0.2 });
    for (const f of document.querySelectorAll('.fig')) io.observe(f);
  }
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', () => { renderLit(); });
  document.fonts?.ready.then(() => renderLit());
})();
