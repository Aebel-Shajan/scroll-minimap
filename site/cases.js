// Test cases for the minimap. The homepage lists these and case.html?id=... renders one.
// To add a case, add an entry: `html` is the page body, `css` and `run` are optional.
// `limit: true` marks something the extension is known not to handle.
const CASES = (() => {
  const facts = [
    'Common swifts spend almost their whole lives in the air. They eat, drink and even sleep on the wing, and land mainly to nest.',
    'They arrive in Britain around May and leave by August, which makes them one of the last summer visitors to come and one of the first to go.',
    'Old roofs suit them well. A pair will come back to the same gap under the same tiles year after year.',
    'On warm evenings groups of them race around the rooftops, calling loudly. These are known as screaming parties.',
    'Winter is spent in Africa, following the rains and the insects that come with them.',
  ];
  const para = (i, n = 3) => `<p>${Array.from({ length: n }, (_, k) => facts[(i + k) % facts.length]).join(' ')}</p>`;
  const swatch = (i) => `<div class="swatch" style="background:hsl(${(i * 67) % 360} 60% 50%)"></div>`;
  const sections = (n, from = 1) => Array.from({ length: n }, (_, k) => {
    const i = k + from;
    return `<h2>Section ${i}</h2>${para(i)}${i % 2 ? swatch(i) : ''}${para(i + 2, 2)}`;
  }).join('');
  const app = 'body{display:flex;height:100vh;overflow:hidden}';

  return [
    {
      id: 'narrow-column', title: 'Narrow column',
      expect: 'The column fills most of the map. The empty margins on either side are left out.',
      css: '.col{width:38%;margin:auto}', html: `<div class="col">${sections(12)}</div>`,
    },
    {
      id: 'headings', title: 'Headings and dividers',
      expect: 'Chapters are named on the map, with topics between them where there’s room. Lines mark the dividers. Click a name to jump there. The list button shows every chapter and topic. The hidden heading at the top isn’t in either.',
      css: 'main{padding:8px 24px} hr{margin:32px 0} .hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}',
      html: `<main><h2 class="hidden">Only for screen readers</h2>${['Life in the air', 'Nesting under old roofs and in the gaps of tall buildings', 'Migration', 'Screaming parties'].map((t, i) => `<h1>${t}</h1>${para(i)}${['Food', 'Weather', 'Sleep'].map((s, k) => `<h3>${s}</h3>${para(i + k)}${k === 1 ? '<h5>Small print</h5>' : ''}${para(k, 5)}`).join('')}<hr>`).join('')}</main>`,
    },
    {
      id: 'fake-headings', title: 'Headings by looks only',
      expect: 'The page uses big text instead of real heading tags. The map and the list pick those lines out anyway.',
      css: 'main{padding:8px 24px} .big{font-size:26px;font-weight:700;margin-top:32px}',
      html: `<main>${['Arrival', 'Nest sites', 'Feeding', 'Leaving', 'Winter'].map((t, i) => `<div class="big">${t}</div>${para(i, 5)}${para(i + 1, 5)}`).join('')}</main>`,
    },
    {
      id: 'inner-panel', title: 'Scrolling panel',
      expect: 'The page itself doesn’t scroll. The map shows the main panel, not the menu beside it.',
      css: `${app} nav{width:22%;overflow:auto;background:#e8ebf0;padding:16px} main{flex:1;overflow:auto;padding:8px 32px}`,
      html: `<nav>${Array.from({ length: 60 }, (_, i) => `<p>Menu item ${i + 1}</p>`).join('')}</nav><main>${sections(12)}</main>`,
    },
    {
      id: 'two-panels', title: 'Two panels',
      expect: 'Scroll one panel, then the other. The map moves to whichever you scrolled last.',
      css: `${app} main{flex:1;overflow:auto;padding:8px 24px} main+main{background:#fdf3d8}`,
      html: `<main>${sections(10)}</main><main>${sections(16, 30)}</main>`,
    },
    {
      id: 'pinned-bars', title: 'Pinned header and footer',
      expect: 'Scroll to the middle and click Redraw. The dark header stays at the top of the map and the red box at the bottom, not where you happen to be.',
      css: 'header{position:sticky;top:0;background:#1d2b53;color:#fff;padding:14px 24px} .reply{position:sticky;bottom:0;background:#b3261e;color:#fff;padding:20px 24px} main{padding:8px 24px}',
      html: `<header>Header <button id="redraw">Redraw</button></header><main>${sections(12)}</main><div class="reply">Reply box</div>`,
      run: () => { document.getElementById('redraw').onclick = () => document.querySelector('main').classList.toggle('redrawn'); },
    },
    {
      id: 'dialog', title: 'Dialog over a page',
      expect: 'Open the dialog and the map switches to it. Close it and the map goes back to the page.',
      css: 'main{padding:8px 24px} .veil{position:fixed;inset:0;background:#0009;display:grid;place-items:center} .veil[hidden]{display:none} .dialog{width:80%;height:85vh;overflow:auto;background:#fff;padding:20px;box-sizing:border-box} button{position:sticky;top:12px}',
      html: `<main><button id="open">Open dialog</button>${sections(12)}</main><div class="veil" hidden><div class="dialog"><button id="close">Close dialog</button>${sections(8, 40)}</div></div>`,
      run: () => {
        const show = (on) => { document.querySelector('.veil').hidden = !on; document.body.style.overflow = on ? 'hidden' : ''; };
        document.getElementById('open').onclick = () => show(true);
        document.getElementById('close').onclick = () => show(false);
      },
    },
    {
      id: 'dark', title: 'Dark page',
      expect: 'The map has the same dark background as the page.',
      css: 'body{background:#16181d;color:#dfe3ea} main{padding:8px 24px}', html: `<main>${sections(12)}</main>`,
    },
    {
      id: 'graphics', title: 'Images and drawings',
      expect: 'The photo-style image, canvas, chart and gradient all show up on the map in the right places.',
      css: 'main{padding:8px 24px} main>:is(img,canvas,svg,.grad){display:block;width:100%;height:260px;object-fit:cover;margin:20px 0}',
      html: `<main><h2>Image</h2><img alt="" src="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400"><rect width="800" height="400" fill="#8ec5e8"/><circle cx="640" cy="90" r="50" fill="#ffd84d"/><path d="M0 400V260L200 120 380 280 540 170 800 330V400Z" fill="#3d6b4f"/></svg>')}">${para(1)}<h2>Canvas</h2><canvas width="800" height="260"></canvas>${para(2)}<h2>Chart</h2><svg viewBox="0 0 800 260" preserveAspectRatio="none"><rect width="800" height="260" fill="#eef1f6"/>${[90, 150, 60, 200, 170, 230].map((h, i) => `<rect x="${40 + i * 125}" y="${260 - h}" width="90" height="${h}" fill="#c2410c"/>`).join('')}</svg>${para(3)}<h2>Gradient</h2><div class="grad" style="background:linear-gradient(90deg,#6d28d9,#f59e0b)"></div>${sections(4)}</main>`,
      run: () => {
        const g = document.querySelector('canvas').getContext('2d');
        for (let i = 0; i < 16; i++) { g.fillStyle = `hsl(${i * 22} 70% 55%)`; g.fillRect(i * 50, 0, 50, 260); }
      },
    },
    {
      id: 'shadow-dom', title: 'Web component',
      expect: 'Everything, including the part that scrolls, is inside a shadow root. The map shows it like any other page.',
      css: '', html: '<x-page></x-page>',
      run: () => {
        document.querySelector('x-page').attachShadow({ mode: 'open' }).innerHTML =
          `<style>div{height:100vh;overflow:auto;padding:0 24px;box-sizing:border-box}</style><div>${sections(10)}</div>`;
      },
    },
    {
      id: 'right-to-left', title: 'Right-to-left text',
      expect: 'Arabic text lines up on the right in the map, as it does on the page.',
      css: 'main{padding:8px 24px}',
      html: `<main dir="rtl" lang="ar">${Array.from({ length: 24 }, (_, i) => `<h2>القسم ${i + 1}</h2><p>${'يقضي السمام معظم حياته في الهواء. يأكل ويشرب وينام أثناء الطيران. '.repeat(3)}</p>`).join('')}</main>`,
    },
    {
      id: 'growing', title: 'Page that grows',
      expect: 'More sections load as you near the end. The map gets longer each time.',
      css: 'main{padding:8px 24px}', html: `<main>${sections(5)}</main>`,
      run: () => {
        let n = 6;
        addEventListener('scroll', () => {
          const d = document.documentElement;
          if (n < 60 && d.scrollTop + d.clientHeight > d.scrollHeight - 300) {
            document.querySelector('main').insertAdjacentHTML('beforeend', sections(3, n)); n += 3;
          }
        });
      },
    },
    {
      id: 'unloading-chat', title: 'Chat that unloads',
      expect: 'It starts at the end and removes messages you scroll away from. Scroll slowly up, then back down. The messages you passed stay on the map. The list button names each one by its first words.',
      css: `${app} #chat{flex:1;overflow-y:auto} #turns{max-width:600px;margin:auto} .turn{padding:12px 0;overflow:hidden} .you{margin:0 0 16px auto;width:max-content;max-width:80%;background:#e8ebf0;padding:10px 16px;border-radius:12px} .reply{position:sticky;bottom:0;max-width:600px;margin:auto;background:#fff;border:2px solid #b3261e;border-radius:12px;padding:16px;box-sizing:border-box}`,
      html: '<div id="chat"><div id="turns"></div><div class="reply">Reply box</div></div>',
      run: () => {
        const chat = document.getElementById('chat'), turns = document.getElementById('turns');
        const asks = ['How do swifts sleep?', 'when should I look out for them', 'Can they land on the ground, or do they get stuck there?',
          'what do they eat', 'Why are they so loud in the evening?', 'do the same birds come back every year', 'Where do they go in winter?'];
        const heights = Array(40).fill(420), shown = new Map();      // 420 is a guess until a message is measured
        const start = (i) => heights.slice(0, i).reduce((a, b) => a + b, 0);
        const render = () => {
          const want = new Set();
          for (let i = 0, y = 0; i < heights.length; y += heights[i++]) {
            if (y + heights[i] > chat.scrollTop - 200 && y < chat.scrollTop + chat.clientHeight + 200) want.add(i);
          }
          for (const [i, el] of shown) if (!want.has(i)) { el.remove(); shown.delete(i); }
          for (const i of [...want].sort((a, b) => a - b)) {
            if (shown.has(i)) continue;
            const el = document.createElement('div');
            el.className = 'turn';
            el.innerHTML = `<div class="you">${asks[i % asks.length]}</div>${Array.from({ length: 1 + i % 4 }, (_, k) => para(i + k)).join('')}${i % 5 ? '' : `<h3>More about question ${i + 1}</h3>${para(i + 3, 1)}`}${i % 3 ? '' : swatch(i)}`;
            const next = [...shown.keys()].filter((k) => k > i).sort((a, b) => a - b)[0];
            turns.insertBefore(el, shown.get(next) || null);
            shown.set(i, el);
            const change = el.offsetHeight - heights[i];
            const above = start(i) < chat.scrollTop;
            heights[i] += change;
            pad();
            if (above) chat.scrollTop += change;
          }
          pad();
        };
        const pad = () => {
          const ids = [...shown.keys()].sort((a, b) => a - b);
          if (!ids.length) return;
          turns.style.paddingTop = `${start(ids[0])}px`;
          turns.style.paddingBottom = `${start(heights.length) - start(ids.at(-1) + 1)}px`;
        };
        chat.style.overflowAnchor = 'none';
        turns.style.paddingTop = `${start(heights.length)}px`;
        chat.scrollTop = chat.scrollHeight; render();
        chat.scrollTop = chat.scrollHeight; render();
        chat.addEventListener('scroll', render);
      },
    },
    {
      id: 'constant-change', title: 'Constant changes',
      expect: 'A counter updates ten times a second. Scrolling stays smooth and the map doesn’t flicker.',
      css: 'main{padding:8px 24px} output{font:700 40px system-ui}', html: `<main><output>0</output>${sections(30)}</main>`,
      run: () => { let n = 0; setInterval(() => { document.querySelector('output').textContent = ++n; }, 100); },
    },
    {
      id: 'very-long', title: 'Very long page',
      expect: 'There are 300 sections, too many to fit. The map slides along as you scroll, and dragging the blue box to the bottom reaches the end.',
      css: 'main{padding:8px 24px}', html: `<main>${sections(300)}</main>`,
    },
    {
      id: 'short', title: 'Nothing to scroll',
      expect: 'The page fits on screen, so there’s no map.',
      css: 'main{padding:8px 24px}', html: `<main><h2>Short page</h2>${para(0, 1)}</main>`,
    },
    {
      id: 'wide-header', limit: true, title: 'Wide header, narrow column',
      expect: 'Both ends of the header are cut off on the map, because it zooms in on the column below.',
      css: 'header{display:flex;justify-content:space-between;background:#1d2b53;color:#fff;padding:14px 24px} .col{width:38%;margin:auto}',
      html: `<header><b>Left end</b><b>Right end</b></header><div class="col">${sections(14)}</div>`,
    },
    {
      id: 'virtual-list', limit: true, title: 'Virtual list',
      expect: 'The page only creates the rows you can see out of 2,000. Rows you’ve scrolled past stay on the map, but the rest is blank.',
      css: '#list{position:relative;height:80000px} #list div{position:absolute;left:0;right:0;height:40px;line-height:40px;padding:0 24px;box-sizing:border-box} #list div:nth-child(odd){background:#dbe7ff}',
      html: '<div id="list"></div>',
      run: () => {
        const list = document.getElementById('list');
        const render = () => {
          const first = 2 * Math.floor(scrollY / 80);
          list.innerHTML = Array.from({ length: Math.ceil(innerHeight / 40) + 2 }, (_, i) => first + i).filter((i) => i < 2000)
            .map((i) => `<div style="top:${i * 40}px">Row ${i + 1}</div>`).join('');
        };
        addEventListener('scroll', render); addEventListener('resize', render); render();
      },
    },
    {
      id: 'embedded', limit: true, title: 'Embedded frame',
      expect: 'The yellow frame in the middle is a plain grey box on the map.',
      css: 'main{padding:8px 24px} iframe{width:100%;height:420px;border:0}',
      html: `<main>${sections(3)}<iframe title="Embedded page" srcdoc="<body style='background:#ffd84d;font:700 40px system-ui;padding:30px'>Embedded page"></iframe>${sections(5, 4)}</main>`,
    },
    {
      id: 'form-values', limit: true, title: 'Text typed into fields',
      expect: 'The boxes show up on the map, but the text inside them doesn’t.',
      css: 'main{padding:8px 24px} textarea{display:block;width:100%;height:200px;box-sizing:border-box;font:700 28px system-ui;margin:12px 0 28px}',
      html: `<main>${Array.from({ length: 8 }, (_, i) => `<label>Notes ${i + 1}<textarea>${facts[i % 5]}</textarea></label>`).join('')}</main>`,
    },
    {
      id: 'custom-scroll', limit: true, title: 'Custom scrolling',
      expect: 'The page moves its content by itself instead of really scrolling, so there’s no map.',
      css: 'body{height:100vh;overflow:hidden} main{padding:8px 24px;will-change:transform}', html: `<main>${sections(12)}</main>`,
      run: () => {
        const main = document.querySelector('main'); let y = 0;
        addEventListener('wheel', (e) => {
          e.preventDefault();
          y = Math.max(0, Math.min(main.offsetHeight - innerHeight, y + e.deltaY));
          main.style.transform = `translateY(${-y}px)`;
        }, { passive: false });
      },
    },
  ];
})();
