// Runs the extension's own content script on this page, with a stand-in for the
// few chrome.* calls it makes. The Pages workflow copies the script in from
// extension/, so this demo always matches the released code.
(() => {
  const listeners = [];
  const width = innerWidth < 600 ? 80 : 160;
  const saved = { width };

  window.chrome = {
    storage: {
      sync: {
        get: async (defaults) => ({ ...defaults, ...saved }),
        set: async (values) => {
          Object.assign(saved, values);
          const changes = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { newValue: v }]));
          listeners.forEach((fn) => fn(changes));
        },
      },
      onChanged: { addListener: (fn) => listeners.push(fn) },
    },
    runtime: { onMessage: { addListener() {} } },
  };
  const set = (values) => chrome.storage.sync.set(values);

  const $ = (id) => document.getElementById(id);
  const form = $('controls');
  const applyWidth = (px) => {
    $('widthOut').textContent = `${px} px`;
    document.documentElement.style.setProperty('--map', `${px}px`);
  };
  form.reset();
  $('width').value = width;
  applyWidth(width);

  $('width').oninput = (e) => { applyWidth(e.target.value); set({ width: Number(e.target.value) }); };
  $('shown').onchange = (e) => set({ enabled: e.target.checked });
  for (const radio of form.elements.side) {
    radio.onchange = () => { document.documentElement.dataset.side = radio.value; set({ side: radio.value }); };
  }
  form.onsubmit = (e) => e.preventDefault();

  // Visitors who already have the extension would get two maps. Keep theirs.
  new MutationObserver((_, observer) => {
    if (document.querySelectorAll('page-minimap').length < 2) return;
    observer.disconnect();
    set({ enabled: false });
    form.querySelector('fieldset').disabled = true;
    $('note').textContent = 'You already have Scroll Minimap, so this is your own map. Change it from the toolbar popup.';
  }).observe(document.documentElement, { childList: true });

  for (const src of ['extension/settings.js', 'extension/content.js']) {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;   // keep order
    document.body.append(script);
  }
})();
