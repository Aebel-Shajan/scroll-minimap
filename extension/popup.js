const $ = (id) => document.getElementById(id);

(async () => {
  const settings = await chrome.storage.sync.get(MINIMAP_DEFAULTS);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const info = await chrome.tabs.sendMessage(tab.id, { type: 'info' }).catch(() => null);

  $('enabled').checked = settings.enabled;
  $('fit').checked = settings.fit;
  $('labels').checked = settings.labels;
  $('width').value = settings.width;
  $('side').value = settings.side;

  if (info) {
    $('siteLabel').textContent = `Show on ${info.host || 'local files'}`;
    $('site').checked = !settings.hiddenHosts.includes(info.host);
    if (!info.scrollable) $('note').textContent = 'Nothing on this page scrolls enough to need a minimap.';
  } else {
    $('site').disabled = true;
    $('note').textContent = 'Not running here. Reload the page; Chrome blocks extensions on its own pages.';
  }

  $('enabled').onchange = (e) => chrome.storage.sync.set({ enabled: e.target.checked });
  $('labels').onchange = (e) => chrome.storage.sync.set({ labels: e.target.checked });
  $('fit').onchange = (e) => chrome.storage.sync.set({ fit: e.target.checked });
  $('width').onchange = (e) => chrome.storage.sync.set({ width: Number(e.target.value) });
  $('side').onchange = (e) => chrome.storage.sync.set({ side: e.target.value });
  $('site').onchange = () => chrome.tabs.sendMessage(tab.id, { type: 'toggle-site' });
})();
