// Runs the extension's own content script on an ordinary page, with a stand-in for
// the few chrome.* calls it makes. The Pages workflow copies the script in from
// extension/, so this always matches the code on main.
function startMinimap(saved, onDuplicate) {
  const listeners = [];
  const set = async (values) => {
    Object.assign(saved, values);
    const changes = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { newValue: v }]));
    listeners.forEach((fn) => fn(changes));
  };
  window.chrome = {
    storage: {
      sync: { get: async (defaults) => ({ ...defaults, ...saved }), set },
      onChanged: { addListener: (fn) => listeners.push(fn) },
    },
    runtime: { onMessage: { addListener() {} } },
  };

  // Visitors who already have the extension would get two maps. Keep theirs.
  new MutationObserver((_, observer) => {
    if (document.querySelectorAll('page-minimap').length < 2) return;
    observer.disconnect();
    set({ enabled: false });
    onDuplicate?.();
  }).observe(document.documentElement, { childList: true });

  for (const src of ['extension/settings.js', 'extension/content.js']) {
    const script = document.createElement('script');
    script.src = src;
    script.async = false;   // keep order
    document.body.append(script);
  }
  return set;
}
