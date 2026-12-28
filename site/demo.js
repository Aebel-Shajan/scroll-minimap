const $ = (id) => document.getElementById(id);

// ---------- This page's own map ----------
{
  const width = innerWidth < 600 ? 80 : 160;
  const form = $('controls');
  const set = startMinimap({ width }, () => {
    form.querySelector('fieldset').disabled = true;
    $('note').textContent = 'You already have Scroll Minimap, so this is your own map. Change it from the toolbar popup.';
  });
  const applyWidth = (px) => {
    $('widthOut').textContent = `${px} px`;
    document.documentElement.style.setProperty('--map', `${px}px`);
  };
  form.reset();
  $('width').value = width;
  applyWidth(width);

  $('width').oninput = (e) => { applyWidth(e.target.value); set({ width: Number(e.target.value) }); };
  $('labels').onchange = (e) => set({ labels: e.target.checked });
  $('shown').onchange = (e) => set({ enabled: e.target.checked });
  for (const radio of form.elements.side) {
    radio.onchange = () => { document.documentElement.dataset.side = radio.value; set({ side: radio.value }); };
  }
  form.onsubmit = (e) => e.preventDefault();
}

// ---------- Test cases ----------
{
  const frame = $('caseFrame');
  const buttons = new Map();
  const choose = (c) => {
    for (const [id, b] of buttons) b.setAttribute('aria-pressed', id === c.id);
    const url = `case.html?id=${c.id}`;
    $('caseTitle').textContent = c.title;
    $('caseExpect').textContent = c.expect;
    $('caseOpen').href = url;
    $('caseReport').href = 'https://github.com/Aebel-Shajan/scroll-minimap/issues/new?title=' +
      encodeURIComponent(`Test case: ${c.title}`);
    frame.title = `Test case: ${c.title}`;
    // Swap the frame rather than its src, so cases don't pile up in the Back button.
    if (frame.contentWindow && frame.src) frame.contentWindow.location.replace(url);
    else frame.src = url;
  };
  for (const c of CASES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c.title;
    b.onclick = () => choose(c);
    buttons.set(c.id, b);
    const li = document.createElement('li');
    li.append(b);
    $(c.limit ? 'casesLimits' : 'casesWork').append(li);
  }
  $('caseRestart').onclick = () => frame.contentWindow.location.reload();
  choose(CASES[0]);
}
