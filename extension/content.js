(() => {
  'use strict';

  const MIN_SCROLL = 80;        // px of overflow before something counts as scrollable
  const MIN_AREA = 0.3;         // share of the viewport a scroller must cover
  const MAX_NODES = 40000;      // stop reading the page beyond this
  const SLICE_MS = 8;           // work per chunk, so the page stays responsive
  const TILE = 400;             // height of a cached minimap tile, in px
  const MAX_TILES = 30;
  // Your own messages in Claude, ChatGPT and Gemini. Other chats are recognised by their layout.
  const USER_MESSAGE = '[data-testid="user-message"], [data-message-author-role="user"], user-query';
  const BLANK = 120;            // a stretch this tall with nothing in it may have been unloaded, in px
  const LABEL = 13;             // height of a heading label on the map, in px
  const LABEL_GAP = 24;         // least distance between labels, so they never bury the map
  const TAB = 14;               // width of the pop in/out button, in px
  const TAB_HEIGHT = 48;
  const TAB_TOP = 64;           // below most site headers

  let settings = { ...MINIMAP_DEFAULTS };
  let target = null;            // the scrollable element being mapped
  let followed = false;         // target was chosen because the user scrolled it
  let map = null;               // { buckets, tiles, scale, background, tileSpan }
  let geo = null;               // last computed panel geometry
  let buildId = 0, building = false, stale = false, buildTimer = 0, lastCost = 0;
  let frame = 0, drag = null;
  let listOpen = false, entries = [], picked = null;   // the clickable list of headings
  let opening = false;          // popped out, but the map is not drawn yet

  // ---------- Panel ----------

  const host = document.createElement('page-minimap');
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  // The host is a clipped window; the slider inside it moves out of view when tucked away.
  sheet.replaceSync(`
    :host { all: initial; position: fixed; z-index: 2147483647; display: none;
            overflow: hidden; pointer-events: none; user-select: none; }
    .slider { position: absolute; inset: 0; transition: transform .18s ease-out; }
    .panel { position: absolute; inset: 0 0 0 ${TAB}px; overflow: hidden; pointer-events: auto;
             cursor: pointer; touch-action: none; box-shadow: inset 0 0 0 1px rgba(128,128,128,.35);
             transition: visibility .18s; }
    canvas { display: block; width: 100%; height: 100%; }
    .lens { position: absolute; left: 0; right: 0; top: 0; box-sizing: border-box;
            background: rgba(38,120,255,.16); border: 1.5px solid rgba(38,120,255,.85); }
    .panel:hover .lens { background: rgba(38,120,255,.24); }
    .slider button { all: unset; position: absolute; left: 0; width: ${TAB}px; height: ${TAB_HEIGHT}px;
             pointer-events: auto; cursor: pointer; display: grid; place-items: center;
             background: #3a404b; border-radius: 5px 0 0 5px; opacity: .6; }
    .slider button:hover, .slider button:focus-visible, .slider button[aria-expanded=true] { opacity: 1; }
    .slider button:focus-visible { background: #2678ff; }
    .tab::before { content: ''; width: 5px; height: 5px; border: solid #fff; border-width: 2px 2px 0 0;
                     transform: translateX(-1px) rotate(45deg); }
    .left .panel { inset: 0 ${TAB}px 0 0; }
    .lister::before { content: ''; width: 8px; height: 2px; background: #fff; box-shadow: 0 -4px #fff, 0 4px #fff; }
    .left button { left: auto; right: 0; border-radius: 0 5px 5px 0; }
    .left .tab::before, .tucked .tab::before { transform: translateX(1px) rotate(-135deg); }
    .left.tucked .tab::before { transform: translateX(-1px) rotate(45deg); }
    .tucked { transform: translateX(calc(100% - ${TAB}px)); }
    .left.tucked { transform: translateX(calc(${TAB}px - 100%)); }
    .tucked .panel { visibility: hidden; }
    .list { position: fixed; box-sizing: border-box; overflow-y: auto; overscroll-behavior: contain;
            pointer-events: auto; padding: 6px; border-radius: 8px; scrollbar-width: thin;
            background: var(--paper); color: var(--ink); font: 13px/1.35 system-ui, sans-serif;
            box-shadow: 0 0 0 1px rgba(128,128,128,.4), 0 6px 24px rgba(0,0,0,.25); }
    .list[hidden] { display: none; }
    .list button { all: unset; display: block; box-sizing: border-box; width: 100%; cursor: pointer;
                   padding: 5px 8px 5px calc(8px + var(--depth) * 14px); border-radius: 4px;
                   overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .list .top { font-weight: 650; }
    .list .divider { opacity: .75; font-style: italic; }
    .list button:hover { background: rgba(128,128,128,.2); }
    .list button[aria-current] { background: rgba(38,120,255,.22); }
    .list button:focus-visible { outline: 2px solid #2678ff; outline-offset: -2px; }
    .list hr { all: unset; display: block; height: 1px; margin: 5px 8px; background: currentColor; opacity: .3; }
    .list p { margin: 6px 8px; }
    @media (prefers-reduced-motion: reduce) { .slider, .panel { transition: none; } }
    @media print { :host { display: none !important; } }
  `);
  root.adoptedStyleSheets = [sheet];
  const slider = document.createElement('div');
  slider.className = 'slider';
  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const lens = document.createElement('div');
  lens.className = 'lens';
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.className = 'tab';
  const lister = document.createElement('button');
  lister.type = 'button';
  lister.className = 'lister';
  const list = document.createElement('nav');
  list.className = 'list';
  list.hidden = true;
  list.setAttribute('aria-label', 'Headings on this page');
  panel.append(canvas, lens);
  slider.append(panel, tab, lister);
  root.append(slider, list);
  const view = canvas.getContext('2d');

  const isOn = () => settings.enabled && !settings.hiddenHosts.includes(location.hostname);
  const show = (on) => host.style.setProperty('display', on ? 'block' : 'none', 'important');

  // ---------- Finding the main scroller ----------

  const isRoot = (el) => el === document.scrollingElement;

  function rootCanScroll() {
    const html = getComputedStyle(document.documentElement).overflowY;
    const locked = (v) => v === 'hidden' || v === 'clip';
    if (locked(html)) return false;
    return !(html === 'visible' && document.body && locked(getComputedStyle(document.body).overflowY));
  }

  // Score = how much of the viewport it covers, weighted by how far it scrolls. 0 = not a candidate.
  function score(el) {
    if (!el?.isConnected) return 0;
    const range = el.scrollHeight - el.clientHeight;
    if (range < MIN_SCROLL) return 0;
    const viewport = innerWidth * innerHeight;
    let area;
    if (isRoot(el)) {
      if (!rootCanScroll()) return 0;
      area = viewport;
    } else {
      if (el.clientHeight * el.clientWidth < viewport * MIN_AREA) return 0;
      const cs = getComputedStyle(el);
      if (!/auto|scroll|overlay/.test(cs.overflowY) || cs.visibility === 'hidden') return 0;
      const r = el.getBoundingClientRect();
      area = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) *
             Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
      if (area < viewport * MIN_AREA) return 0;
    }
    return area * (0.3 + 0.7 * Math.min(1, range / el.clientHeight));
  }

  const shadowOf = (el) => {
    try { return chrome.dom.openOrClosedShadowRoot(el); } catch { return el.shadowRoot; }
  };

  function findScroller() {
    let best = null, bestScore = 0;
    const consider = (el) => {
      const s = score(el);
      if (s > bestScore) { best = el; bestScore = s; }
    };
    consider(document.scrollingElement);
    const search = (scope) => {
      for (const el of scope.querySelectorAll('*')) {
        if (el === host) continue;
        if (!isRoot(el) && el.scrollHeight - el.clientHeight >= MIN_SCROLL) consider(el);
        const shadow = shadowOf(el);
        if (shadow) search(shadow);
      }
    };
    search(document);
    return best;
  }

  function setTarget(el) {
    if (el === target) return;
    // Scroll events do not leave shadow trees, so also listen on the element itself.
    target?.removeEventListener('scroll', requestDraw);
    target = el;
    target?.addEventListener('scroll', requestDraw, { passive: true });
    map = null;
    if (!el) show(false);
  }

  // ---------- Reading the page into a display list ----------

  // Where content coordinate (0,0) of the scroller currently sits in the viewport.
  function origin() {
    if (isRoot(target)) return { x: -scrollX, y: -scrollY };
    const r = target.getBoundingClientRect();
    return { x: r.left + target.clientLeft - target.scrollLeft, y: r.top + target.clientTop - target.scrollTop };
  }

  const isClear = (c) => !c || c === 'transparent' || /[,/]\s*0\)$/.test(c) && /^rgba|\//.test(c);

  function pageBackground() {
    for (let el = target; el; el = el.parentElement || el.getRootNode().host) {
      const c = getComputedStyle(el).backgroundColor;
      if (!isClear(c)) return c;
    }
    const body = document.body && getComputedStyle(document.body).backgroundColor;
    if (!isClear(body)) return body;
    const scheme = getComputedStyle(document.documentElement).colorScheme;
    const dark = /dark/.test(scheme) && (!/light/.test(scheme) || matchMedia('(prefers-color-scheme: dark)').matches);
    return dark ? '#121212' : '#fff';
  }

  // Background images the page has already loaded; these come from the browser cache.
  const bgImages = new Map();
  function bgImage(url) {
    let img = bgImages.get(url);
    if (!img) {
      if (bgImages.size > 200) bgImages.clear();
      img = new Image();
      img.onload = () => scheduleBuild();
      img.src = url;
      bgImages.set(url, img);
    }
    return img.complete && img.naturalWidth ? img : null;
  }

  // A sticky element that is currently stuck would be drawn mid-page; move it back home.
  function stickyShift(el, cs, r) {
    if (!el.parentElement) return 0;
    const top = isRoot(target) ? 0 : target.getBoundingClientRect().top + target.clientTop;
    const stuckTop = cs.top !== 'auto' && Math.abs(r.top - top - parseFloat(cs.top)) <= 1.5;
    const stuckBottom = !stuckTop && cs.bottom !== 'auto' &&
      Math.abs(top + target.clientHeight - parseFloat(cs.bottom) - r.bottom) <= 1.5;
    if (!stuckTop && !stuckBottom) return 0;
    const parent = el.parentElement, pcs = getComputedStyle(parent);
    // When the parent is the scroller itself, use the full height of its content, not its visible box.
    const box = parent.getBoundingClientRect();
    const start = parent === target ? origin().y : box.top;
    const end = parent === target ? origin().y + target.scrollHeight : box.bottom;
    const row = /flex|grid|table-row/.test(pcs.display) && !/column/.test(pcs.flexDirection);
    if (stuckBottom) {
      const next = el.nextElementSibling;
      const flows = !row && next && !/fixed|absolute/.test(getComputedStyle(next).position) && next.getClientRects().length;
      const home = flows ? next.getBoundingClientRect().top
        : end - parseFloat(pcs.paddingBottom || 0);
      return Math.max(0, home - r.bottom);
    }
    const prev = el.previousElementSibling;
    const home = !row && prev && getComputedStyle(prev).position !== 'fixed'
      ? prev.getBoundingClientRect().bottom
      : start + parseFloat(pcs.paddingTop || 0);
    return Math.min(0, home - r.top);
  }

  const intersect = (a, b) => {
    if (!a) return b;
    const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
    return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y };
  };

  // Split a text node over its line boxes. Approximate, but indistinguishable at this size.
  function splitLines(raw, rects, preserve) {
    if (preserve) {
      const lines = raw.split('\n').filter((l) => l.trim());
      if (lines.length === rects.length) return lines;
    }
    const text = raw.replace(/\s+/g, ' ').trim();
    if (rects.length === 1) return [text];
    const total = rects.reduce((sum, r) => sum + r.width, 0);
    let from = 0, used = 0;
    return rects.map((r, i) => {
      used += r.width;
      let to = Math.round(text.length * used / total);
      if (i === rects.length - 1) to = text.length;
      else { const space = text.lastIndexOf(' ', to + 3); if (space > from) to = space; }
      const line = text.slice(from, to).trim();
      from = to;
      return line;
    });
  }

  // False for things only screen readers see, or that are scrolled out of a clipped box.
  function onPage({ x, y, w, h, clip }) {
    if (w < 4 || x + w <= 0 || y + h <= 0) return false;
    if (!clip) return true;
    const seen = intersect(clip, { x, y, w, h });
    return seen.w >= 4 && seen.h >= Math.min(h, 4);
  }

  function pickHeadings(headings, bigText, letters) {
    const tidy = (list) => list
      .map((m) => ({ ...m, text: m.text.replace(/\s+/g, ' ').replace(/\s*[#¶§]\s*$/, '').trim() }))
      .filter((m) => m.h >= 4 && onPage(m) && /\p{L}/u.test(m.text));
    let found = tidy(headings);
    if (found.length < 2) {
      // The page has no real headings, so go by looks: short text clearly bigger than the body text.
      const body = [...letters].sort((a, b) => b[1] - a[1])[0]?.[0] || 16;
      const big = tidy(bigText).filter((m) => m.size >= body * 1.3 && m.text.length >= 3);
      if (big.length > found.length) found = big;
    }
    return found.sort(byImportance);
  }
  const byImportance = (a, b) => a.rank - b.rank || b.size - a.size || a.y - b.y;

  async function readPage(id) {
    const items = [];
    const headings = [], rules = [], bigText = [];
    const letters = new Map();                 // font size -> characters, to find the body text size
    const range = document.createRange();
    let current = null;                        // the node being read
    let o = origin(), seen = 0, sliceStart = performance.now(), cost = 0;

    // `up` holds what children inherit: opacity, clip box, sticky shift and text style.
    const push = (item, x, y, w, h, up) => {
      if (w < 0.5 || h < 0.5) return;
      const c = up.clip;
      if (c && (x >= c.x + c.w || y >= c.y + c.h || x + w <= c.x || y + h <= c.y)) return;
      const inside = !c || (x >= c.x - 1 && y >= c.y - 1 && x + w <= c.x + c.w + 1 && y + h <= c.y + c.h + 1);
      items.push(Object.assign(item, { x, y, w, h, src: current, control: up.control, msg: up.msg, alpha: up.alpha, clip: inside ? null : c }));
    };

    const readText = (node, up) => {
      if (!up.text || !node.data.trim()) return;
      range.selectNodeContents(node);
      // One box per line: mixed-direction text reports several boxes on the same line.
      const rects = [];
      for (const r of range.getClientRects()) {
        if (r.width <= 0.5) continue;
        const last = rects.at(-1);
        if (last && Math.abs(r.top - last.top) < 1 && Math.abs(r.height - last.height) < 1) {
          const right = Math.max(last.left + last.width, r.right);
          last.left = Math.min(last.left, r.left);
          last.width = right - last.left;
        } else rects.push({ left: r.left, top: r.top, width: r.width, height: r.height });
      }
      if (!rects.length) return;
      const size = parseFloat(up.text.size), chars = node.data.trim().length;
      letters.set(size, (letters.get(size) || 0) + chars);
      if (chars <= 120 && size >= 17) {
        const r = rects[0];
        bigText.push({ src: node, text: node.data, rank: 3, size, x: r.left - o.x, y: r.top - o.y + up.dy, w: r.width, h: r.height, clip: up.clip, rtl: up.text.dir === 'rtl' });
      }
      const lines = splitLines(node.data, rects, up.text.pre);
      rects.forEach((r, i) => {
        if (!lines[i]) return;
        const text = up.text.upper ? lines[i].toUpperCase() : lines[i];
        push({ kind: 'text', full: node.data, text: text.slice(0, 400), font: up.text.font, color: up.text.color, dir: up.text.dir },
          r.left - o.x, r.top - o.y + up.dy, r.width, r.height, up);
      });
    };

    const readShape = (el, cs, up) => {
      const m = el.getScreenCTM?.();
      if (!m) return;
      const p = new Path2D(), v = (k) => el[k].baseVal.value;
      switch (el.localName) {
        case 'path': p.addPath(new Path2D(el.getAttribute('d') || '')); break;
        case 'rect': p.rect(v('x'), v('y'), v('width'), v('height')); break;
        case 'circle': p.arc(v('cx'), v('cy'), v('r'), 0, 7); break;
        case 'ellipse': p.ellipse(v('cx'), v('cy'), v('rx'), v('ry'), 0, 0, 7); break;
        case 'line': p.moveTo(v('x1'), v('y1')); p.lineTo(v('x2'), v('y2')); break;
        default: {
          [...el.points].forEach((pt, i) => (i ? p.lineTo(pt.x, pt.y) : p.moveTo(pt.x, pt.y)));
          if (el.localName === 'polygon') p.closePath();
        }
      }
      const r = el.getBoundingClientRect(), stroke = parseFloat(cs.strokeWidth) || 1;
      const paint = (c) => (c === 'none' || isClear(c) ? null : c.startsWith('url') ? '#888' : c);
      push({ kind: 'shape', path: p, m: [m.a, m.b, m.c, m.d, m.e - o.x, m.f - o.y + up.dy],
             fill: paint(cs.fill), stroke: paint(cs.stroke), line: stroke },
        r.left - o.x, r.top - o.y + up.dy, Math.max(1, r.width), Math.max(1, r.height), up);
    };

    const readElement = (el, up, isTop) => {
      if (el === host || /^(script|style|noscript|template|head|defs|clipPath|mask|symbol)$/.test(el.localName)) return null;
      const cs = getComputedStyle(el);
      if (cs.display === 'none') return null;
      const contents = cs.display === 'contents';
      if (!isTop && cs.position === 'fixed') return null;   // pinned to the window, not part of the page
      const alpha = isTop ? 1 : up.alpha * parseFloat(cs.opacity);
      if (alpha < 0.02) return null;

      const r = el.getBoundingClientRect();
      const dy = up.dy + (!isTop && cs.position === 'sticky' ? stickyShift(el, cs, r) : 0);
      const x = r.left - o.x, y = r.top - o.y + dy;
      const here = { alpha, dy, clip: up.clip, text: null,
        // Buttons, input boxes and pinned bars are not part of a chat message.
        control: up.control || (!isTop && cs.position === 'sticky') ||
          el.matches('button, summary, form, textarea, [role=button], [contenteditable=true]'),
        msg: up.msg || (el.matches(USER_MESSAGE) ? el : null) };
      const visible = cs.visibility === 'visible';
      const svg = el instanceof SVGElement;
      if (visible && !isTop && !contents) {
        const role = el.getAttribute('role');
        const level = /^h[1-6]$/.test(el.localName) ? Number(el.localName[1])
          : role === 'heading' ? Number(el.getAttribute('aria-level')) || 2 : 0;
        const mark = { src: el, x, y, w: r.width, h: r.height, clip: up.clip, rtl: cs.direction === 'rtl' };
        if (level) headings.push({ ...mark, text: el.textContent, rank: level, size: parseFloat(cs.fontSize) });
        else if ((el.localName === 'hr' || role === 'separator') && r.width > r.height * 4) rules.push(mark);
      }

      if (visible && svg && /^(path|rect|circle|ellipse|line|polyline|polygon)$/.test(el.localName)) {
        try { readShape(el, cs, here); } catch { /* malformed shape */ }
        return null;
      }

      if (visible && !isTop && !contents && !svg) {
        const radius = Math.min(parseFloat(cs.borderTopLeftRadius) * (cs.borderTopLeftRadius.includes('%') ? r.width / 100 : 1) || 0,
          r.width / 2, r.height / 2);
        if (!isClear(cs.backgroundColor)) push({ kind: 'box', color: cs.backgroundColor, radius, field: /^(textarea|input|select)$/.test(el.localName) }, x, y, r.width, r.height, here);

        const bg = cs.backgroundImage;
        if (bg !== 'none' && r.width > 60 && r.height > 30 && !/text/.test(cs.webkitBackgroundClip)) {
          const url = /url\("([^"]+)"\)/.exec(bg)?.[1];
          const colors = bg.match(/(?:rgba?|oklch|oklab|lab|lch|color)\([^()]*\)/g);
          if (bg.includes('gradient(') && colors?.length > 1) {
            push({ kind: 'gradient', colors, across: /to right|to left|\b(90|270)deg/.test(bg), radius }, x, y, r.width, r.height, here);
          }
          const img = url && /cover|contain|100%/.test(cs.backgroundSize) && bgImage(url);
          if (img) push({ kind: 'image', img, fit: cs.backgroundSize === 'contain' ? 'contain' : 'cover', radius }, x, y, r.width, r.height, here);
        }

        for (const [side, bx, by, bw, bh] of [
          ['Top', x, y, r.width, 0], ['Bottom', x, y + r.height, r.width, 0],
          ['Left', x, y, 0, r.height], ['Right', x + r.width, y, 0, r.height]]) {
          const size = parseFloat(cs[`border${side}Width`]);
          const color = cs[`border${side}Color`];
          if (!size || isClear(color)) continue;
          push({ kind: 'box', color, radius: 0 }, side === 'Right' ? bx - size : bx, side === 'Bottom' ? by - size : by,
            bw || size, bh || size, here);
        }

        if (/^(img|video|canvas)$/.test(el.localName)) {
          const ready = el.localName === 'img' ? el.complete && el.naturalWidth
            : el.localName === 'video' ? el.readyState >= 2 : el.width && el.height;
          push(ready ? { kind: 'image', img: el, fit: cs.objectFit, radius }
                     : { kind: 'box', color: 'rgba(128,128,128,.25)', radius }, x, y, r.width, r.height, here);
          return null;
        }
        if (/^(iframe|embed|object)$/.test(el.localName)) {
          push({ kind: 'box', color: 'rgba(128,128,128,.25)', radius }, x, y, r.width, r.height, here);
          return null;
        }
      }

      if (!isTop && !contents && !svg && cs.overflow !== 'visible' && cs.display !== 'inline' && el !== document.body) {
        here.clip = intersect(up.clip, { x, y, w: r.width, h: r.height });
        if (here.clip.w <= 0 || here.clip.h <= 0) return null;
      }
      if (visible) {
        const color = svg ? cs.fill : cs.color;
        if (!isClear(color)) {
          here.text = { font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, color, dir: cs.direction, size: cs.fontSize,
                        upper: cs.textTransform === 'uppercase', pre: cs.whiteSpace.startsWith('pre') || cs.whiteSpace === 'break-spaces' };
        }
      }
      return here;
    };

    // Depth-first in document order, using an explicit stack so it can pause.
    const stack = [[target, { alpha: 1, dy: 0, clip: null, text: null }]];
    while (stack.length && seen++ < MAX_NODES) {
      const [node, up] = stack.pop();
      current = node;
      if (node.nodeType === Node.TEXT_NODE) readText(node, up);
      else if (node.nodeType === Node.ELEMENT_NODE) {
        const here = readElement(node, up, node === target);
        if (here) {
          const shadow = shadowOf(node);
          if (shadow) observe(shadow);
          let kids = (shadow || node).childNodes;
          if (node.localName === 'slot' && node.assignedNodes().length) kids = node.assignedNodes();
          for (let i = kids.length - 1; i >= 0; i--) stack.push([kids[i], here]);
        }
      }
      if (seen % 50 === 0 && performance.now() - sliceStart > SLICE_MS) {
        cost += performance.now() - sliceStart;
        await new Promise((done) => requestIdleCallback(done, { timeout: 150 }));
        if (id !== buildId || !target?.isConnected) return null;
        o = origin();              // the user may have scrolled meanwhile
        sliceStart = performance.now();
      }
    }
    lastCost = cost + performance.now() - sliceStart;
    return { items, rules: rules.filter(onPage), headings: pickHeadings(headings, bigText, letters) };
  }

  // The horizontal span worth showing: leaves out empty margins beside a centred column.
  function contentSpan(items) {
    const COLS = 40, full = target.clientWidth, col = full / COLS;
    const ink = new Array(COLS).fill(0);      // height of content in each column of the page
    for (const it of items) {
      const box = it.kind === 'box' || it.kind === 'gradient';
      if (box && !it.field && (it.w > full * 0.9 || it.w < 3)) continue;   // backgrounds and divider lines
      const { x, w, h } = it.clip ? intersect(it.clip, it) : it;
      if (w <= 0 || h <= 0) continue;
      const to = Math.min(COLS - 1, Math.ceil((x + w) / col) - 1);
      for (let i = Math.max(0, Math.floor(x / col)); i <= to; i++) ink[i] += h;
    }
    // Ignore columns that are almost empty, so a site header doesn't bring the margins back.
    const enough = target.scrollHeight * 0.02;
    let from = ink.findIndex((h) => h > enough), to = ink.findLastIndex((h) => h > enough);
    if (from < 0) return { x: 0, w: full };
    from = Math.max(0, from - 1); to = Math.min(COLS - 1, to + 1);   // a little breathing room
    const least = COLS * 0.3;                                        // don't zoom in absurdly far
    if (to - from + 1 < least) {
      from = Math.min(COLS - least, Math.max(0, Math.floor((from + to + 1 - least) / 2)));
      to = from + least - 1;
    }
    return { x: from * col, w: (to - from + 1) * col };
  }

  // ---------- Remembering unloaded content ----------

  // Long chats and feeds remove whatever is far from view and leave a blank space of the same
  // height. Fill such blanks with what was last seen there.
  let page = '', moved = 0, before = new WeakSet();     // for telling apart pages of a single-page app

  function keepUnloaded(read, old) {
    const size = { height: target.scrollHeight, width: target.clientWidth };
    const url = location.pathname + location.search;
    if (url !== page) {
      // The old page's content can linger for a moment after the address changes. Don't keep it.
      page = url; moved = performance.now();
      before = new WeakSet(old ? old.items.map((it) => it.src) : []);
      return { ...read, size };
    }
    if (!old || Math.abs(old.size.width - size.width) > 1) return { ...read, size };   // text has rewrapped

    // Stretches that have content now, plus the visible part, where blank really means blank.
    const top = target.scrollTop, bottom = top + target.clientHeight;
    const spans = read.items.filter((it) => it.kind === 'text' || it.kind === 'image' || it.kind === 'shape' || it.field)
      .map((it) => [it.y, it.y + it.h]);
    spans.push([top, bottom]);
    spans.sort((a, b) => a[0] - b[0]);
    const full = [];
    for (const [from, to] of spans) {
      const last = full.at(-1);
      if (last && from - last[1] < BLANK) last[1] = Math.max(last[1], to); else full.push([from, to]);
    }
    const covered = (from, to) => {                     // how much of from..to has content now
      let lo = 0, hi = full.length, sum = 0;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (full[mid][1] < from) lo = mid + 1; else hi = mid; }
      for (; lo < full.length && full[lo][0] < to; lo++) sum += Math.min(to, full[lo][1]) - Math.max(from, full[lo][0]);
      return sum;
    };

    const live = new Map(read.items.map((it) => [it.src, it.full]));
    for (const m of [...read.headings, ...read.rules]) if (!live.has(m.src)) live.set(m.src, undefined);
    const settling = performance.now() - moved < 5000;
    const growth = size.height - old.size.height;       // happens around the view, so it pushes down what is below
    const middle = (top + bottom) / 2;
    const keep = (list) => list.flatMap((it) => {
      if (live.has(it.src) && live.get(it.src) === it.full) return [];   // still on the page
      if (settling && before.has(it.src)) return [];
      const shift = it.y > middle - Math.max(0, growth) ? growth : 0;
      const y = it.y + shift;
      if (y < 0 || y + it.h > size.height + 1 || covered(y, y + it.h) > it.h * 0.2) return [];
      if (!shift) return [it];
      const moved = { ...it, y };
      if (it.clip) moved.clip = { ...it.clip, y: it.clip.y + shift };
      if (it.m) moved.m = [...it.m.slice(0, 5), it.m[5] + shift];
      return [moved];
    });

    let kept = keep(old.items);
    if (kept.length > MAX_NODES) {
      const far = (it) => Math.abs(it.y - middle);
      kept = kept.sort((a, b) => far(a) - far(b)).slice(0, MAX_NODES).sort((a, b) => a.y - b.y);
    }
    return {
      size,
      items: read.items.concat(kept),
      rules: read.rules.concat(keep(old.rules)),
      headings: read.headings.concat(keep(old.headings)).sort(byImportance),
    };
  }

  // ---------- Recognising chats ----------

  // Find the bubbles of a chat by looks: rounded boxes of one colour that line up on the right,
  // start well inside the column, and have nothing beside them.
  function findBubbles(items, texts) {
    const wide = texts.filter((t) => t.w > map.span.w * 0.4);
    if (!wide.length) return [];
    const left = wide.reduce((min, t) => Math.min(min, t.x), Infinity);
    const groups = new Map();
    for (const it of items) {
      if (it.kind !== 'box' || it.control || it.radius < 8 || it.w < 40 || it.h < 24) continue;
      const right = it.x + it.w;
      if (it.x - left < (right - left) * 0.08) continue;
      const key = `${it.color} ${Math.round(right / 4)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(it);
    }
    const best = [...groups.values()].sort((a, b) => b.length - a.length)[0] || [];
    const alone = best.filter((b) => !texts.some((t) => t.x + t.w <= b.x && t.y < b.y + b.h && t.y + t.h > b.y));
    return alone.length >= 2 && alone.length >= best.length * 0.6 ? alone : [];
  }

  // The messages of a chat, each named after its first words. Empty if this isn't a chat.
  function findMessages(items, headings) {
    const texts = items.filter((it) => it.kind === 'text');
    const yours = new Map();                       // message -> its place and text
    const add = (key, it) => {
      const m = yours.get(key);
      if (!m) yours.set(key, { y: it.y, end: it.y + it.h, parts: [] });
      else { m.y = Math.min(m.y, it.y); m.end = Math.max(m.end, it.y + it.h); }
    };
    for (const it of items) if (it.msg) add(it.msg, it);
    if (!yours.size) for (const b of findBubbles(items, texts)) add(b, b);
    if (!yours.size) return [];

    const turns = [...yours.values()].sort((a, b) => a.y - b.y);
    for (const t of turns) t.reply = [];
    for (const t of texts) {
      let lo = 0, hi = turns.length;               // the last message that starts above this text
      while (lo < hi) { const mid = (lo + hi) >> 1; if (turns[mid].y <= t.y + 1) lo = mid + 1; else hi = mid; }
      const turn = turns[lo - 1];
      if (!turn || t.control) continue;
      (t.y < turn.end ? turn.parts : turn.reply).push(t);
    }
    const opening = (parts) => {
      const first = parts.reduce((a, b) => (b.y < a.y - 1 ? b : a));
      const heading = headings.find((h) => h.y < first.y + first.h && h.y + h.h > first.y);
      if (heading) return { text: heading.text, first };
      let text = '', last = first;
      for (const p of parts.slice(parts.indexOf(first))) {
        if (text.length > 60 || p.y - last.y > last.h * 2) break;
        text += (text && !/^[,.;:!?)]/.test(p.text) ? ' ' : '') + p.text;
        last = p;
      }
      if (text.length > 70) text = `${text.slice(0, 70).replace(/\s+\S*$/, '')}…`;
      return { text, first };
    };
    return turns.flatMap((t) => {
      const found = [{ text: t.parts.length ? opening(t.parts).text : 'Attachment', y: t.y, end: t.end, yours: true }];
      if (t.reply.length) {
        const { text, first } = opening(t.reply);
        found.push({ text, y: first.y, end: first.y + first.h });
      }
      return found;
    });
  }

  // ---------- Building ----------

  function scheduleBuild(delay = 350) {
    if (!isOn() || document.hidden) { stale = true; return; }
    if (building) { stale = true; return; }
    if (buildTimer) return;
    // Back off on heavy or constantly changing pages: reading takes at most ~5% of the time.
    buildTimer = setTimeout(build, Math.max(delay, delay && lastCost * 20));
  }

  async function build() {
    buildTimer = 0;
    if (!isOn()) return;
    if (!host.isConnected) document.documentElement.append(host);
    if (!(followed && score(target))) { followed = false; setTarget(findScroller()); }
    if (!target) return;
    if (settings.collapsed && !listOpen) { requestDraw(); return; }   // tucked away: only the buttons are needed

    building = true; stale = false;
    const id = ++buildId;
    try {
      const read = await readPage(id);
      if (read && id === buildId) {
        const all = keepUnloaded(read, map);
        map = { ...all, span: contentSpan(all.items), tiles: new Map(), buckets: null, scale: 0, background: pageBackground() };
        map.ink = inkFor(map.background);
        map.messages = findMessages(map.items, map.headings);
        if (listOpen) fillList();
        requestDraw();
      }
    } finally {
      building = false;
      if (stale) scheduleBuild();
    }
  }

  // ---------- Drawing ----------

  function drawItem(ctx, it) {
    ctx.globalAlpha = it.alpha;
    const box = () => { ctx.beginPath(); it.radius > 2 ? ctx.roundRect(it.x, it.y, it.w, it.h, it.radius) : ctx.rect(it.x, it.y, it.w, it.h); };
    switch (it.kind) {
      case 'box': ctx.fillStyle = it.color; box(); ctx.fill(); break;
      case 'gradient': {
        const g = ctx.createLinearGradient(it.x, it.y, it.across ? it.x + it.w : it.x, it.across ? it.y : it.y + it.h);
        it.colors.forEach((c, i) => g.addColorStop(i / (it.colors.length - 1), c));
        ctx.fillStyle = g; box(); ctx.fill(); break;
      }
      case 'text':
        ctx.fillStyle = it.color; ctx.font = it.font; ctx.textBaseline = 'middle';
        ctx.direction = it.dir; ctx.textAlign = 'left';
        ctx.fillText(it.text, it.x, it.y + it.h / 2, it.w); break;
      case 'shape':
        ctx.save(); ctx.transform(...it.m);
        if (it.fill) { ctx.fillStyle = it.fill; ctx.fill(it.path); }
        if (it.stroke) { ctx.strokeStyle = it.stroke; ctx.lineWidth = it.line; ctx.stroke(it.path); }
        ctx.restore(); break;
      case 'image': {
        const iw = it.img.naturalWidth || it.img.videoWidth || it.img.width;
        const ih = it.img.naturalHeight || it.img.videoHeight || it.img.height;
        let { x, y, w, h } = it;
        ctx.save();
        if (it.fit === 'cover' || it.fit === 'contain' || it.radius > 2) { box(); ctx.clip(); }
        if (it.fit === 'cover' || it.fit === 'contain') {
          const k = Math[it.fit === 'cover' ? 'max' : 'min'](w / iw, h / ih);
          x += (w - iw * k) / 2; y += (h - ih * k) / 2; w = iw * k; h = ih * k;
        }
        try { ctx.drawImage(it.img, x, y, w, h); } catch { /* broken or emptied image */ }
        ctx.restore();
      }
    }
  }

  function tile(index, width, dpr) {
    let t = map.tiles.get(index);
    if (t) return t;
    if (map.tiles.size >= MAX_TILES) map.tiles.delete(map.tiles.keys().next().value);
    t = new OffscreenCanvas(Math.max(1, Math.round(width * dpr)), Math.round(TILE * dpr));
    const ctx = t.getContext('2d');
    ctx.fillStyle = map.background;
    ctx.fillRect(0, 0, t.width, t.height);
    const k = map.scale * dpr;
    ctx.setTransform(k, 0, 0, k, -map.span.x * k, -index * TILE * dpr);
    for (const it of map.buckets.get(index) || []) {
      if (it.clip) {
        ctx.save();
        ctx.beginPath(); ctx.rect(it.clip.x, it.clip.y, it.clip.w, it.clip.h); ctx.clip();
        drawItem(ctx, it);
        ctx.restore();
      } else drawItem(ctx, it);
    }
    map.tiles.set(index, t);
    return t;
  }

  function useScale(scale, dpr, height) {
    if (map.scale === scale && map.dpr === dpr) return;
    Object.assign(map, { scale, dpr, buckets: new Map() });
    map.tiles.clear();
    placeLabels(scale, height);
    const last = Math.floor(height * scale / TILE);
    for (const it of map.items) {
      const from = Math.max(0, Math.floor(it.y * scale / TILE));
      const to = Math.min(last, Math.floor((it.y + it.h) * scale / TILE));
      for (let i = from; i <= to; i++) {
        if (!map.buckets.has(i)) map.buckets.set(i, []);
        map.buckets.get(i).push(it);
      }
    }
  }

  // Black or white, whichever reads better on the given background.
  function inkFor(background) {
    const ctx = new OffscreenCanvas(1, 1).getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return r * 0.299 + g * 0.587 + b * 0.114 > 140 ? '#000' : '#fff';
  }

  // Choose which headings get a label. Where they are crowded, the most important win.
  function placeLabels(scale, height) {
    const taken = new Map();      // label positions, grouped into bands for quick lookups
    map.labels = [];
    const yours = map.messages.filter((m) => m.yours).map((m) => ({ ...m, rank: 0, size: 0 }));
    for (const m of [...yours, ...map.headings]) {
      const top = Math.max(0, Math.min(m.y * scale, height * scale - LABEL));
      const band = Math.floor(top / LABEL_GAP);
      const crowded = [band - 1, band, band + 1].some((b) => taken.get(b)?.some((t) => Math.abs(t - top) < LABEL_GAP));
      if (crowded) continue;
      if (!taken.has(band)) taken.set(band, []);
      taken.get(band).push(top);
      const readable = m.size * scale >= 9;   // already legible in the map itself
      map.labels.push({ text: m.text, y: m.y, top, height: readable ? Math.max(LABEL, m.h * scale) : LABEL, major: m.rank <= 2, readable, rtl: m.rtl });
    }
    map.lines = [];
    let last = -Infinity;
    for (const m of map.rules.sort((a, b) => a.y - b.y)) {
      const top = m.y * scale;
      if (m.w < map.span.w * 0.3 || top - last < 6) continue;
      map.lines.push(last = top);
    }
  }

  function drawLabels(width, height, offset, dpr) {
    view.save();
    view.scale(dpr, dpr);
    view.fillStyle = map.ink;
    view.globalAlpha = 0.55;
    for (const top of map.lines) {
      const y = Math.round(top - offset);
      if (y > -2 && y < height) view.fillRect(0, y, width, 1.5);
    }
    if (width >= 70) {
      view.textBaseline = 'middle';
      for (const l of map.labels) {
        const y = Math.round(l.top - offset);
        if (l.readable || y < -LABEL || y > height) continue;
        view.font = `${l.major ? 700 : 500} 10px system-ui, sans-serif`;
        l.fitted ??= shorten(l.text, width - 9);
        const w = l.major ? width : view.measureText(l.fitted).width + 9;
        view.textAlign = l.rtl ? 'right' : 'left';
        view.direction = l.rtl ? 'rtl' : 'ltr';
        view.globalAlpha = 1;
        view.fillStyle = map.background;
        view.fillRect(l.rtl ? width - w : 0, y, w, LABEL);
        view.fillStyle = map.ink;
        if (l.major) { view.globalAlpha = 0.35; view.fillRect(0, y, width, 1); }
        view.globalAlpha = 1;
        view.fillText(l.fitted, l.rtl ? width - 4 : 4, y + LABEL / 2 + 0.5);
      }
    }
    view.restore();
  }

  function shorten(text, room) {
    if (view.measureText(text).width <= room) return text;
    let lo = 0, hi = Math.min(text.length, 80);
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (view.measureText(`${text.slice(0, mid)}…`).width <= room) lo = mid; else hi = mid - 1;
    }
    return `${text.slice(0, lo).trimEnd()}…`;
  }

  function labelAt(clientY) {
    if (!settings.labels || !geo || !map?.labels || geo.width < 70) return null;
    const y = clientY - panel.getBoundingClientRect().top + geo.offset;
    return map.labels.find((l) => y >= l.top && y < l.top + l.height) || null;
  }

  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; draw(); });
  }

  function draw() {
    if (!isOn() || !target) { show(false); return; }
    const tucked = settings.collapsed;
    if (!map && !tucked) { if (!opening) show(false); return; }
    const { scrollHeight, clientHeight, clientWidth, scrollTop } = target;
    const range = scrollHeight - clientHeight;
    if (!target.isConnected || range < MIN_SCROLL || !clientWidth) { show(false); scheduleBuild(); return; }

    // The visible box of the scroller, excluding its scrollbar.
    const r = isRoot(target) ? { left: 0, top: 0 } : target.getBoundingClientRect();
    const left = r.left + (isRoot(target) ? 0 : target.clientLeft);
    const top = Math.max(0, r.top + (isRoot(target) ? 0 : target.clientTop));
    const right = Math.min(left + clientWidth, document.documentElement.clientWidth || innerWidth);
    const room = Math.min(innerHeight, r.top + clientHeight) - top;
    if (room < 40) { show(false); return; }

    const span = map?.span || { x: 0, w: clientWidth };
    let width = Math.min(settings.width, span.w / 3);
    if (settings.fit) width = Math.max(28, Math.min(width, span.w * room / scrollHeight));
    width = Math.round(width);
    const scale = width / span.w;
    const mapHeight = scrollHeight * scale;
    const height = Math.round(Math.min(room, mapHeight));
    const offset = Math.max(0, mapHeight - height) * Math.min(1, Math.max(0, scrollTop / range));
    const lensHeight = Math.max(6, clientHeight * scale);
    geo = { scale, width, height, offset, range, lensHeight, lensTop: scrollTop * scale - offset, clientHeight };

    const set = (k, v) => host.style.setProperty(k, `${v}px`, 'important');
    set('left', settings.side === 'left' ? Math.max(0, left) : right - width - TAB);
    set('top', top); set('width', width + TAB);
    set('height', Math.min(room, Math.max(height, TAB_TOP + TAB_HEIGHT * 2 + 2)));
    panel.style.bottom = 'auto';
    panel.style.height = `${height}px`;
    const tabTop = Math.max(0, Math.min(TAB_TOP, room - TAB_HEIGHT * 2 - 2));
    tab.style.top = `${tabTop}px`;
    lister.style.top = `${tabTop + TAB_HEIGHT + 2}px`;
    lister.title = listOpen ? 'Close headings' : 'List headings';
    lister.setAttribute('aria-label', lister.title);
    lister.setAttribute('aria-expanded', listOpen);
    tab.title = tucked ? 'Show minimap' : 'Tuck minimap away';
    tab.setAttribute('aria-label', tab.title);
    slider.classList.toggle('left', settings.side === 'left');
    slider.classList.toggle('tucked', tucked);
    show(true);
    opening = false;
    if (listOpen && map) {
      const edge = (tucked ? 0 : width) + TAB + 6;       // sits beside the buttons
      const listWidth = Math.min(280, right - left - edge - 8);
      list.style.width = `${listWidth}px`;
      list.style.left = `${settings.side === 'left' ? Math.max(0, left) + edge : right - edge - listWidth}px`;
      list.style.top = `${top + 8}px`;
      list.style.maxHeight = `${room - 16}px`;
      list.style.setProperty('--paper', map.background);
      list.style.setProperty('--ink', map.ink);
      list.hidden = false;
      markCurrent();
    } else list.hidden = true;
    if (tucked) return;
    lens.style.height = `${lensHeight}px`;
    lens.style.transform = `translateY(${geo.lensTop}px)`;

    const dpr = devicePixelRatio || 1;
    useScale(scale, dpr, scrollHeight);
    const pw = Math.round(width * dpr), ph = Math.round(height * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    view.fillStyle = map.background;
    view.fillRect(0, 0, pw, ph);
    for (let i = Math.floor(offset / TILE); i * TILE < offset + height; i++) {
      view.drawImage(tile(i, width, dpr), 0, Math.round((i * TILE - offset) * dpr));
    }
    if (settings.labels) drawLabels(width, height, offset, dpr);
  }

  // ---------- List of headings ----------

  function fillList() {
    const { messages } = map;
    const chat = messages.length > 0;
    const found = map.headings
      // A message that opens with a heading is already named after it.
      .filter((h) => !messages.some((m) => m.y < h.y + h.h && m.end > h.y))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const levels = [...new Set(found.map((h) => h.rank))].sort((a, b) => a - b);
    const next = found.map((h) => ({ text: h.text, y: h.y, rtl: h.rtl, depth: Math.min(4, levels.indexOf(h.rank) + (chat ? 2 : 0)) }));
    for (const m of messages) next.push({ text: m.text, y: m.y, depth: m.yours ? 0 : 1 });
    for (const rule of map.rules) {
      if (chat || rule.w < map.span.w * 0.3) continue;
      // A divider just above a heading is drawn as a line. Any other gets its own button,
      // named after the text that follows it.
      const heads = found.some((h) => h.y >= rule.y && h.y - rule.y < 150);
      const after = heads ? null : map.items.reduce((best, it) =>
        (it.kind === 'text' && it.y >= rule.y && (!best || it.y < best.y) ? it : best), null);
      if (heads) next.push({ line: true, y: rule.y });
      else if (after) next.push({ text: after.text, y: rule.y, divider: true, depth: 0 });
    }
    next.sort((a, b) => a.y - b.y);

    const same = list.childElementCount && next.length === entries.length &&
      next.every((e, i) => e.text === entries[i].text && e.depth === entries[i].depth && e.line === entries[i].line);
    if (same) { next.forEach((e, i) => { entries[i].y = e.y; }); return; }   // keep focus and scroll position

    entries = next;
    picked = null;
    list.replaceChildren(...entries.map((entry, i) => {
      if (entry.line) return document.createElement('hr');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = b.title = entry.text;
      b.dir = entry.rtl ? 'rtl' : 'auto';
      b.className = entry.divider ? 'divider' : entry.depth === 0 ? 'top' : '';
      b.style.setProperty('--depth', entry.depth);
      b.addEventListener('click', () => {
        scrollToLabel(entries[i]);
        picked = { entry: entries[i], at: target.scrollTop };
        requestDraw();
      });
      entry.button = b;
      return b;
    }));
    if (!entries.some((e) => e.button)) {
      const p = document.createElement('p');
      p.textContent = 'No headings on this page.';
      list.replaceChildren(p);
    }
  }

  // Highlight the section being read, or the one just clicked if the page couldn't scroll that far.
  function markCurrent() {
    if (picked && Math.abs(picked.at - target.scrollTop) > 2) picked = null;
    const line = target.scrollTop + headroom() + 4;
    const now = picked?.entry || entries.findLast((e) => e.button && e.y <= line);
    for (const e of entries) {
      if (!e.button || (e === now) === e.button.hasAttribute('aria-current')) continue;
      if (e !== now) { e.button.removeAttribute('aria-current'); continue; }
      e.button.setAttribute('aria-current', 'true');
      if (list.matches(':hover')) continue;         // don't move the list under the pointer
      const { offsetTop, offsetHeight } = e.button;
      if (offsetTop < list.scrollTop || offsetTop + offsetHeight > list.scrollTop + list.clientHeight) {
        list.scrollTop = offsetTop - list.clientHeight / 2;
      }
    }
  }

  function toggleList(open = !listOpen) {
    if (open === listOpen) return;
    listOpen = open;
    if (!open && root.activeElement && list.contains(root.activeElement)) lister.focus();
    if (open && map) fillList();
    requestDraw();
    if (open) scheduleBuild(0);       // nothing is read while tucked away, so catch up now
  }

  lister.addEventListener('click', () => toggleList());
  for (const el of [lister, list]) el.addEventListener('mousedown', (e) => e.preventDefault());
  list.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const buttons = entries.filter((x) => x.button).map((x) => x.button);
    buttons[buttons.indexOf(root.activeElement) + step]?.focus();
  });
  host.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });   // no page shortcuts
  host.addEventListener('wheel', (e) => e.stopPropagation());
  addEventListener('pointerdown', (e) => { if (listOpen && !e.composedPath().includes(host)) toggleList(false); }, true);
  addEventListener('keydown', (e) => { if (listOpen && e.key === 'Escape') toggleList(false); }, true);

  // ---------- Navigation ----------

  // Leave room above the heading, since many sites pin a bar to the top.
  const headroom = () => Math.min(90, target.clientHeight * 0.12);
  const scrollToLabel = (l) => scrollToY(l.y - headroom());

  const scrollToY = (y) => target.scrollTo({ top: y, left: target.scrollLeft, behavior: 'instant' });

  tab.addEventListener('click', () => {
    settings.collapsed = !settings.collapsed;
    opening = !settings.collapsed;
    applySettings();
    // Fails only if the extension was updated since this page loaded; the button still works.
    try { chrome.storage.sync.set({ collapsed: settings.collapsed }).catch(() => {}); } catch { /* same */ }
  });
  tab.addEventListener('mousedown', (e) => e.preventDefault());   // leave focus where it was on the page

  panel.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !geo || !target) return;
    e.preventDefault();
    const y = e.clientY - panel.getBoundingClientRect().top;
    const label = labelAt(e.clientY);
    const inLens = y >= geo.lensTop && y <= geo.lensTop + geo.lensHeight;
    if (!inLens && label) scrollToLabel(label);
    else if (!inLens) {
      scrollToY((y + geo.offset) / geo.scale - geo.clientHeight / 2);   // jump, centred on the click
    }
    // Inside the box a press may be the start of a drag, so a label there waits for the release.
    drag = { y: e.clientY, from: target.scrollTop, label: inLens ? label : null };
    panel.setPointerCapture(e.pointerId);
  });
  panel.addEventListener('pointermove', (e) => {
    if (!drag) {
      const title = labelAt(e.clientY)?.text || '';
      if (panel.title !== title) panel.title = title;      // the full heading, if the label is cut short
      return;
    }
    if (!target) return;
    if (drag.label && Math.abs(e.clientY - drag.y) < 4) return;
    drag.label = null;
    const travel = Math.max(1, geo.height - geo.lensHeight);
    scrollToY(drag.from + (e.clientY - drag.y) * geo.range / travel);
  });
  panel.addEventListener('pointerup', () => {
    if (drag?.label && target) scrollToLabel(drag.label);
    drag = null;
  });
  panel.addEventListener('pointercancel', () => { drag = null; });
  for (const type of ['click', 'pointerdown', 'mousedown', 'mouseup']) host.addEventListener(type, (e) => e.stopPropagation());
  panel.addEventListener('wheel', (e) => {
    if (e.ctrlKey || !target) return;
    e.preventDefault(); e.stopPropagation();
    const unit = [1, 40, target.clientHeight][e.deltaMode];
    scrollToY(target.scrollTop + e.deltaY * unit);
  }, { passive: false });

  // ---------- Keeping up with the page ----------

  const observer = new MutationObserver((records) => {
    if (records.some((m) => m.target !== host &&
        ![...m.addedNodes, ...m.removedNodes].includes(host))) scheduleBuild();
  });
  const observed = new WeakSet();
  function observe(node) {
    if (observed.has(node)) return;
    observed.add(node);
    observer.observe(node, { subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['class', 'style', 'src', 'hidden', 'open'] });
  }

  function onScroll(e) {
    const el = e.target === document ? document.scrollingElement : e.target;
    if (el !== target && el instanceof Element && isOn() && score(el)) {
      followed = true;          // the user is scrolling a different large area: map that one
      setTarget(el);
      buildId++;                // abandon any read of the old one
      scheduleBuild(0);
    } else if (el === target || el?.contains?.(target)) requestDraw();
  }

  function applySettings() {
    if (isOn()) { requestDraw(); scheduleBuild(0); } else show(false);
  }

  function toggleSite() {
    const h = location.hostname;
    const hidden = settings.hiddenHosts.includes(h);
    const hiddenHosts = hidden ? settings.hiddenHosts.filter((x) => x !== h) : [...settings.hiddenHosts, h];
    chrome.storage.sync.set({ hiddenHosts });
  }

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type === 'toggle-site') toggleSite();
    if (msg.type === 'info') reply({ host: location.hostname, scrollable: !!(target || findScroller()) });
  });
  chrome.storage.onChanged.addListener((changes) => {
    for (const [k, v] of Object.entries(changes)) settings[k] = v.newValue ?? MINIMAP_DEFAULTS[k];
    applySettings();
  });

  chrome.storage.sync.get(MINIMAP_DEFAULTS).then((stored) => {
    settings = stored;
    observe(document.documentElement);
    addEventListener('scroll', onScroll, { capture: true, passive: true });
    addEventListener('resize', () => { requestDraw(); scheduleBuild(); });
    addEventListener('load', () => scheduleBuild(), true);   // capture: also catches images
    document.addEventListener('transitionend', () => scheduleBuild(), true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && stale) scheduleBuild(); });
    applySettings();
  });
})();
