// Mockups of the own-key path on /reading (phase 3b Part 2). The reading streamed in is the real Opus 5.5 eval reading
// from ../3b-reading/data.js; providers, models and problems' words are the real ones in apps/web/src/lib/reading/own-key.
(() => {
  const D = window.READING;
  const SVG = 'http://www.w3.org/2000/svg';
  const q = new URLSearchParams(location.search);
  const state = q.get('state') ?? 'menu';
  const still = q.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  function h(tag, attrs = {}, kids = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of [].concat(kids)) if (kid) node.append(kid);
    return node;
  }
  /** Appends the parts there are: a state leaves some out. */
  const add = (node, ...kids) => {
    for (const kid of kids.flat()) if (kid) node.append(kid);
    return node;
  };
  function s(tag, attrs = {}, kids = []) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    for (const kid of [].concat(kids)) node.append(kid);
    return node;
  }
  const MARKS = {
    hd: (a) => s('path', { d: 'M0 -4.5 L4.7 3.3 H-4.7Z', ...a }),
    jy: (a) => s('path', { d: 'M0 -4.5 L4.5 0 L0 4.5 L-4.5 0Z', ...a }),
    bz: (a) => s('rect', { x: -2, y: -4.6, width: 4, height: 9.2, rx: 1.4, ...a }),
    sky: (a) => s('circle', { r: 3, ...a }),
  };
  const tradOf = (id) => (id.split(':')[0] in MARKS ? id.split(':')[0] : 'sky');
  const mark = (trad) =>
    s('svg', { class: 'mk', viewBox: '-7 -7 14 14', width: 14, height: 14, 'aria-hidden': 'true' }, [
      s('circle', { class: 'halo', r: 7 }),
      MARKS[trad]({ class: 'shape' }),
    ]);
  const arrow = () => {
    const svg = s('svg', { width: 20, height: 14, viewBox: '0 0 20 14', 'aria-hidden': 'true' });
    svg.append(s('path', { d: 'M1 7h16M12 2l5 5-5 5', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 }));
    return svg;
  };
  const out = () => {
    const svg = s('svg', { width: 11, height: 11, viewBox: '0 0 11 11', 'aria-hidden': 'true' });
    svg.append(s('path', { d: 'M3 1h7v7M10 1 1 10', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.2 }));
    return svg;
  };

  // The presets, as apps/web/src/lib/reading/own-key/presets.ts has them.
  const HOSTED = [
    ['anthropic', 'Anthropic', 'platform.claude.com/keys/api-keys'],
    ['openai', 'OpenAI', 'platform.openai.com/api-keys'],
    ['openrouter', 'OpenRouter', 'openrouter.ai/keys'],
    ['deepseek', 'DeepSeek', 'platform.deepseek.com/api_keys'],
    ['gemini', 'Gemini', 'aistudio.google.com/apikey'],
    ['mistral', 'Mistral', 'console.mistral.ai/api-keys'],
    ['groq', 'Groq', 'console.groq.com/keys'],
    ['xai', 'xAI', 'console.x.ai/team/default/api-keys'],
  ];
  const LOCAL = [
    ['ollama', 'Ollama'],
    ['lmstudio', 'LM Studio'],
  ];
  const MODELS = {
    recommended: [
      ['claude-opus-5-5', 'Claude Opus 5.5', 'the model these readings were tuned on'],
      ['claude-sonnet-5-5', 'Claude Sonnet 5.5', 'tuned on too; quicker, and costs less'],
    ],
    rest: ['Claude Fable 5.2', 'Claude Haiku 5.5', 'Claude Opus 4.8', 'Claude Opus 5', 'Claude Opus 5.6', 'Claude Sonnet 5', 'Claude Sonnet 5.6'],
  };

  const book = document.querySelector('.leaf');
  const contents = document.querySelector('.contents');
  const caption = document.querySelector('.state-name');

  // ---------- The menu's foot: the two paths ----------

  function menuHead() {
    return [
      h('h1', { text: 'A new reading' }),
      h('p', { class: 'sub', text: 'Every reading begins with who you are, and where the three traditions agree and pull apart.' }),
      h('p', { class: 'chosen-line' }, [
        'The core, your gifts and the year ahead · in a gentle voice',
        h('a', { class: 'quiet', href: '../3b-reading/reading.html?state=new', text: 'change' }),
      ]),
    ];
  }

  function chatPath(leading) {
    return h('section', { class: 'take', 'aria-labelledby': 'take-label' }, [
      h('p', { class: 'label-caps', id: 'take-label', text: 'Take it to a chat' }),
      h('p', { class: 'data-note', text: 'Nothing leaves this device until you paste it.' }),
      h('div', { class: 'actions' }, [
        leading
          ? h('button', { class: 'go', type: 'button' }, ['Copy prompt', arrow()])
          : h('button', { class: 'quiet-button', type: 'button', text: 'Copy prompt' }),
        h('span', { class: 'chats' }, [
          ...['ChatGPT', 'Claude', 'Gemini'].map((name) => h('a', { class: 'quiet', href: '#' }, [name, out()])),
          h('button', { class: 'quiet-button', type: 'button', text: 'Download' }),
        ]),
      ]),
    ]);
  }

  function providerRow(chosen) {
    const choice = ([id, name]) =>
      h('li', {}, [
        h('button', {
          type: 'button',
          'aria-pressed': String(id === chosen),
          text: name,
          onclick: () => go(id === 'openrouter' ? 'openrouter' : id === 'ollama' ? 'local' : 'pick'),
        }),
      ]);
    return [
      h('ul', { class: 'providers', 'aria-label': 'Providers' }, HOSTED.map(choice)),
      h('div', { class: 'providers-local' }, [
        h('span', { class: 'label-caps', text: 'On this computer' }),
        h('ul', { class: 'providers', 'aria-label': 'Servers on this computer' }, LOCAL.map(choice)),
      ]),
    ];
  }

  function dataNote(name, local = false) {
    return local
      ? h('p', { class: 'data-note' }, ['Your browser sends the prompt straight to ', h('b', { text: name }), ', on this computer. Nothing leaves it.'])
      : h('p', { class: 'data-note' }, [
          'Your browser sends the prompt straight to ',
          h('b', { text: name }),
          '. yuhd’s server never sees your key or your chart.',
        ]);
  }

  function rememberBox(ticked) {
    return [
      h('div', { class: 'remember', role: 'checkbox', 'aria-checked': String(ticked), tabindex: 0 }, [h('span', { class: 'box' }), 'Remember on this device']),
      ticked
        ? h('p', {
            class: 'warning',
            text: 'Kept in this browser until you forget it. Anyone using this browser can use it, and any script running on this site could read it; the only script yuhd.com doesn’t serve itself is its own page counter, Umami.',
          })
        : null,
    ];
  }

  function modelList() {
    const option = ([, name, why], selected) => h('li', { role: 'option', 'aria-selected': String(selected) }, [name, why ? h('span', { text: why }) : null]);
    return h('ul', { class: 'models', role: 'listbox', 'aria-label': 'Models this key can use' }, [
      h('li', { role: 'presentation' }, [h('span', { class: 'label-caps', text: 'Recommended' })]),
      ...MODELS.recommended.map((m, i) => option(m, i === 0)),
      h('li', { role: 'presentation' }, [h('span', { class: 'label-caps', text: 'Everything else this key can use' })]),
      ...MODELS.rest.map((name) => option(['', name, ''], false)),
    ]);
  }

  function ownPath({ chosen = 'anthropic', key = '', remember = false, models = false, problem = null, folded = false, leading = false }) {
    const [, name, keyPage] = HOSTED.find(([id]) => id === chosen) ?? ['', 'Anthropic', ''];
    const section = h('section', { class: 'path', 'aria-labelledby': 'own-label' });
    if (leading) {
      add(
        section,
        h('p', { class: 'label-caps', id: 'own-label', text: 'Write it with your key' }),
        h('p', { class: 'chosen-line' }, [`${name} · Claude Opus 5.5`, h('a', { class: 'quiet', href: '?state=remember', text: 'change' })]),
        dataNote(name),
        h('div', { class: 'actions' }, [h('button', { class: 'go', type: 'button', onclick: () => go('writing') }, ['Write my reading', arrow()])]),
        h('p', { class: 'held' }, [
          remember ? 'Your key is remembered on this device.' : 'Your key is held for this visit only.',
          h('a', { class: 'quiet', href: '#', text: 'Forget it' }),
        ]),
      );
      return section;
    }
    add(section, h('p', { class: 'label-caps', id: 'own-label', text: 'Or write it with your own key' }), ...providerRow(folded ? null : chosen));
    if (folded) return section;
    add(section, dataNote(name));
    const fields = h('div', { class: 'own-fields' });
    add(
      fields,
      h('label', { class: 'field' }, [
        h('span', { class: 'label-caps', text: `Your ${name} key` }),
        h('span', { class: 'key-row' }, [
          h('input', {
            class: `line-input${problem === 'key' ? ' wrong' : ''}`,
            type: 'password',
            autocomplete: 'off',
            spellcheck: 'false',
            value: key,
            placeholder: 'Paste it here',
          }),
          h('a', { class: 'quiet', href: `https://${keyPage}`, target: '_blank', rel: 'noopener' }, [`Make one at ${keyPage.split('/')[0]}`, out()]),
        ]),
      ]),
      ...rememberBox(remember),
      h('div', { class: 'model-row' }, [
        h('span', { class: 'label-caps', text: 'Model' }),
        key
          ? h('button', { class: 'model-button', type: 'button', 'aria-expanded': String(models), onclick: () => go(models ? 'remember' : 'models') }, [
              'Claude Opus 5.5',
              h('span', { 'aria-hidden': 'true', text: models ? '▴' : '▾' }),
            ])
          : h('button', { class: 'model-button', type: 'button', disabled: true, text: 'Paste a key to see its models' }),
      ]),
      models ? modelList() : null,
      h('div', { class: 'write-row' }, [
        key
          ? h('button', { class: 'go', type: 'button', onclick: () => go('writing') }, ['Write my reading', arrow()])
          : h('button', { class: 'quiet-button', type: 'button', disabled: true, text: 'Write my reading' }),
      ]),
    );
    add(section, fields);
    return section;
  }

  function openRouterPath() {
    const section = h('section', { class: 'path', 'aria-labelledby': 'own-label' }, [
      h('p', { class: 'label-caps', id: 'own-label', text: 'Or write it with your own key' }),
      ...providerRow('openrouter'),
      dataNote('OpenRouter'),
    ]);
    section.append(
      h('div', { class: 'own-fields' }, [
        h('div', { class: 'actions' }, [
          h('button', { class: 'quiet-button', type: 'button' }, ['Connect OpenRouter']),
          h('span', { class: 'note', text: 'Sign in there and come back with a key: nothing to copy. It starts with a $5 spending cap, which you can change on OpenRouter’s page.' }),
        ]),
        h('label', { class: 'field', style: 'margin-top:26px' }, [
          h('span', { class: 'label-caps', text: 'Or paste an OpenRouter key' }),
          h('span', { class: 'key-row' }, [
            h('input', { class: 'line-input', type: 'password', placeholder: 'Paste it here' }),
            h('a', { class: 'quiet', href: 'https://openrouter.ai/keys', target: '_blank', rel: 'noopener' }, ['Make one at openrouter.ai', out()]),
          ]),
        ]),
      ]),
    );
    return section;
  }

  function localPath() {
    return h('section', { class: 'path', 'aria-labelledby': 'own-label' }, [
      h('p', { class: 'label-caps', id: 'own-label', text: 'Or write it with your own key' }),
      ...providerRow('ollama'),
      dataNote('Ollama', true),
      h('div', { class: 'own-fields' }, [
        h('p', { class: 'note' }, [
          'Start Ollama with ',
          h('span', { class: 'cmd', text: 'OLLAMA_ORIGINS=https://yuhd.com' }),
          ' and ',
          h('span', { class: 'cmd', text: 'OLLAMA_CONTEXT_LENGTH=16384' }),
          ' set. Your browser may ask to let this site reach apps on this computer: allow it. Safari can’t reach them at all; use another browser for Ollama.',
        ]),
        h('div', { class: 'model-row' }, [
          h('span', { class: 'label-caps', text: 'Model' }),
          h('button', { class: 'model-button', type: 'button' }, ['llama3.3:70b', h('span', { 'aria-hidden': 'true', text: '▾' })]),
        ]),
        h('div', { class: 'write-row' }, [h('button', { class: 'quiet-button', type: 'button', text: 'Write my reading' })]),
      ]),
    ]);
  }

  // ---------- The book, filling ----------

  const READING = D.readings.opus.text;
  /** The reading's pages so far, from its text so far: a title, then one page per "##" section. */
  function pagesOf(text) {
    const pages = [];
    let title = '';
    for (const block of text.split(/\n\n+/)) {
      if (block.startsWith('# ')) title = block.slice(2);
      else if (block.startsWith('## ')) pages.push({ title: block.slice(3), blocks: [] });
      else if (pages.length) pages.at(-1).blocks.push(block);
    }
    return { title, pages };
  }
  /** One paragraph so far: bold, and each complete tag as its tradition's mark; a half-written tag is not shown yet. */
  function paragraph(text, fresh) {
    const p = h('p');
    const shown = text.replace(/⟦[^⟧]*$/, '');
    for (const part of shown.split(/(⟦[^⟦⟧]*⟧|\*\*[^*]+\*\*)/)) {
      if (!part) continue;
      if (part.startsWith('⟦')) {
        const id = part.slice(1, -1);
        const point = h('button', { class: `pt${fresh.has(id) ? ' arriving' : ''}`, type: 'button', 'aria-label': id });
        point.append(mark(tradOf(id)));
        p.append(point);
      } else if (part.startsWith('**')) p.append(h('b', { text: part.slice(2, -2) }));
      else p.append(part.replace(/ +$/, ' '));
    }
    return p;
  }
  const PLANNED = ['The core', 'Your gifts', 'The year ahead', 'Then and now'];

  function drawContents(pagesSoFar, current, extra = []) {
    const list = h('ol', { class: 'sections' });
    PLANNED.forEach((name, i) => {
      const arrived = i < pagesSoFar;
      const item = h('li', { class: arrived ? '' : 'coming' }, [h('button', { type: 'button', 'aria-current': i === current ? 'page' : null, class: arrived && i < current ? 'read' : null, text: name })]);
      list.append(item);
    });
    for (const name of extra) list.append(h('li', {}, [h('button', { type: 'button', 'aria-current': 'page', text: name })]));
    contents.replaceChildren(
      h('a', { class: 'new quiet', href: '?state=menu' }, ['A new reading']),
      list,
      h('p', { class: 'label-caps earlier-title', text: 'Earlier readings' }),
      h('ul', { class: 'earlier' }, [h('li', {}, ['The Deer Who Builds a House', h('span', { text: 'kept December 22' })])]),
    );
  }

  function menuContents() {
    contents.replaceChildren(
      h('ol', { class: 'sections' }, [h('li', {}, [h('button', { type: 'button', 'aria-current': 'page', text: 'A new reading' })])]),
      h('p', { class: 'label-caps earlier-title', text: 'Earlier readings' }),
      h('ul', { class: 'earlier' }, [h('li', {}, ['The Deer Who Builds a House', h('span', { text: 'kept December 22' })])]),
    );
  }

  /** The page being written: the title, the newest section with its words so far and the writing point. */
  function writtenPage(text, fresh, { live = true } = {}) {
    const { title, pages } = pagesOf(text);
    const page = pages.at(-1);
    const nodes = [h('h1', { text: title || 'Your reading' })];
    nodes.push(
      live
        ? h('p', { class: 'sub writing-sub', text: 'Being written by Claude Opus 5.5, with your Anthropic key.' })
        : h('p', { class: 'sub', text: 'A gentle reading of Tokyo test’s birth moment, written by Claude Opus 5.5 with your key.' }),
    );
    if (page) {
      nodes.push(h('h2', { text: page.title }));
      const prose = h('div', { class: 'prose' });
      page.blocks.forEach((block, i) => {
        const p = paragraph(block, fresh);
        if (live && i === page.blocks.length - 1) p.append(h('span', { class: 'point', 'aria-hidden': 'true' }));
        prose.append(p);
      });
      nodes.push(prose);
    }
    drawContents(pages.length, pages.length - 1);
    return nodes;
  }

  function tallyOf(text) {
    const words = text.replace(/⟦[^⟧]*⟧/g, '').split(/\s+/).filter(Boolean).length;
    const marks = (text.match(/⟦[^⟦⟧]*⟧/g) ?? []).length;
    return h('span', { class: 'tally' }, [`${words} words · `, h('b', { text: `${marks} marks` }), ' · all in your chart']);
  }

  function writing() {
    const stopAt = Math.round(READING.length * 0.16);
    let at = still ? stopAt : 0;
    const foot = h('div', { class: 'writing-foot live' });
    const draw = (fresh = new Set()) => {
      const text = READING.slice(0, at);
      foot.replaceChildren(tallyOf(text), h('button', { class: 'stop', type: 'button', onclick: () => go('stopped') }, [h('i'), 'Stop']));
      book.replaceChildren(...writtenPage(text, fresh), foot);
    };
    draw();
    if (still) return;
    const tick = () => {
      const before = new Set((READING.slice(0, at).match(/⟦[^⟦⟧]*⟧/g) ?? []).map((t) => t.slice(1, -1)));
      at = Math.min(READING.length, at + 4 + Math.floor(Math.random() * 9));
      const now = (READING.slice(0, at).match(/⟦[^⟦⟧]*⟧/g) ?? []).map((t) => t.slice(1, -1));
      draw(new Set(now.filter((id) => !before.has(id))));
      if (at < READING.length && state === 'writing') setTimeout(tick, 38);
    };
    setTimeout(tick, 400);
  }

  function stopped() {
    const text = READING.slice(0, Math.round(READING.length * 0.21));
    const foot = h('div', { class: 'writing-foot' }, [
      h('p', { class: 'ended', text: 'Stopped early, partway through your gifts. Keep it as it is, or write it again.' }),
      h('div', { class: 'ended-actions' }, [
        h('button', { class: 'go', type: 'button', onclick: () => go('stoppedkept') }, ['Keep it', arrow()]),
        h('button', { class: 'quiet-button', type: 'button', onclick: () => go('writing'), text: 'Write it again' }),
      ]),
    ]);
    book.replaceChildren(...writtenPage(text, new Set(), { live: false }), foot);
  }

  function stoppedKept() {
    const text = READING.slice(0, Math.round(READING.length * 0.21));
    const nodes = writtenPage(text, new Set(), { live: false });
    nodes[1] = h('p', { class: 'sub', text: 'A gentle reading of Tokyo test’s birth moment, kept December 23, 2026. Stopped early: it ends partway through your gifts.' });
    book.replaceChildren(...nodes);
  }

  function broke() {
    const text = READING.slice(0, Math.round(READING.length * 0.12));
    const foot = h('div', { class: 'writing-foot' }, [
      h('p', { class: 'problem' }, [
        'Anthropic couldn’t answer just now. Try again in a minute.',
        h('span', { class: 'next', text: 'What it wrote before it stopped is here; keep it, or write it again.' }),
      ]),
      h('div', { class: 'ended-actions' }, [
        h('button', { class: 'go', type: 'button' }, ['Write it again', arrow()]),
        h('button', { class: 'quiet-button', type: 'button', text: 'Keep what came' }),
      ]),
    ]);
    book.replaceChildren(...writtenPage(text, new Set(), { live: false }), foot);
  }

  // ---------- Problems, each where it is shown ----------

  const PROBLEMS = [
    ['key', 'A key rejected: the field is marked, the words name where to make a new one', 'Anthropic didn’t accept this key. Check it, or make a new one at platform.claude.com/keys/api-keys.'],
    ['limit', 'Out of credit, or too many requests', 'Anthropic says this key is out of credit, or has sent too many requests. Check its balance, or wait a minute and try again.'],
    ['model', 'A model the key can’t use: the model list opens', 'Anthropic has no model called claude-opus-5-5 that this key can use. Choose another.'],
    ['too-long', 'The prompt longer than the model takes', 'The prompt is longer than claude-haiku-4-5 takes. Choose a model that reads more.'],
    ['unreachable', 'A provider out of reach', 'Can’t reach Anthropic. Check your connection and try again.'],
    ['local', 'A local server out of reach: its start line, and the browser’s own rules', 'Can’t reach Ollama. Start Ollama with OLLAMA_ORIGINS=https://yuhd.com and OLLAMA_CONTEXT_LENGTH=16384 set, then try again. Your browser may ask to let this site reach apps on this device: allow it. Safari can’t reach them at all.'],
    ['no-browser', 'A key whose organization refuses browsers: the copy path takes the Ember back', 'Anthropic won’t take a call from a browser for this key’s organization. Use another key, or copy the prompt instead.'],
  ];

  function problems() {
    const nodes = [h('h1', { text: 'When it can’t write' }), h('p', { class: 'sub', text: 'Each problem in its plain words, under the button that asked. (Captions in blue are this mockup’s, not the page’s.)' })];
    for (const [kind, note, words] of PROBLEMS) {
      nodes.push(h('p', { class: 'annot', text: note }));
      const wrap = h('div', { class: 'own-fields', style: 'margin-top:14px' });
      if (kind === 'key') {
        wrap.append(
          h('label', { class: 'field', style: 'margin-bottom:0' }, [
            h('span', { class: 'label-caps', text: 'Your Anthropic key' }),
            h('span', { class: 'key-row' }, [h('input', { class: 'line-input wrong', type: 'password', value: 'sk-ant-api03-xxxxxxxx' })]),
          ]),
        );
      }
      const lead = kind === 'no-browser' ? h('button', { class: 'quiet-button', type: 'button', text: 'Write my reading' }) : h('button', { class: 'go', type: 'button' }, ['Write my reading', arrow()]);
      wrap.append(h('div', { class: 'actions', style: 'margin-top:16px' }, [lead]));
      wrap.append(h('p', { class: 'problem', role: 'alert' }, [words]));
      if (kind === 'model') wrap.append(modelList());
      if (kind === 'no-browser') wrap.append(h('div', { class: 'actions', style: 'margin-top:18px' }, [h('button', { class: 'go', type: 'button' }, ['Copy prompt', arrow()])]));
      nodes.push(wrap);
    }
    nodes.push(h('p', { class: 'annot', text: 'A stream that breaks after it began: see ?state=broke' }));
    book.replaceChildren(...nodes);
    menuContents();
  }

  // ---------- Follow-ups: the last page ----------

  function thread() {
    const answer =
      'This spring is Saturn’s first full return to where it stood when you were born ⟦sky:saturn-return:1⟧, and it lands in your tenth house, the house of the work the world sees ⟦jy:saturn:house:10⟧. For a Manifestor that is less a test than a handover: the Heart and Throat you were born with defined ⟦hd:center:heart:defined⟧ ⟦hd:center:throat:defined⟧ want a thing begun that is yours to name. BaZi agrees in its own words: this year’s pillar draws on the metal your day master needs ⟦bz:annual:2027:ding-wei⟧.';
    const nodes = [
      h('h2', { text: 'Your questions' }),
      h('p', { class: 'sub', text: 'Ask what the reading left open. Each answer is checked against the chart this reading was written for.' }),
      h('p', { class: 'asked-q' }, [h('span', { class: 'meta-caps', text: 'You asked, December 23' }), 'What does the Saturn return mean for my work this spring?']),
      h('div', { class: 'prose' }, [paragraph(answer, new Set())]),
      h('p', { class: 'asked-q' }, [h('span', { class: 'meta-caps', text: 'You asked, December 23' }), 'And should I wait for it, or begin now?']),
      h('div', { class: 'prose' }, [
        paragraph('Begin. Your strategy is to inform and then act, not to wait for a sign ⟦hd:strategy:inform⟧; the return will find you already moving, which is how a Manifestor meets most thresholds ⟦hd:type:manifestor⟧.', new Set()),
      ]),
      h('section', { class: 'ask', 'aria-labelledby': 'ask-label' }, [
        h('label', { class: 'field' }, [
          h('span', { class: 'label-caps', id: 'ask-label', text: 'Ask about this reading' }),
          h('textarea', { class: 'paste', placeholder: 'One question, in your own words' }),
        ]),
        h('div', { class: 'actions' }, [h('button', { class: 'go', type: 'button' }, ['Ask', arrow()])]),
        h('p', { class: 'held' }, ['Asked with your Anthropic key, Claude Opus 5.5, with the prompt, the reading and these questions so far.']),
      ]),
    ];
    book.replaceChildren(...nodes);
    drawContents(4, -1, ['Your questions']);
  }

  // ---------- States ----------

  const STATES = {
    menu: ['The menu’s foot: the chat path leads; your own key folded to its providers', () => [...menuHead(), chatPath(true), ownPath({ folded: true })]],
    pick: ['A provider chosen: the data note names it; a key, Remember, the model', () => [...menuHead(), chatPath(true), ownPath({ chosen: 'anthropic' })]],
    remember: ['A key pasted and its models listed: Write my reading takes the Ember; Remember ticked, with its warning', () => [...menuHead(), chatPath(false), ownPath({ chosen: 'anthropic', key: 'sk-ant-api03-xxxxxxxxxxxx', remember: true })]],
    models: ['The models this key can use, the recommended first', () => [...menuHead(), chatPath(false), ownPath({ chosen: 'anthropic', key: 'sk-ant-api03-xxxxxxxxxxxx', models: true })]],
    openrouter: ['OpenRouter: connect with no key to copy, a pre-filled spending cap', () => [...menuHead(), chatPath(true), openRouterPath()]],
    local: ['A server on this computer: its start line and the browser’s rules', () => [...menuHead(), chatPath(true), localPath()]],
    held: ['A later visit with a key held or remembered: your key leads with the one Ember; the chat path turns quiet', () => [...menuHead(), ownPath({ leading: true }), chatPath(false)]],
  };

  function go(next) {
    const url = new URL(location.href);
    url.searchParams.set('state', next);
    location.href = url.toString();
  }

  const titles = {
    writing: 'The book filling: words as they arrive, marks lighting as their tags complete, Stop at the foot',
    stopped: 'Stopped early: keep it as it is, or write it again',
    stoppedkept: 'A reading stopped early, kept and marked so',
    broke: 'A stream that broke after it began: the words kept, the reason said',
    problems: 'Each problem in its plain words',
    thread: 'Follow-ups: the last page, Your questions',
  };
  if (STATES[state]) {
    book.replaceChildren(...STATES[state][1]());
    menuContents();
    caption.textContent = `Mockup: ${STATES[state][0]}.`;
  } else {
    ({ writing, stopped, stoppedkept: stoppedKept, broke, problems, thread })[state]?.();
    caption.textContent = `Mockup: ${titles[state] ?? state}.`;
  }
})();
